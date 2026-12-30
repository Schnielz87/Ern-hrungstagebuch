package de.lorenz.ernaehrungstagebuch;

import static org.junit.Assert.*;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.net.Uri;
import android.view.ViewGroup;
import android.webkit.WebView;
import androidx.core.content.FileProvider;
import androidx.test.core.app.ActivityScenario;
import androidx.test.platform.app.InstrumentationRegistry;
import org.json.JSONObject;
import org.junit.Test;
import java.io.File;
import java.io.FileOutputStream;
import java.util.Locale;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

public class DiaryAndroidTest {
    private final Context target = InstrumentationRegistry.getInstrumentation().getTargetContext();

    private String evaluate(ActivityScenario<MainActivity> app, String script) throws Exception {
        CompletableFuture<String> result = new CompletableFuture<>();
        app.onActivity(activity -> {
            ViewGroup content = activity.findViewById(android.R.id.content);
            WebView web = (WebView)((ViewGroup)content.getChildAt(0)).getChildAt(0);
            web.evaluateJavascript(script, result::complete);
        });
        return result.get(45, TimeUnit.SECONDS);
    }

    private void waitFor(ActivityScenario<MainActivity> app, String condition) throws Exception {
        for (int i=0; i<180; i++) {
            if ("true".equals(evaluate(app, "!!("+condition+")"))) return;
            Thread.sleep(250);
        }
        fail("WebView: "+condition+" | "+evaluate(app, "document.body && document.body.innerText"));
    }

    @Test public void manualEntrySurvivesRecreation() throws Exception {
        target.getSharedPreferences("updates",Context.MODE_PRIVATE).edit().putBoolean("auto",false).commit();
        try (ActivityScenario<MainActivity> app = ActivityScenario.launch(MainActivity.class)) {
            waitFor(app,"document.querySelector('[data-action=add]')");
            evaluate(app, "document.querySelector('[data-action=add]').click();" +
                "document.getElementById('food').value='Testapfel';" +
                "document.getElementById('food').dispatchEvent(new Event('input',{bubbles:true}));" +
                "document.querySelector('[data-action=react][data-value=no]').click();" +
                "document.querySelector('[data-action=save]').click()");
            waitFor(app,"document.querySelector('.entry-text') && document.body.innerText.includes('Testapfel')");
            app.recreate();
            waitFor(app,"document.body && document.body.innerText.includes('Testapfel')");
            assertEquals("true",evaluate(app,"document.body.innerText.includes('Keine Reaktion')"));
        }
    }

    @Test public void realOfflineRecognitionFromContentUri() throws Exception {
        File label = new File(target.getCacheDir(),"camera/test.jpg");
        label.getParentFile().mkdirs();
        Bitmap image = Bitmap.createBitmap(1320,420,Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(image);
        canvas.drawColor(Color.WHITE);
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        paint.setTextSize(68);
        paint.setColor(Color.BLACK);
        canvas.drawText("Zutaten: Milch, Zucker, Salz",75,145,paint);
        canvas.drawText("Nährwerte je 100 g",75,280,paint);
        try (FileOutputStream stream = new FileOutputStream(label)) {
            image.compress(Bitmap.CompressFormat.JPEG,95,stream);
        }
        image.recycle();
        Uri source = FileProvider.getUriForFile(target, target.getPackageName()+".files",label);
        try (DiaryStore store = new DiaryStore(target)) {
            JSONObject scan = Scan.process(target.getContentResolver(),source,store);
            String text = scan.getString("text").toLowerCase(Locale.GERMAN);
            assertTrue(text,text.contains("milch") && text.contains("zucker") && text.contains("salz"));
            File copy = store.photo(scan.getString("file"));
            assertTrue(copy.length()>0);
            copy.delete();
        } finally { label.delete(); }
    }
}
