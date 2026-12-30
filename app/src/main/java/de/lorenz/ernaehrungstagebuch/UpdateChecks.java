package de.lorenz.ernaehrungstagebuch;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.net.Network;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import javax.net.ssl.HttpsURLConnection;

/** One serial queue for scheduled, foreground and user-requested metadata checks.
 * These tasks have no dependency on the diary, camera or an Activity. */
final class UpdateChecks {
    static final ExecutorService QUEUE=Executors.newSingleThreadExecutor();

    private UpdateChecks() {}

    static SharedPreferences preferences(Context app) {
        return app.getSharedPreferences("updates",Context.MODE_PRIVATE);
    }

    static Release check(Context app, boolean manual, Network network) throws Exception {
        SharedPreferences prefs=preferences(app);
        if (!manual && (!prefs.getBoolean("auto",true) ||
                UpdatePolicy.delay(prefs.getLong("last",0),System.currentTimeMillis())>0)) return null;
        PackageInfo here=app.getPackageManager().getPackageInfo(app.getPackageName(),0);
        Release release=latest(here.versionName,network);
        if (Thread.currentThread().isInterrupted() || (!manual && !prefs.getBoolean("auto",true))) return null;
        return record(prefs,release,here.getLongVersionCode(),System.currentTimeMillis());
    }

    static Release record(SharedPreferences prefs, Release release, long installed, long now) throws Exception {
        boolean newer=Release.code(release.version)>installed;
        SharedPreferences.Editor edit=prefs.edit().putLong("last",now);
        if (newer) edit.putString("pending",release.cache());
        else edit.remove("pending");
        if (!edit.commit()) throw new IOException("Prüfzeit nicht gespeichert");
        return newer?release:null;
    }

    static Release pending(SharedPreferences prefs,long installed) {
        String cached=prefs.getString("pending",null);
        if (cached==null) return null;
        try {
            Release release=Release.parse(cached);
            if (Release.code(release.version)>installed) return release;
        } catch (Exception ignored) {
            // Revalidate the cached public metadata before using its download URL.
        }
        prefs.edit().remove("pending").apply();
        return null;
    }

    static HttpsURLConnection open(String path, String version, Network network) throws IOException {
        URL url = new URL(path);
        for (int hop=0; hop<5; hop++) {
            if (Thread.currentThread().isInterrupted() || !Release.trusted(url)) throw new IOException();
            HttpsURLConnection c = (HttpsURLConnection) (network==null ? url.openConnection() : network.openConnection(url));
            c.setInstanceFollowRedirects(false);
            c.setConnectTimeout(12000);
            c.setReadTimeout(25000);
            c.setUseCaches(false);
            c.setRequestProperty("User-Agent", "Ernaehrungstagebuch/" + version);
            c.setRequestProperty("Accept-Encoding", "identity");
            try {
                int status = c.getResponseCode();
                if (status == 200) return c;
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

    private static Release latest(String version, Network network) throws Exception {
        HttpsURLConnection c = open(Release.LATEST,version,network);
        try (InputStream input = c.getInputStream(); ByteArrayOutputStream bytes = new ByteArrayOutputStream()) {
            byte[] buf = new byte[8192];
            int n;
            while ((n=input.read(buf)) != -1) {
                if (Thread.currentThread().isInterrupted() || bytes.size()+n > 1048576) throw new IOException();
                bytes.write(buf, 0, n);
            }
            return Release.parse(bytes.toString("UTF-8"));
        } finally { c.disconnect(); }
    }
}
