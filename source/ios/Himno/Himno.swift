// Himno - SDA Hymnal by JC, for iPhone and iPad.
// One screen that shows the hymnal pages stored inside the app (the www folder). It needs no internet.
// The pages ask for things only the iPhone can do through the "HimnoApp" object: see `bridge` below and web/shell.js.
import AVFoundation
import UIKit
import UniformTypeIdentifiers
import WebKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    func application(_ app: UIApplication, didFinishLaunchingWithOptions o: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        try? AVAudioSession.sharedInstance().setCategory(.playback)      // the piano is heard even when the phone is on silent
        return true
    }
}

final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    func scene(_ scene: UIScene, willConnectTo s: UISceneSession, options o: UIScene.ConnectionOptions) {
        guard let scene = scene as? UIWindowScene else { return }
        window = UIWindow(windowScene: scene)
        window?.rootViewController = HymnalController()
        window?.makeKeyAndVisible()
    }
    func sceneDidEnterBackground(_ scene: UIScene) { (window?.rootViewController as? HymnalController)?.leave() }
}

final class HymnalController: UIViewController, WKNavigationDelegate, WKScriptMessageHandler {
    private static let home = URL(string: "himno://app/index.html")!
    private static let bridge = """
    { const say=(k,v)=>webkit.messageHandlers.himno.postMessage([k,v]);
      window.HimnoApp={ios:true,ready:()=>say('ready',true),full:on=>say('full',on),awake:on=>say('awake',on),share:t=>say('share',t),open:u=>say('open',u)}; }
    """
    private var web: WKWebView!
    private var cover: UIView?                                          // the opening screen, until the hymns are loaded
    private var full = false
    private var lost = Date.distantPast

    override var prefersStatusBarHidden: Bool { full }
    override var prefersHomeIndicatorAutoHidden: Bool { full }
    override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(named: "Stage")
        let c = WKWebViewConfiguration()
        c.setURLSchemeHandler(Pages(), forURLScheme: "himno")
        c.allowsInlineMediaPlayback = true
        c.mediaTypesRequiringUserActionForPlayback = []
        c.userContentController.addUserScript(WKUserScript(source: Self.bridge, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        c.userContentController.add(self, name: "himno")
        web = WKWebView(frame: view.bounds, configuration: c)
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        web.isOpaque = false
        web.backgroundColor = .clear
        web.scrollView.contentInsetAdjustmentBehavior = .never          // the page keeps clear of the notch by itself
        web.allowsLinkPreview = false
        web.navigationDelegate = self
        view.addSubview(web)
        let swipe = UIScreenEdgePanGestureRecognizer(target: self, action: #selector(back(_:)))
        swipe.edges = .left
        web.addGestureRecognizer(swipe)
        web.scrollView.panGestureRecognizer.require(toFail: swipe)
        start()
    }

    private func start() {
        if cover == nil {
            let v = UIView(frame: view.bounds), i = UIImageView(image: UIImage(named: "Opening"))
            v.backgroundColor = UIColor(named: "Stage")
            v.autoresizingMask = [.flexibleWidth, .flexibleHeight]
            i.center = CGPoint(x: v.bounds.midX, y: v.bounds.midY)
            i.autoresizingMask = [.flexibleTopMargin, .flexibleBottomMargin, .flexibleLeftMargin, .flexibleRightMargin]
            v.addSubview(i)
            view.addSubview(v)
            cover = v
        }
        #if DEBUG
        NSLog("himno-start")
        #endif
        web.load(URLRequest(url: Self.home))
        DispatchQueue.main.asyncAfter(deadline: .now() + 45) { [weak self] in self?.uncover() }
    }

    private func uncover() {
        guard let v = cover else { return }
        cover = nil
        UIView.animate(withDuration: 0.2, animations: { v.alpha = 0 }, completion: { _ in v.removeFromSuperview() })
    }

    /// Himno was left for another app: the music stops.
    func leave() { web?.evaluateJavaScript("dispatchEvent(new Event('himno:stop'))") }

    /// A swipe from the left edge closes the slides, then the hymn, then the list.
    @objc private func back(_ g: UIScreenEdgePanGestureRecognizer) {
        if g.state == .ended, g.translation(in: view).x > 50 { web.evaluateJavaScript("window.himnoBack?himnoBack():false") }
    }

    // What the page can ask for
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
        guard let a = m.body as? [Any], a.count == 2, let k = a[0] as? String else { return }
        switch (k, a[1]) {
        case ("ready", _):
            #if DEBUG
            NSLog("himno-ready")
            #endif
            uncover()
        case ("full", let on as Bool):
            full = on
            setNeedsStatusBarAppearanceUpdate()
            setNeedsUpdateOfHomeIndicatorAutoHidden()
        case ("awake", let on as Bool): UIApplication.shared.isIdleTimerDisabled = on
        case ("share", let text as String):
            let s = UIActivityViewController(activityItems: [text], applicationActivities: nil)
            s.popoverPresentationController?.sourceView = view           // iPad shows it as a bubble
            s.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
            s.popoverPresentationController?.permittedArrowDirections = []
            present(s, animated: true)
        case ("open", let u as String): if let u = URL(string: u) { outside(u) }
        default: break
        }
    }

    private func outside(_ u: URL) { if u.scheme == "https" { UIApplication.shared.open(u) } }

    func webView(_ w: WKWebView, decidePolicyFor n: WKNavigationAction, decisionHandler done: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let u = n.request.url, u.scheme != "himno" else { return done(.allow) }
        outside(u)
        done(.cancel)
    }

    /// The iPhone closed the page to free memory: open it again, unless that happens twice in ten seconds.
    func webViewWebContentProcessDidTerminate(_ w: WKWebView) {
        full = false
        setNeedsStatusBarAppearanceUpdate()
        UIApplication.shared.isIdleTimerDisabled = false
        if Date().timeIntervalSince(lost) > 10 { lost = Date(); start() }
    }
}

/// Gives the page its files from inside the app.
final class Pages: NSObject, WKURLSchemeHandler {
    private let root = Bundle.main.bundleURL.appendingPathComponent("www").standardizedFileURL

    func webView(_ w: WKWebView, start t: WKURLSchemeTask) {
        guard let u = t.request.url else { return }
        #if DEBUG
        NSLog("himno-file %@", u.path)
        #endif
        let f = root.appendingPathComponent(u.path.count < 2 ? "index.html" : u.path).standardizedFileURL
        guard f.path.hasPrefix(root.path + "/"), let d = try? Data(contentsOf: f, options: .mappedIfSafe) else {
            t.didReceive(HTTPURLResponse(url: u, statusCode: 404, httpVersion: "HTTP/1.1", headerFields: nil)!)
            t.didFinish()
            return
        }
        var type = UTType(filenameExtension: f.pathExtension)?.preferredMIMEType ?? "application/octet-stream"
        if f.pathExtension == "js" { type = "text/javascript" }
        if type.hasPrefix("text") || type.contains("json") { type += "; charset=utf-8" }
        t.didReceive(HTTPURLResponse(url: u, statusCode: 200, httpVersion: "HTTP/1.1",
                                     headerFields: ["Content-Type": type, "Content-Length": "\(d.count)"])!)
        t.didReceive(d)
        t.didFinish()
    }
    func webView(_ w: WKWebView, stop t: WKURLSchemeTask) {}
}
