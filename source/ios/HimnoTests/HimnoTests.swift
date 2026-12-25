// Uses Himno on a simulated iPhone like a person would, and keeps pictures in $OUT.
import XCTest

final class HimnoTests: XCTestCase {
    private static let out = ProcessInfo.processInfo.environment["OUT"] ?? NSTemporaryDirectory()
    private var n = 0
    override func setUp() { continueAfterFailure = true }

    private func say(_ s: String) {
        let f = Self.out + "/steps.txt", old = (try? String(contentsOfFile: f, encoding: .utf8)) ?? ""
        try? (old + s + "\n").write(toFile: f, atomically: true, encoding: .utf8)
    }
    private func shot(_ s: String) {
        n += 1
        try? XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: Self.out + String(format: "/%@-%02d-%@.png", String(name.split(separator: " ").last!.dropLast()), n, s)))
    }
    @discardableResult private func press(_ app: XCUIApplication, _ s: String, _ wait: UInt32 = 2, need: Bool = true) -> Bool {
        let e = app.descendants(matching: .any).matching(NSPredicate(format: "label ==[c] %@", s)).firstMatch
        guard e.waitForExistence(timeout: 12) else { say("NOT FOUND: \(s)"); if need { XCTFail(s) }; return false }
        if e.isHittable { e.tap() } else { e.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap() }
        say("pressed \(s)")
        sleep(wait)
        return true
    }
    private func has(_ app: XCUIApplication, _ s: String) -> Bool { app.descendants(matching: .any)[s].firstMatch.exists }
    private func edge(_ app: XCUIApplication) {
        app.coordinate(withNormalizedOffset: CGVector(dx: 0.002, dy: 0.6)).press(forDuration: 0.05, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.75, dy: 0.6)))
        sleep(2)
    }

    func testApp() {
        let app = XCUIApplication()
        let t = Date(); app.launch(); shot("opening")
        say("hymns are there: \(app.staticTexts["Amazing Grace"].firstMatch.waitForExistence(timeout: 200)), \(Int(Date().timeIntervalSince(t))) seconds after the tap"); shot("start")
        press(app, "Open hymn", 3); shot("hymn"); say("hymn is open: \(has(app, "Play tune"))")
        press(app, "Play tune", 8); shot("playing"); say("piano plays: \(has(app, "Stop"))")
        press(app, "Stop", 1)
        press(app, "Project", 3); shot("title")
        app.coordinate(withNormalizedOffset: CGVector(dx: 0.75, dy: 0.4)).tap(); sleep(3); shot("verse")
        XCUIDevice.shared.orientation = .landscapeLeft; sleep(4); shot("sideways")
        press(app, "Auto slides", 9); shot("auto")
        XCUIDevice.shared.orientation = .portrait; sleep(3)
        edge(app); shot("back1"); say("swipe closes the slides: \(has(app, "Play tune") && !has(app, "Auto slides"))")
        edge(app); shot("back2"); say("swipe closes the hymn: \(has(app, "Open hymn"))")
        press(app, "My hymns", 2); shot("own"); press(app, "Hymns", 2)
        press(app, "About Himno", 3); shot("about")
        press(app, "Share Himno", 4); shot("share")
        app.terminate(); XCUIDevice.shared.appearance = .dark; sleep(3)
        let u = Date(); app.launch(); say("second start: \(app.staticTexts["Amazing Grace"].firstMatch.waitForExistence(timeout: 100)), \(Int(Date().timeIntervalSince(u))) seconds"); sleep(1); shot("dark"); XCUIDevice.shared.appearance = .light
        say("app test finished")
    }

    /// The web version in Safari, and putting it on the Home Screen
    func testSafari() {
        let s = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari"), site = ProcessInfo.processInfo.environment["SITE"] ?? "https://ajcajandab-png.github.io/himno/"
        s.launch(); sleep(5)
        s.open(URL(string: site)!); sleep(12); shot("page")
        s.open(URL(string: site + "app/?install")!); sleep(25); shot("web")
        let share = { [self] () -> Bool in
            for b in ["Share", "ShareButton"] where s.buttons[b].firstMatch.exists { s.buttons[b].firstMatch.tap(); say("Share is on the bar"); sleep(4); return true }
            for b in ["More", "MoreMenuButton", "PageFormatMenuButton"] where s.buttons[b].firstMatch.exists {
                s.buttons[b].firstMatch.tap(); say("opened the menu: \(b)"); sleep(3); shot("menu")
                return press(s, "Share", 4, need: false)
            }
            return false
        }
        if !share() { say("Safari's Share button not found") }
        shot("sheet")
        for _ in 0..<4 where !s.descendants(matching: .any)["Add to Home Screen"].firstMatch.isHittable {
            let more = s.descendants(matching: .any)["View More"].firstMatch
            if more.exists && more.isHittable { more.tap(); say("pressed View More") } else { s.swipeUp() }
            sleep(2)
        }
        shot("sheet2")
        try? s.debugDescription.write(toFile: Self.out + "/safari.txt", atomically: true, encoding: .utf8)
        guard press(s, "Add to Home Screen", 5, need: false) else { return }
        shot("add"); press(s, "Add", 5, need: false); shot("home")
        let home = XCUIApplication(bundleIdentifier: "com.apple.springboard"), icon = home.icons["Himno"].firstMatch
        for _ in 0..<3 where !icon.isHittable { home.swipeLeft(); sleep(1) }
        say("icon on the Home Screen: \(icon.exists)")
        if icon.exists { icon.tap(); sleep(10); shot("installed") }
        say("Safari test finished")
    }
}
