package de.lorenz.ernaehrungstagebuch;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ClipData;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.widget.ProgressBar;
import android.widget.Toast;
import androidx.core.content.FileProvider;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import javax.net.ssl.HttpsURLConnection;

final class Updates {
    private final Handler main=new Handler(Looper.getMainLooper());
    private final Runnable timer=this::tick;
    private final SharedPreferences.OnSharedPreferenceChangeListener observer;
    private boolean foreground, screenReady, checking, closed;
    private AlertDialog prompt;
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

    Updates(Activity host, Runnable statusChanged) {
        this.host = host;
        prefs = UpdateChecks.preferences(host);
        observer=(storage,key) -> {
            if (closed) return;
            if ("last".equals(key)) {
                statusChanged.run();
                main.removeCallbacks(timer);
                main.post(timer);
            }
        };
        prefs.registerOnSharedPreferenceChangeListener(observer);
        UpdateJob.ensure(host);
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
    void auto(boolean enabled) {
        prefs.edit().putBoolean("auto", enabled).apply();
        ui(() -> {
            UpdateJob.ensure(host);
            tick();
        });
    }
    long last() { return prefs.getLong("last", 0); }

    private void ui(Runnable action) {
        host.runOnUiThread(() -> { if (!host.isDestroyed() && !host.isFinishing()) action.run(); });
    }

    private void toast(String message) { Toast.makeText(host, message, Toast.LENGTH_LONG).show(); }

    void ready() {
        screenReady=true;
        tick();
    }

    // Also cover a device that stays in the foreground all day and a job that
    // Android deferred while the phone was idle.
    private void tick() {
        main.removeCallbacks(timer);
        if (closed || !foreground || !screenReady || !auto()) return;
        long delay=UpdatePolicy.delay(last(),System.currentTimeMillis());
        if (delay==0 && !checking && !busy) {
            check(false);
            return;
        }
        offerCached();
        main.postDelayed(timer,delay==0?UpdatePolicy.RETRY:delay);
    }

    private void offerCached() {
        if (checking || busy || prompt!=null) return;
        Release cached=UpdateChecks.pending(prefs,code);
        if (cached!=null && UpdatePolicy.offer(cached.version,prefs.getString("shown",""),
                prefs.getLong("shownAt",0),System.currentTimeMillis())) present(cached);
    }

    void check(boolean fromButton) {
        if (closed || (!fromButton && !auto())) return;
        if (checking || busy) {
            if (fromButton) toast("Die Prüfung oder ein Download läuft bereits.");
            return;
        }
        checking=true;
        if (fromButton) toast("Suche nach Updates …");
        UpdateChecks.QUEUE.execute(() -> {
            try {
                Release release=UpdateChecks.check(host.getApplicationContext(),fromButton,null);
                main.post(() -> {
                    UpdateJob.ensure(host.getApplicationContext());
                    if (closed) return;
                    checking=false;
                    if (fromButton && foreground && screenReady) {
                        if (release!=null) present(release);
                        else toast("Du hast die aktuelle Version " + version + ".");
                    }
                    tick();
                });
            } catch (Exception unavailable) {
                main.post(() -> {
                    if (closed) return;
                    checking=false;
                    if (fromButton && foreground) toast("GitHub konnte nicht geprüft werden. Versuche es später erneut.");
                    main.removeCallbacks(timer);
                    if (foreground && screenReady && auto()) {
                        offerCached();
                        long delay=UpdatePolicy.delay(last(),System.currentTimeMillis());
                        main.postDelayed(timer,delay==0?UpdatePolicy.RETRY:delay);
                    }
                });
            }
        });
    }

    private void present(Release release) {
        if (prompt!=null || busy || !foreground || !screenReady || closed ||
                host.isFinishing() || host.isDestroyed()) return;
        String size=String.format(Locale.GERMANY,"%.1f MB",release.size/1000000.0);
        prompt=new AlertDialog.Builder(host).setTitle("Update auf " + release.version)
            .setMessage("Installiert ist " + version + ".\n\n" + release.notes +
                "\n\nGröße: " + size)
            .setNegativeButton("Später",null)
            .setPositiveButton("Herunterladen",(d,w) -> download(release))
            .setOnDismissListener(d -> prompt=null)
            .show();
        prefs.edit().putString("shown",release.version)
            .putLong("shownAt",System.currentTimeMillis()).apply();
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
                HttpsURLConnection c = UpdateChecks.open(release.url,version,null);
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

    void pause() {
        foreground=false;
        screenReady=false;
        main.removeCallbacks(timer);
    }

    void resume() {
        foreground=true;
        if (screenReady) tick();
        Release release = waiting;
        waiting = null;
        if (release != null && host.getPackageManager().canRequestPackageInstalls()) install(release);
    }

    void close() {
        closed=true;
        pause();
        prefs.unregisterOnSharedPreferenceChangeListener(observer);
        if (prompt!=null) prompt.dismiss();
        cancelled = true;
        if (progress != null) progress.dismiss();
        io.shutdownNow();
    }
}
