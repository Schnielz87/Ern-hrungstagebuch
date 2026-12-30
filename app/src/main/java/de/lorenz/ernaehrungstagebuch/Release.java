package de.lorenz.ernaehrungstagebuch;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import java.io.IOException;
import java.net.URL;
import java.util.Locale;

final class Release {
    static final String REPO = "Schnielz87/Ern-hrungstagebuch";
    static final String LATEST = "https://api.github.com/repos/" + REPO + "/releases/latest";
    static final String FILE = "Ernaehrungstagebuch.apk";
    static final int LIMIT = 150 * 1024 * 1024;
    final String version, url, notes, digest;
    final long size;

    private Release(String version, String url, String notes, String digest, long size) {
        this.version = version;
        this.url = url;
        this.notes = notes;
        this.digest = digest;
        this.size = size;
    }

    static int code(String version) throws IOException {
        if (!version.matches("(0|[1-9][0-9]{0,4})\\.(0|[1-9][0-9]?)\\.(0|[1-9][0-9]?)"))
            throw new IOException("Unbekannte Versionsnummer");
        String[] parts = version.split("\\.");
        return 10000 * Integer.parseInt(parts[0]) + 100 * Integer.parseInt(parts[1])
            + Integer.parseInt(parts[2]);
    }

    static Release parse(String json) throws IOException, JSONException {
        JSONObject data = new JSONObject(json);
        String tag = data.getString("tag_name");
        if (!tag.startsWith("v") || data.optBoolean("draft") || data.optBoolean("prerelease"))
            throw new IOException("Keine stabile Version");
        String version = tag.substring(1);
        code(version);
        JSONArray assets = data.getJSONArray("assets");
        for (int i=0; i<assets.length(); i++) {
            JSONObject asset = assets.getJSONObject(i);
            String filename = asset.getString("name");
            if (!FILE.equals(filename) && !("Ernaehrungstagebuch-"+tag+".apk").equals(filename)) continue;
            String url = asset.getString("browser_download_url");
            String expected = "https://github.com/" + REPO + "/releases/download/" + tag + "/" + filename;
            long size = asset.getLong("size");
            String digest = asset.isNull("digest") ? "" : asset.getString("digest").toLowerCase(Locale.ROOT);
            if (!url.equals(expected) || size <= 0 || size > LIMIT ||
                    (!digest.isEmpty() && !digest.matches("sha256:[0-9a-f]{64}")))
                throw new IOException("Ungültige APK-Angaben");
            String notes = data.optString("body", "").trim();
            return new Release(version, url, notes.substring(0, Math.min(1500, notes.length())), digest, size);
        }
        throw new IOException("Zu dieser Version fehlt die APK.");
    }

    // Retain only the validated asset and short release notes, not the full API response.
    String cache() throws JSONException {
        JSONObject asset=new JSONObject().put("name",url.substring(url.lastIndexOf('/')+1))
            .put("browser_download_url",url).put("size",size).put("digest",digest);
        return new JSONObject().put("tag_name","v"+version).put("body",notes)
            .put("assets",new JSONArray().put(asset)).toString();
    }

    static boolean trusted(URL url) {
        String h = url.getHost();
        return url.getProtocol().equals("https") && url.getUserInfo() == null &&
            (url.getPort() == -1 || url.getPort() == 443) &&
            (h.equals("github.com") || h.equals("api.github.com") ||
             h.equals("release-assets.githubusercontent.com") || h.equals("objects.githubusercontent.com") ||
             h.equals("github-releases.githubusercontent.com"));
    }
}
