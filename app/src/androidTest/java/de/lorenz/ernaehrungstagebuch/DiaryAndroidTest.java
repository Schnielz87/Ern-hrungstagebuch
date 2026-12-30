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

    private void openDiary(ActivityScenario<MainActivity> app) throws Exception {
        waitFor(app,"document.querySelector('[data-action=add]')");
        evaluate(app,"if(!document.getElementById('greeting').hidden) document.querySelector('.morning-close').click()");
        waitFor(app,"document.getElementById('greeting').hidden");
    }

    @Test public void localCalendarAndSequenceWrap() {
        android.content.SharedPreferences prefs = target.getSharedPreferences("dayTest",Context.MODE_PRIVATE);
        prefs.edit().clear().commit();
        java.time.LocalDate start = java.time.LocalDate.of(2028,2,28);
        assertEquals(0,DailyQuote.take(prefs,start,3,false));
        assertEquals(-1,DailyQuote.take(prefs,start,3,false));
        assertEquals(0,DailyQuote.take(prefs,start,3,true));
        assertEquals(1,DailyQuote.take(prefs,start.plusDays(1),3,false));
        assertEquals(2,DailyQuote.take(prefs,start.plusDays(9),3,false));
        assertEquals(2,DailyQuote.take(prefs,start.plusDays(9),3,true));
        assertEquals(0,DailyQuote.take(prefs,start.plusDays(10),3,false));
    }

    @Test public void replayBeforeAndAfterMidnight() {
        android.content.SharedPreferences prefs = target.getSharedPreferences("dayTest",Context.MODE_PRIVATE);
        java.time.LocalDate date = java.time.LocalDate.of(2028,2,29);
        // Same state as after closing the daily greeting in 1.3.1.
        prefs.edit().clear().putString("date",date.toString()).putInt("next",366).commit();
        java.util.Map<String,?> original = prefs.getAll();
        assertEquals(-1,DailyQuote.take(prefs,date,366,false));
        for (int n=0;n<3;n++) assertEquals(365,DailyQuote.take(prefs,date,366,true));
        assertEquals(original,prefs.getAll());
        // Settings stayed open past midnight. Show the next card just once.
        assertEquals(0,DailyQuote.take(prefs,date.plusDays(1),366,true));
        assertEquals(-1,DailyQuote.take(prefs,date.plusDays(1),366,false));
        assertEquals(0,DailyQuote.take(prefs,date.plusDays(1),366,true));
        assertEquals(1,DailyQuote.take(prefs,date.plusDays(2),366,false));
    }

    @Test public void greetingAppearsOnceThenNextDay() throws Exception {
        target.getSharedPreferences("updates",Context.MODE_PRIVATE).edit().putBoolean("auto",false).commit();
        android.content.SharedPreferences prefs = target.getSharedPreferences("greeting",Context.MODE_PRIVATE);
        prefs.edit().clear().commit();
        try (ActivityScenario<MainActivity> app = ActivityScenario.launch(MainActivity.class)) {
            waitFor(app,"document.querySelector('.morning-close')");
            assertEquals("true",evaluate(app,"document.getElementById('salutation').textContent.includes('Hallo Gina,')"));
            assertEquals("true",evaluate(app,"document.getElementById('saying').innerText.includes('draußen bleiben')"));
            String first = evaluate(app,"document.getElementById('saying').innerText");
            evaluate(app,"document.querySelector('.morning-close').click()");
            waitFor(app,"document.getElementById('greeting').hidden && document.querySelector('h1').innerText==='Hallo Gina'");
            assertEquals("Ernährungstagebuch",target.getApplicationInfo().loadLabel(target.getPackageManager()).toString());

            evaluate(app,"document.querySelector('[data-action=settings]').click()");
            waitFor(app,"document.querySelector('.owner-name strong').textContent==='Gina'");
            assertEquals("true",evaluate(app,"document.body.innerText.includes('Ernährungstagebuch · Version')"));
            evaluate(app,"document.querySelector('[data-action=replayGreeting]').click()");
            waitFor(app,"document.querySelector('.morning-close')");
            assertEquals(first,evaluate(app,"document.getElementById('saying').innerText"));
            evaluate(app,"document.querySelector('.morning-close').click()");
            waitFor(app,"document.getElementById('greeting').hidden && document.querySelector('h1').innerText==='Einstellungen'");
            evaluate(app,"window.goBack()");
            app.recreate();
            waitFor(app,"document.querySelector('[data-action=add]') && document.getElementById('greeting').hidden");
            evaluate(app,"document.querySelector('[data-action=settings]').click()");
            evaluate(app,"document.querySelector('[data-action=replayGreeting]').click()");
            waitFor(app,"document.querySelector('.morning-close')");
            assertEquals(first,evaluate(app,"document.getElementById('saying').innerText"));
            assertEquals("true",evaluate(app,"window.goBack()"));
            waitFor(app,"document.getElementById('greeting').hidden && document.querySelector('h1').innerText==='Einstellungen'");
            assertEquals(1,prefs.getInt("next",-1));
            prefs.edit().putString("date",java.time.LocalDate.now().minusDays(1).toString()).commit();
            app.recreate();
            waitFor(app,"document.querySelector('.morning-close')");
            assertEquals("true",evaluate(app,"document.getElementById('saying').innerText.includes('schmatzen')"));
            assertEquals("true",evaluate(app,"window.goBack()"));
            waitFor(app,"document.getElementById('greeting').hidden && document.body.innerText.includes('Frühstück')");
        }
    }

    @Test public void manualEntrySurvivesRecreation() throws Exception {
        target.getSharedPreferences("updates",Context.MODE_PRIVATE).edit().putBoolean("auto",false).commit();
        try (ActivityScenario<MainActivity> app = ActivityScenario.launch(MainActivity.class)) {
            openDiary(app);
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

    private File labelFile(String firstLine) throws Exception {
        File label = new File(target.getCacheDir(),"camera/test.jpg");
        label.getParentFile().mkdirs();
        Bitmap image = Bitmap.createBitmap(1520,420,Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(image);
        canvas.drawColor(Color.WHITE);
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        paint.setTextSize(68);
        paint.setColor(Color.BLACK);
        canvas.drawText(firstLine,75,145,paint);
        canvas.drawText("Nährwerte je 100 g",75,280,paint);
        try (FileOutputStream stream = new FileOutputStream(label)) {
            image.compress(Bitmap.CompressFormat.JPEG,95,stream);
        }
        image.recycle();
        return label;
    }

    private JSONObject readLabel(DiaryStore store, String firstLine) throws Exception {
        File label = labelFile(firstLine);
        try {
            Uri source = FileProvider.getUriForFile(target, target.getPackageName()+".files",label);
            return Scan.process(target.getContentResolver(),source,store);
        } finally { label.delete(); }
    }

    @Test public void realOfflineRecognitionFromContentUri() throws Exception {
        try (DiaryStore store = new DiaryStore(target)) {
            JSONObject scan = readLabel(store, "Zutaten: Milch, Zucker, Salz");
            String text = scan.getString("text").toLowerCase(Locale.GERMAN);
            assertTrue(text,text.contains("milch") && text.contains("zucker") && text.contains("salz"));
            String file = scan.getString("file");
            File copy = store.photo(file);
            assertTrue(copy.length()>0);
            JSONObject crop = Scan.crop(store, file, .02, .02, .98, .46);
            String selection = crop.getString("text").toLowerCase(Locale.GERMAN);
            assertTrue(selection,selection.contains("milch") && !selection.contains("100"));
            assertEquals(file,crop.getString("file"));
            assertTrue(crop.getBoolean("cropped"));
            copy.delete();
        }
    }

    @Test public void threeScansStaySeparateAcrossDraftAndSavedMeal() throws Exception {
        target.getSharedPreferences("updates",Context.MODE_PRIVATE).edit().putBoolean("auto",false).commit();
        String[] names={"Brötchen","Butter","Marmelade"};
        String[] labels={"Mehl, Wasser, Salz","Milch, Salz","Zucker, Erdbeeren"};
        String[] words={"wasser","milch","zucker"};
        String[] files=new String[3];
        try (ActivityScenario<MainActivity> app = ActivityScenario.launch(MainActivity.class);
             DiaryStore store = new DiaryStore(target)) {
            openDiary(app);
            evaluate(app,"document.querySelector('[data-action=add]').click()");
            for (int i=0; i<3; i++) {
                if (i>0) evaluate(app,"document.querySelector('[data-action=addProduct]').click()");
                JSONObject scan=readLabel(store, "Zutaten: "+labels[i]);
                files[i]=scan.getString("file");
                evaluate(app, "document.getElementById('food').value="+JSONObject.quote(names[i])+";"+
                    "document.getElementById('food').dispatchEvent(new Event('input',{bubbles:true}));"+
                    "window.receive('scan',"+JSONObject.quote(scan.toString())+")");
                waitFor(app,"document.getElementById('suggestion')");
                if (i==2) {
                    app.recreate();
                    waitFor(app,"document.getElementById('suggestion')");
                    assertEquals(JSONObject.quote(names[i]),evaluate(app,"document.getElementById('food').value"));
                }
                String suggestion=evaluate(app,"document.getElementById('suggestion').value.toLowerCase()");
                assertTrue(suggestion, suggestion.contains(words[i]) && !suggestion.contains("100"));
                evaluate(app,"document.querySelector('[data-action=acceptScan]').click()");
            }
            evaluate(app,"document.querySelector('[data-action=react][data-value=no]').click();"+
                "document.querySelector('[data-action=save]').click()");
            waitFor(app,"document.body.innerText.includes('Brötchen')");
            assertEquals("",store.draft());
            app.recreate();
            waitFor(app,"document.body && document.body.innerText.includes('Brötchen')");
            evaluate(app,"Array.from(document.querySelectorAll('[data-action=edit]'))"+
                ".find(b=>b.innerText.includes('Brötchen')).click()");
            waitFor(app,"document.querySelectorAll('[role=tab]').length===3");
            for (int i=0; i<3; i++) {
                evaluate(app,"document.querySelectorAll('[role=tab]')["+i+"].click()");
                assertEquals(JSONObject.quote(names[i]),evaluate(app,"document.getElementById('food').value"));
                assertTrue(evaluate(app,"document.getElementById('ingredients').value.toLowerCase()").contains(words[i]));
                assertTrue(evaluate(app,"document.querySelector('#pictures img').src").contains(files[i]));
                assertTrue(store.photo(files[i]).length()>0);
            }
            evaluate(app,"document.querySelector('[data-action=save]').click()");
            waitFor(app,"document.querySelector('[data-action=add]')");
        }
    }
}
