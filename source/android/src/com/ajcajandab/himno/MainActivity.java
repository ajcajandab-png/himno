package com.ajcajandab.himno;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.graphics.Color;
import android.graphics.Insets;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.PowerManager;
import android.os.SystemClock;
import android.provider.MediaStore;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.ViewTreeObserver;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.window.OnBackInvokedDispatcher;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.HashMap;
import java.util.Map;

/**
 * Himno - SDA Hymnals, compiled by JC.
 * One screen that shows the hymnal pages stored inside the app (assets/www).
 * The pages ask for things only Android can do through the "HimnoApp" object: see Bridge below and web/shell.js.
 */
public final class MainActivity extends Activity {
    /** Google keeps this address free for pages that live inside an app. It never leaves the phone. */
    private static final String HOST = "appassets.androidplatform.net";
    private static final String HOME = "https://" + HOST + "/index.html";
    private static final int OLDEST_WEBVIEW = 92;

    private FrameLayout root;
    private WebView web;
    private View cover;                                     // the blue opening screen, on top until the hymns are loaded
    private volatile String edges = "0,0,0,0";
    private boolean full;
    private boolean shown;                                  // Himno is on the screen right now
    private long lost;                                      // when the phone last closed the page to free memory
    private volatile boolean ready;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        setVolumeControlStream(AudioManager.STREAM_MUSIC);
        root = new FrameLayout(this);
        root.setBackgroundColor(getColor(R.color.page));
        root.setOnApplyWindowInsetsListener((v, in) -> { applyEdges(in); return none(in); });
        setContentView(root);
        edgeToEdge();
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
        }
        if (start(saved)) holdOpeningScreen();
    }

    // ---- The page

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    private boolean start(Bundle saved) {
        try {
            web = new WebView(this);
        } catch (RuntimeException e) {          // WebView is missing, switched off or being updated right now
            ready = true;
            askForWebView(false);
            return false;
        }
        web.setBackgroundColor(getColor(R.color.page));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSupportZoom(false);
        s.setTextZoom(Math.min(s.getTextZoom(), 130));      // larger letters are possible with A+ in Himno
        web.addJavascriptInterface(new Bridge(), "HimnoApp");
        web.setWebViewClient(new Pages());
        root.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        cover();
        if (saved == null || web.restoreState(saved) == null) web.loadUrl(HOME);
        if (webViewVersion() < OLDEST_WEBVIEW) askForWebView(webViewVersion() >= 85);     // below 85 nothing would show
        return true;
    }

    /** Gives the page its files from inside the app. */
    private final class Pages extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (!HOST.equals(u.getHost())) return null;
            String path = u.getPath() == null || u.getPath().length() < 2 ? "index.html" : u.getPath().substring(1);
            Map<String, String> h = new HashMap<>();
            h.put("Cache-Control", "max-age=86400");
            try {
                InputStream in = getAssets().open("www/" + path);
                String type = type(path);
                return new WebResourceResponse(type, type.startsWith("text") || type.contains("json") ? "utf-8" : null, 200, "OK", h, in);
            } catch (IOException | IllegalArgumentException e) {
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", h, new ByteArrayInputStream(new byte[0]));
            }
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            if (HOST.equals(r.getUrl().getHost())) return false;
            openOutside(r.getUrl());
            return true;
        }

        @Override
        public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            uncover();
            root.removeAllViews();                          // the phone ran out of memory and closed the page
            v.destroy();
            web = null;
            fullScreen(false);
            getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            long now = SystemClock.uptimeMillis();
            if (lost > 0 && now - lost < 10000) { finish(); return true; }      // twice in ten seconds: stop trying
            lost = now;
            if (shown) start(null);                         // in the background: onRestart opens it again
            return true;
        }
    }

    private static String type(String path) {
        switch (path.substring(path.lastIndexOf('.') + 1)) {
            case "html": return "text/html";
            case "js": return "text/javascript";
            case "css": return "text/css";
            case "json": return "application/json";
            case "jpg": return "image/jpeg";
            case "png": return "image/png";
            case "svg": return "image/svg+xml";
            case "mp3": return "audio/mpeg";
            case "woff2": return "font/woff2";
            default: return "text/plain";
        }
    }

    /** What the page can ask for. These calls arrive on another thread. */
    private final class Bridge {
        @JavascriptInterface public String edges() { return edges; }
        @JavascriptInterface public void ready() { ready = true; root.post(MainActivity.this::uncover); }
        @JavascriptInterface public void full(boolean on) { runOnUiThread(() -> fullScreen(on)); }
        @JavascriptInterface public void awake(boolean on) {
            runOnUiThread(() -> {
                if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            });
        }
        @JavascriptInterface public void share(String text) {
            runOnUiThread(() -> {
                Intent i = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text);
                startActivity(Intent.createChooser(i, getString(R.string.share)));
            });
        }
        /** Puts a picture from the app into the phone's photos. Android 10 and newer allow this without asking. */
        @JavascriptInterface public boolean save(String file, String name) {
            if (Build.VERSION.SDK_INT < 29) return false;                      // the page then opens it in the browser instead
            ContentValues v = new ContentValues();
            v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
            v.put(MediaStore.MediaColumns.MIME_TYPE, "image/jpeg");
            v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/Himno");
            Uri u = null;
            try {
                u = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
                if (u == null) return false;
                try (InputStream in = getAssets().open("www/" + file); OutputStream out = getContentResolver().openOutputStream(u)) {
                    byte[] b = new byte[16384];
                    for (int n; (n = in.read(b)) > 0; ) out.write(b, 0, n);
                }
                return true;
            } catch (IOException | RuntimeException e) {
                if (u != null) getContentResolver().delete(u, null, null);
                return false;
            }
        }
        @JavascriptInterface public void open(String url) { runOnUiThread(() -> openOutside(Uri.parse(url))); }
    }

    private void openOutside(Uri u) {
        if (!"https".equals(u.getScheme())) return;
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE));
        } catch (ActivityNotFoundException ignored) { /* no browser on this phone */ }
    }

    private void tell(String script) { if (web != null) web.evaluateJavascript(script, null); }

    // ---- The opening screen. Android's own one is held for a moment. On a slow phone ours, which looks the same, takes over.

    private void cover() {
        uncover();
        cover = new View(this);
        cover.setBackground(getDrawable(R.drawable.start));
        root.addView(cover, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        final View mine = cover;
        if (webViewVersion() >= 85) root.postDelayed(() -> { if (cover == mine) uncover(); }, 15000);
    }

    private void uncover() {
        if (cover != null) { root.removeView(cover); cover = null; }
        root.invalidate();
    }

    private void holdOpeningScreen() {
        final long until = SystemClock.uptimeMillis() + 1500;
        root.getViewTreeObserver().addOnPreDrawListener(new ViewTreeObserver.OnPreDrawListener() {
            @Override public boolean onPreDraw() {
                if (!ready && SystemClock.uptimeMillis() < until) { root.postDelayed(root::invalidate, 60); return false; }
                root.getViewTreeObserver().removeOnPreDrawListener(this);
                return true;
            }
        });
    }

    // ---- Back: Himno closes the slides, then the hymn, then the list. At the start screen, Back leaves the app.

    private void back() {
        if (web == null) { finish(); return; }
        web.evaluateJavascript("window.himnoBack?himnoBack():false", v -> { if (!"true".equals(v)) moveTaskToBack(true); });
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() { back(); }                 // Android 12 and older

    // ---- The whole screen, with the edges handed to the page

    @SuppressWarnings("deprecation")
    private void edgeToEdge() {
        Window w = getWindow();
        w.setStatusBarColor(Color.TRANSPARENT);
        w.setNavigationBarColor(Color.TRANSPARENT);
        if (Build.VERSION.SDK_INT >= 30) {
            w.setDecorFitsSystemWindows(false);
            WindowInsetsController c = w.getInsetsController();
            boolean light = getResources().getBoolean(R.bool.light);
            if (c != null) {
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                c.setSystemBarsAppearance(light ? WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS : 0,
                        WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS | WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS);
            }
        } else {
            legacyBars();
        }
    }

    @SuppressWarnings("deprecation")
    private void legacyBars() {                             // Android 8 to 10
        int f = View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION;
        if (getResources().getBoolean(R.bool.light)) f |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        if (full) f |= View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY;
        getWindow().getDecorView().setSystemUiVisibility(f);
    }

    private void fullScreen(boolean on) {
        if (full == on) return;
        full = on;
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) { if (on) c.hide(WindowInsets.Type.systemBars()); else c.show(WindowInsets.Type.systemBars()); }
        } else {
            legacyBars();
        }
        root.requestApplyInsets();
    }

    @SuppressWarnings("deprecation")
    private void applyEdges(WindowInsets in) {
        int l, t, r, b, keys;
        if (Build.VERSION.SDK_INT >= 30) {
            Insets e = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
            keys = in.getInsets(WindowInsets.Type.ime()).bottom;
            l = e.left; t = e.top; r = e.right; b = e.bottom;
        } else {
            l = in.getSystemWindowInsetLeft(); t = in.getSystemWindowInsetTop(); r = in.getSystemWindowInsetRight();
            b = in.getStableInsetBottom();
            keys = in.getSystemWindowInsetBottom() > b ? in.getSystemWindowInsetBottom() : 0;
            if (full) { t = 0; b = 0; }
        }
        if (web != null) {                                  // the keyboard pushes the page up
            FrameLayout.LayoutParams p = (FrameLayout.LayoutParams) web.getLayoutParams();
            if (p.bottomMargin != keys) { p.bottomMargin = keys; web.setLayoutParams(p); }
        }
        if (keys > 0) b = 0;
        float d = getResources().getDisplayMetrics().density;
        String now = Math.round(t / d) + "," + Math.round(r / d) + "," + Math.round(b / d) + "," + Math.round(l / d);
        if (!now.equals(edges)) { edges = now; tell("window.himnoEdges&&himnoEdges(" + now + ")"); }
    }

    /** The page gets its edges from us, so the WebView must not count them a second time. */
    @SuppressWarnings("deprecation")
    private static WindowInsets none(WindowInsets in) {
        return Build.VERSION.SDK_INT >= 30 ? WindowInsets.CONSUMED : in.consumeSystemWindowInsets();
    }

    // ---- Old phones: the page needs a WebView from 2021 or newer

    private static int webViewVersion() {
        PackageInfo p = WebView.getCurrentWebViewPackage();
        if (p == null || p.versionName == null) return OLDEST_WEBVIEW;
        try { return Integer.parseInt(p.versionName.split("\\.")[0]); } catch (NumberFormatException e) { return OLDEST_WEBVIEW; }
    }

    private void askForWebView(boolean canTry) {
        PackageInfo p = WebView.getCurrentWebViewPackage();
        String id = p != null ? p.packageName : "com.google.android.webview";
        AlertDialog.Builder b = new AlertDialog.Builder(this).setTitle(R.string.old_title).setMessage(R.string.old_text)
                .setPositiveButton(R.string.old_yes, (x, y) -> openOutside(Uri.parse("https://play.google.com/store/apps/details?id=" + id)));
        if (canTry) b.setNegativeButton(R.string.old_no, null);
        else b.setOnCancelListener(x -> finish());
        b.show();
    }

    // ---- Coming and going

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        if (web != null) web.saveState(out);
    }

    @Override
    protected void onRestart() {
        super.onRestart();
        if (web == null) start(null);                       // closed to free memory, or WebView was updated meanwhile
        else if (webViewVersion() < 85) askForWebView(false);
    }

    @Override
    protected void onStart() {
        super.onStart();
        shown = true;
    }

    @Override
    protected void onStop() {
        super.onStop();
        shown = false;
        PowerManager pm = getSystemService(PowerManager.class);
        if (pm != null && pm.isInteractive()) tell("dispatchEvent(new Event('himno:stop'))");   // left for another app: the music stops
    }

    @Override
    protected void onDestroy() {
        if (web != null) { root.removeAllViews(); web.destroy(); web = null; }
        super.onDestroy();
    }
}
