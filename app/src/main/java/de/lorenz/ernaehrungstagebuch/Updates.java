package de.lorenz.ernaehrungstagebuch;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.provider.Settings;
import android.widget.ProgressBar;
import android.widget.Toast;
import androidx.core.content.FileProvider;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import javax.net.ssl.HttpsURLConnection;

final class Updates {
    private static final long DAILY = 86400000L;
    private final Activity host;
    private final SharedPreferences prefs;
    private final File apk;
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private volatile boolean cancelled;
    private boolean busy;
    private Release waiting;
    private AlertDialog progress;
    final String version;
    final long code;

    Updates(Activity host) {
        this.host = host;
        prefs = host.getSharedPreferences("updates", Context.MODE_PRIVATE);
        apk = new File(host.getCacheDir(), "update/new.apk");
        try {
            PackageInfo app = host.getPackageManager().getPackageInfo(host.getPackageName(), 0);
            version = app.versionName;
            code = app.getLongVersionCode();
        } catch (PackageManager.NameNotFoundException e) {
            throw new IllegalStateException(e);
        }
    }

    boolean auto() { return prefs.getBoolean("auto", true); }
    void auto(boolean enabled) { prefs.edit().putBoolean("auto", enabled).apply(); }
    long last() { return prefs.getLong("last", 0); }

    private void ui(Runnable action) {
        host.runOnUiThread(() -> { if (!host.isDestroyed() && !host.isFinishing()) action.run(); });
    }

    private void toast(String message) { Toast.makeText(host, message, Toast.LENGTH_LONG).show(); }

    private HttpsURLConnection open(String path) throws IOException {
        URL url = new URL(path);
        for (int hop=0; hop<5; hop++) {
            if (!Release.trusted(url)) throw new IOException();
            HttpsURLConnection c = (HttpsURLConnection) url.openConnection();
            c.setInstanceFollowRedirects(false);
            c.setConnectTimeout(12000);
            c.setReadTimeout(25000);
            c.setUseCaches(false);
            c.setRequestProperty("User-Agent", "Ernaehrungstagebuch/" + version);
            c.setRequestProperty("Accept-Encoding", "identity");
            try {
                int status = c.getResponseCode();
                if (status == 200) return c;
                if (status == 404 && path.equals(Release.LATEST)) { c.disconnect(); return null; }
                String next = c.getHeaderField("Location");
                if (status < 300 || status >= 400 || next == null) throw new IOException();
                url = new URL(url, next);
            } catch (IOException e) {
                c.disconnect();
                throw e;
            }
            c.disconnect();
        }
        throw new IOException();
    }

    private Release latest() throws Exception {
        HttpsURLConnection c = open(Release.LATEST);
        if (c == null) return null;
        try (InputStream input = c.getInputStream(); ByteArrayOutputStream bytes = new ByteArrayOutputStream()) {
            byte[] buf = new byte[8192];
            int n;
            while ((n=input.read(buf)) != -1) {
                if (bytes.size()+n > 1048576) throw new IOException();
                bytes.write(buf, 0, n);
            }
            return Release.parse(bytes.toString("UTF-8"));
        } finally { c.disconnect(); }
    }

    void check(boolean manual) {
        if (!manual && (!auto() || (System.currentTimeMillis() >= last() &&
                System.currentTimeMillis()-last() < DAILY))) return;
        if (busy) { if (manual) toast("Die Prüfung läuft bereits."); return; }
        busy = true;
        if (manual) toast("Suche nach Updates …");
        io.execute(() -> {
            try {
                Release release = latest();
                boolean newer = release != null && Release.code(release.version) > code;
                prefs.edit().putLong("last", System.currentTimeMillis()).apply();
                ui(() -> {
                    busy = false;
                    if (newer) {
                        new AlertDialog.Builder(host).setTitle("Update auf " + release.version)
                            .setMessage("Installiert ist " + version + ".\n\n" + release.notes +
                                "\n\nGröße: " + String.format(Locale.GERMANY, "%.1f MB", release.size / 1000000.0))
                            .setNegativeButton("Später", null)
                            .setPositiveButton("Herunterladen", (d, w) -> download(release)).show();
                    } else if (manual) toast(release == null ? "Noch keine Version auf GitHub veröffentlicht." :
                        "Du hast die aktuelle Version " + version + ".");
                });
            } catch (Exception e) {
                ui(() -> { busy = false; if (manual) toast("GitHub konnte nicht geprüft werden. Versuche es später erneut."); });
            }
        });
    }

    private void download(Release release) {
        if (busy) return;
        busy = true;
        cancelled = false;
        ProgressBar bar = new ProgressBar(host, null, android.R.attr.progressBarStyleHorizontal);
        int px = (int) (24 * host.getResources().getDisplayMetrics().density);
        bar.setPadding(px, px/2, px, px/2);
        bar.setMax(100);
        progress = new AlertDialog.Builder(host).setTitle("Update wird geladen")
            .setView(bar).setNegativeButton("Abbrechen", (d,w) -> cancelled = true)
            .setOnCancelListener(d -> cancelled = true).show();
        io.execute(() -> {
            File tmp = new File(apk.getParentFile(), "download.part");
            try {
                File dir = apk.getParentFile();
                if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException();
                HttpsURLConnection c = open(release.url);
                MessageDigest hash = MessageDigest.getInstance("SHA-256");
                long done = 0;
                try (InputStream in = c.getInputStream(); FileOutputStream out = new FileOutputStream(tmp)) {
                    byte[] buf = new byte[65536];
                    int n, prev=-1;
                    while ((n=in.read(buf)) != -1) {
                        if (cancelled || (done+=n) > release.size) throw new IOException();
                        out.write(buf, 0, n);
                        hash.update(buf, 0, n);
                        int pct = (int)(100*done/release.size);
                        if (pct != prev) { prev = pct; ui(() -> bar.setProgress(pct)); }
                    }
                } finally { c.disconnect(); }
                StringBuilder hex = new StringBuilder("sha256:");
                for (byte b : hash.digest()) hex.append(String.format(Locale.ROOT, "%02x", b & 255));
                if (cancelled || done != release.size || (!release.digest.isEmpty() &&
                    !hex.toString().equals(release.digest)) || !tmp.renameTo(apk)) throw new IOException();
                verify(release);
                ui(() -> {
                    busy = false;
                    progress.dismiss();
                    if (!cancelled) new AlertDialog.Builder(host).setTitle("Update bereit")
                        .setMessage("Die Signatur wurde geprüft. Möchtest Du Version " + release.version +
                            " installieren? Deine Einträge bleiben erhalten.")
                        .setNegativeButton("Später", null)
                        .setPositiveButton("Installieren", (d,w) -> install(release)).show();
                });
            } catch (Exception e) {
                tmp.delete();
                apk.delete();
                ui(() -> { busy = false; progress.dismiss(); if (!cancelled)
                    toast("Download oder Prüfung fehlgeschlagen. Es wurde nichts installiert."); });
            }
        });
    }

    private void verify(Release release) throws Exception {
        PackageManager pm = host.getPackageManager();
        PackageInfo here = pm.getPackageInfo(host.getPackageName(), PackageManager.GET_SIGNING_CERTIFICATES);
        PackageInfo next = pm.getPackageArchiveInfo(apk.getAbsolutePath(), PackageManager.GET_SIGNING_CERTIFICATES);
        if (next == null || !here.packageName.equals(next.packageName) ||
            !release.version.equals(next.versionName) || next.getLongVersionCode() != Release.code(release.version) ||
            next.getLongVersionCode() <= here.getLongVersionCode() || next.signingInfo == null ||
            here.signingInfo == null || here.signingInfo.getApkContentsSigners().length != 1 ||
            !Arrays.equals(here.signingInfo.getApkContentsSigners(), next.signingInfo.getApkContentsSigners()))
            throw new IOException();
    }

    private void install(Release release) {
        if (!host.getPackageManager().canRequestPackageInstalls()) {
            waiting = release;
            try {
                toast("Erlaube dieser App die Installation und gehe dann zurück.");
                host.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:" + host.getPackageName())));
            } catch (RuntimeException e) { waiting = null; toast("Installation ist auf diesem Gerät gesperrt."); }
            return;
        }
        io.execute(() -> {
            try {
                verify(release);
                Uri uri = FileProvider.getUriForFile(host, host.getPackageName()+".files", apk);
                Intent i = new Intent(Intent.ACTION_VIEW).setDataAndType(uri, "application/vnd.android.package-archive")
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                i.setClipData(ClipData.newRawUri("APK", uri));
                ui(() -> { try { host.startActivity(i); }
                    catch (RuntimeException e) { toast("Android konnte die Installation nicht öffnen."); } });
            } catch (Exception e) { ui(() -> toast("APK nicht mehr gültig. Bitte neu laden.")); }
        });
    }

    void resume() {
        Release release = waiting;
        waiting = null;
        if (release != null && host.getPackageManager().canRequestPackageInstalls()) install(release);
    }

    void close() {
        cancelled = true;
        if (progress != null) progress.dismiss();
        io.shutdownNow();
    }
}
