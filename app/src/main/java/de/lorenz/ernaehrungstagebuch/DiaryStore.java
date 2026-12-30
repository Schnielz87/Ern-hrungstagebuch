package de.lorenz.ernaehrungstagebuch;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import java.io.File;
import java.io.IOException;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

/** The draft survives recreation by Android while the camera is in front. */
final class DiaryStore extends SQLiteOpenHelper {
    private static final String DRAFT = "_draft";
    private final File photos;

    DiaryStore(Context context) {
        super(context, "diary.db", null, 1);
        photos = new File(context.getFilesDir(), "photos");
    }

    @Override public void onCreate(SQLiteDatabase db) {
        db.execSQL("CREATE TABLE entries (id TEXT PRIMARY KEY, body TEXT NOT NULL)");
    }

    @Override public void onUpgrade(SQLiteDatabase db, int oldVersion, int newVersion) {
        throw new IllegalStateException("Fehlende Datenmigration");
    }

    File photo(String file) throws IOException {
        if (!file.matches("[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.jpg"))
            throw new IOException("Ungültiges Foto");
        return new File(photos, file);
    }

    File newPhoto() throws IOException {
        if (!photos.isDirectory() && !photos.mkdirs()) throw new IOException();
        return photo(UUID.randomUUID() + ".jpg");
    }

    synchronized String readAll() {
        StringBuilder json = new StringBuilder("[");
        try (Cursor c = getReadableDatabase().query("entries", new String[]{"body"},
                "id<>?", new String[]{DRAFT}, null, null, null)) {
            while (c.moveToNext()) {
                if (json.length() > 1) json.append(',');
                json.append(c.getString(0));
            }
        }
        return json.append(']').toString();
    }

    synchronized String draft() {
        try (Cursor c = getReadableDatabase().query("entries", new String[]{"body"},
                "id=?", new String[]{DRAFT}, null, null, null)) {
            return c.moveToFirst() ? c.getString(0) : "";
        }
    }

    // Existing 1.0 rows can sit next to new meals and an unfinished scan.
    // Always retain all referenced files until the save transaction succeeds.
    private void photosOf(JSONObject row, Set<String> keep) throws JSONException, IOException {
        JSONArray items = row.optJSONArray("products");
        if (items == null) items = new JSONArray().put(row);
        if (items.length() < 1 || items.length() > 20) throw new IOException();
        for (int i=0; i<items.length(); i++) {
            JSONArray a = items.getJSONObject(i).getJSONArray("photos");
            if (a.length() > 6) throw new IOException();
            for (int n=0; n<a.length(); n++) {
                String name = a.getString(n);
                photo(name);
                keep.add(name);
            }
        }
        JSONObject pending = row.optJSONObject("review");
        if (pending != null) {
            String name = pending.getString("file");
            photo(name);
            keep.add(name);
        }
    }

    private Set<String> attached() throws JSONException, IOException {
        Set<String> keep = new HashSet<>();
        try (Cursor c = getReadableDatabase().rawQuery("SELECT body FROM entries WHERE instr(body,'.jpg')>0", null)) {
            while (c.moveToNext()) {
                photosOf(new JSONObject(c.getString(0)), keep);
            }
        }
        return keep;
    }

    synchronized void collect() {
        File[] files = photos.listFiles();
        if (files == null || files.length == 0) return;
        try {
            Set<String> keep = attached();
            for (File file : files) if (!keep.contains(file.getName())) file.delete();
        } catch (Exception ignored) {
            // If a row cannot be read, keep all images until the next successful save.
        }
    }

    synchronized void write(String json, boolean draft) throws JSONException, IOException {
        if (json.length() > 460000) throw new IOException();
        JSONObject body = new JSONObject(json);
        String id = body.getString("id");
        if (!id.matches("[A-Za-z0-9-]{8,80}")) throw new IOException();
        if (!draft && body.has("review")) throw new IOException();
        photosOf(body, new HashSet<>());
        ContentValues row = new ContentValues();
        row.put("id", draft ? DRAFT : id);
        row.put("body", body.toString());
        SQLiteDatabase db = getWritableDatabase();
        db.beginTransaction();
        try {
            if (db.replaceOrThrow("entries", null, row) < 0) throw new IOException();
            if (!draft) db.delete("entries", "id=?", new String[]{DRAFT});
            db.setTransactionSuccessful();
        } finally {
            db.endTransaction();
        }
        if (!draft) collect();
    }

    synchronized void discard(String id) {
        getWritableDatabase().delete("entries", "id=? OR id=?", new String[]{DRAFT, id});
        collect();
    }
}
