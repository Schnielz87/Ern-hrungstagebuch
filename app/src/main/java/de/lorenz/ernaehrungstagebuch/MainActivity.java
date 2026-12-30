package de.lorenz.ernaehrungstagebuch;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.provider.MediaStore;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import androidx.core.content.FileProvider;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import org.json.JSONObject;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.ArrayDeque;
import java.util.Collections;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class MainActivity extends Activity {
    private static final String ORIGIN = "https://appassets.androidplatform.net/";
    private static final int CAMERA = 201, PICK = 202, CSV = 203;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final ArrayDeque<String> pending = new ArrayDeque<>();
    private boolean ready, stopped;
    private DiaryStore store;
    private WebView web;
    private Updates updates;
    private String exportText;
    private File cameraFile;

    @Override @SuppressLint("SetJavaScriptEnabled")
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        store = new DiaryStore(getApplicationContext());
        worker.execute(store::collect);
        updates = new Updates(this, () -> event("updateChecked", ""));
        cameraFile = new File(getCacheDir(), "camera/label.jpg");
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(248,248,242));
        ViewCompat.setOnApplyWindowInsetsListener(root, (v, wi) -> {
            Insets insets = wi.getInsets(WindowInsetsCompat.Type.systemBars() |
                WindowInsetsCompat.Type.displayCutout() | WindowInsetsCompat.Type.ime());
            v.setPadding(insets.left, insets.top, insets.right, insets.bottom);
            return WindowInsetsCompat.CONSUMED;
        });
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(248,248,242));
        web.setOverScrollMode(WebView.OVER_SCROLL_NEVER);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(false);
        web.getSettings().setBlockNetworkLoads(true);
        web.getSettings().setCacheMode(android.webkit.WebSettings.LOAD_NO_CACHE);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest request) {
                return true; // No navigations, external pages, or embedded browsers in the diary.
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView w, WebResourceRequest request) {
                String url = request.getUrl().toString();
                if (url.startsWith(ORIGIN) && "GET".equals(request.getMethod())) {
                    String path = url.substring(ORIGIN.length());
                    try {
                        if (path.startsWith("photo/"))
                            return response("image/jpeg", new FileInputStream(store.photo(path.substring(6))));
                        if (path.matches("[a-z0-9_-]+\\.(js|css|html|svg|woff2)")) {
                            String mime = path.endsWith(".js") ? "application/javascript" :
                                path.endsWith(".css") ? "text/css" : path.endsWith(".svg") ? "image/svg+xml" :
                                path.endsWith(".woff2") ? "font/woff2" : "text/html";
                            return response(mime, getAssets().open(path));
                        }
                    } catch (Exception ignored) { }
                }
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found",
                    Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
            }
            @Override public void onPageFinished(WebView view, String url) {
                if (!url.equals(ORIGIN + "index.html")) return;
                ready = true;
                while (!pending.isEmpty()) web.evaluateJavascript(pending.remove(), null);
            }
        });
        web.addJavascriptInterface(new Bridge(), "Diary");
        root.addView(web, new FrameLayout.LayoutParams(-1,-1));
        setContentView(root);
        web.loadUrl(ORIGIN + "index.html");
    }

    private WebResourceResponse response(String mime, InputStream input) {
        return new WebResourceResponse(mime, mime.startsWith("image/") || mime.startsWith("font/") ? null : "utf-8",
            200, "OK", Collections.singletonMap("Cache-Control", "no-store"), input);
    }

    private void event(String name, String data) {
        runOnUiThread(() -> {
            if (isDestroyed() || isFinishing()) return;
            String script = "window.receive(" + JSONObject.quote(name) + "," + JSONObject.quote(data) + ")";
            if (!ready) pending.add(script); else web.evaluateJavascript(script, null);
        });
    }

    public final class Bridge {
        @JavascriptInterface public String read() {
            try { return store.readAll(); } catch (Exception e) { return ""; }
        }
        @JavascriptInterface public String draft() {
            try { return store.draft(); } catch (Exception e) { return ""; }
        }
        @JavascriptInterface public boolean write(String json, boolean draft) {
            try { store.write(json,draft); return true; } catch (Exception e) { return false; }
        }
        @JavascriptInterface public boolean discard(String id) {
            try { store.discard(id); return true; } catch (Exception e) { return false; }
        }
        @JavascriptInterface public void capture(boolean camera) {
            runOnUiThread(() -> chooseImage(camera));
        }
        @JavascriptInterface public void readCrop(String file, double x1, double y1, double x2, double y2) {
            worker.execute(() -> {
                try { event("scan", Scan.crop(store, file, x1, y1, x2, y2).toString()); }
                catch (Exception | OutOfMemoryError error) {
                    event("scanError","Bitte wähle einen größeren, gut lesbaren Ausschnitt.");
                }
            });
        }
        // Called on launch, on returning to the foreground and from Settings.
        // Store the day separately from entries. The calendar in the diary can point
        // to an earlier date and must never trigger or suppress today's greeting.
        @JavascriptInterface public int dailyQuote(int count, boolean replay) {
            return DailyQuote.take(getSharedPreferences("greeting", MODE_PRIVATE),
                LocalDate.now(), count, replay);
        }
        @JavascriptInterface public void screenReady() {
            runOnUiThread(() -> {
                if (!isDestroyed() && !isFinishing()) updates.ready();
            });
        }
        @JavascriptInterface public long lastCheck() { return updates.last(); }
        @JavascriptInterface public String version() { return updates.version; }
        @JavascriptInterface public boolean auto() { return updates.auto(); }
        @JavascriptInterface public void setAuto(boolean enabled) { updates.auto(enabled); }
        @JavascriptInterface public void check() { runOnUiThread(() -> updates.check(true)); }
        @JavascriptInterface public void exportCsv(String csv) {
            runOnUiThread(() -> {
                try {
                    exportText = csv;
                    startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                        .setType("text/csv").addCategory(Intent.CATEGORY_OPENABLE)
                        .putExtra(Intent.EXTRA_TITLE, "Ernaehrungstagebuch-" + LocalDate.now() + ".csv"), CSV);
                } catch (RuntimeException e) {
                    exportText = null;
                    event("notice","Kein Speicherort verfügbar.");
                }
            });
        }
    }

    private Uri cameraUri() {
        return FileProvider.getUriForFile(this, getPackageName()+".files", cameraFile);
    }

    private void chooseImage(boolean camera) {
        try {
            if (camera) {
                File dir = cameraFile.getParentFile();
                if (!dir.exists() && !dir.mkdirs()) throw new IllegalStateException();
                if (cameraFile.exists() && !cameraFile.delete()) throw new IllegalStateException();
                Uri uri = cameraUri();
                Intent intent = new Intent(MediaStore.ACTION_IMAGE_CAPTURE)
                    .putExtra(MediaStore.EXTRA_OUTPUT, uri)
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
                intent.setClipData(ClipData.newRawUri("Zutaten", uri));
                startActivityForResult(intent, CAMERA);
            } else {
                startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE).setType("image/*"), PICK);
            }
        } catch (RuntimeException e) {
            event("scanError", camera ? "Keine Kamera verfügbar. Wähle ein Bild oder tippe die Zutaten ein." :
                "Bildauswahl nicht verfügbar.");
        }
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request,result,data);
        if (request == CSV) {
            String content = exportText;
            exportText = null;
            if (result != RESULT_OK || data == null || data.getData() == null) return;
            if (content == null) { event("notice","Bitte starte den Export erneut."); return; }
            worker.execute(() -> {
                try (OutputStream out = getContentResolver().openOutputStream(data.getData(),"wt")) {
                    if (out == null) throw new IllegalStateException();
                    out.write(content.getBytes(StandardCharsets.UTF_8));
                    out.flush();
                    event("notice","CSV gespeichert.");
                } catch (Exception e) { event("notice","Die CSV konnte nicht gespeichert werden."); }
            });
            return;
        }
        if (request != CAMERA && request != PICK) return;
        boolean camera = request == CAMERA;
        if (camera) revokeUriPermission(cameraUri(), Intent.FLAG_GRANT_READ_URI_PERMISSION |
            Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
        if (result != RESULT_OK) {
            if (camera) cameraFile.delete();
            event("scanError", "");
            return;
        }
        Uri source = camera ? cameraUri() : data == null ? null : data.getData();
        if (source == null || !"content".equals(source.getScheme())) {
            event("scanError","Bitte wähle ein anderes Bild.");
            return;
        }
        event("scanning","");
        worker.execute(() -> {
            try {
                JSONObject info = Scan.process(getContentResolver(), source, store);
                event("scan", info.toString());
            } catch (Exception | OutOfMemoryError e) {
                event("scanError","Bild nicht lesbar. Bitte erneut versuchen oder von Hand eintragen.");
            } finally { if (camera) cameraFile.delete(); }
        });
    }

    @Override public void onBackPressed() {
        if (!ready) { super.onBackPressed(); return; }
        web.evaluateJavascript("window.goBack && window.goBack()", result -> {
            if (!"true".equals(result)) finish();
        });
    }

    @Override protected void onResume() {
        super.onResume();
        if (updates != null) updates.resume();
        if (ready) event("resume", stopped ? "open" : "");
        stopped = false;
    }

    @Override protected void onPause() {
        if (updates!=null) updates.pause();
        super.onPause();
    }

    @Override protected void onStop() {
        stopped = true;
        super.onStop();
    }

    @Override protected void onDestroy() {
        updates.close();
        worker.shutdownNow();
        web.removeJavascriptInterface("Diary");
        web.destroy();
        store.close();
        super.onDestroy();
    }
}
