package de.lorenz.ernaehrungstagebuch;

import static org.junit.Assert.*;
import android.app.Instrumentation;
import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.ParcelFileDescriptor;
import android.view.accessibility.AccessibilityNodeInfo;
import androidx.test.core.app.ActivityScenario;
import androidx.test.platform.app.InstrumentationRegistry;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import java.util.Locale;

public class UpdateAndroidTest {
    private final Instrumentation device=InstrumentationRegistry.getInstrumentation();
    private final Context app=device.getTargetContext();
    private final SharedPreferences prefs=UpdateChecks.preferences(app);
    private final JobScheduler jobs=app.getSystemService(JobScheduler.class);

    @Before @After public void clearSchedule() {
        prefs.edit().clear().putBoolean("auto",false).commit();
        device.runOnMainSync(()->UpdateJob.ensure(app));
    }

    private Release example(String version) throws Exception {
        return Release.parse("{\"tag_name\":\"v"+version+"\",\"assets\":[{\"size\":200,"+
            "\"name\":\"Ernaehrungstagebuch.apk\",\"browser_download_url\":\"https://github.com/"+
            Release.REPO+"/releases/download/v"+version+"/Ernaehrungstagebuch.apk\"}]}");
    }

    @Test public void scheduledCheckIsPersistentAndQueuesSuccessor() throws Exception {
        long now=System.currentTimeMillis();
        prefs.edit().putBoolean("auto",true).putLong("last",now).commit();
        device.runOnMainSync(()->UpdateJob.ensure(app));
        JobInfo job=jobs.getPendingJob(UpdateJob.FIRST);
        assertNotNull(job);
        assertTrue(job.isPersisted());
        assertNotNull(job.getRequiredNetwork());
        assertEquals(now+86400000L,job.getExtras().getLong("target"));
        assertTrue(job.getMinLatencyMillis()>86300000L);
        // Start a real Android job early. It should skip the network and re-arm
        // the original due time without shifting it another day into the future.
        String cmd="cmd jobscheduler run -f "+app.getPackageName()+" "+UpdateJob.FIRST;
        try (ParcelFileDescriptor.AutoCloseInputStream input=new ParcelFileDescriptor.AutoCloseInputStream(
                 device.getUiAutomation().executeShellCommand(cmd))) {
            while (input.read()!=-1) { }
        }
        for (int i=0;i<100 && jobs.getPendingJob(UpdateJob.SECOND)==null;i++) Thread.sleep(150);
        JobInfo next=jobs.getPendingJob(UpdateJob.SECOND);
        assertNotNull(next);
        assertEquals(now+86400000L,next.getExtras().getLong("target"));
        assertEquals(now,prefs.getLong("last",0));
        clearSchedule();
        assertNull(jobs.getPendingJob(UpdateJob.FIRST));
        assertNull(jobs.getPendingJob(UpdateJob.SECOND));
    }

    private AccessibilityNodeInfo lookup(AccessibilityNodeInfo node,String needle) {
        if(node==null) return null;
        String label=node.getText()+" "+node.getContentDescription();
        if(label.toLowerCase(Locale.GERMAN).contains(needle)) return node;
        for(int i=0;i<node.getChildCount();i++) {
            AccessibilityNodeInfo found=lookup(node.getChild(i),needle);
            if(found!=null) return found;
        }
        return null;
    }

    private AccessibilityNodeInfo find(String text) throws Exception {
        for(int i=0;i<140;i++) {
            AccessibilityNodeInfo root=device.getUiAutomation().getRootInActiveWindow();
            AccessibilityNodeInfo node=lookup(root,text.toLowerCase(Locale.GERMAN));
            if(node!=null) return node;
            Thread.sleep(150);
        }
        fail("Missing UI: "+text);
        return null;
    }

    @Test public void noticeAfterGreetingAndWhileOpen() throws Exception {
        app.getSharedPreferences("greeting",Context.MODE_PRIVATE).edit().clear().commit();
        prefs.edit().putBoolean("auto",true).commit();
        UpdateChecks.record(prefs,example("2.0.0"),10300,System.currentTimeMillis());
        try (ActivityScenario<MainActivity> activity=ActivityScenario.launch(MainActivity.class)) {
            AccessibilityNodeInfo close=find("Schließen und zum Tagebuch");
            assertFalse(prefs.contains("shown"));
            assertTrue(close.performAction(AccessibilityNodeInfo.ACTION_CLICK));
            find("Update auf 2.0.0");
            assertTrue(find("Später").performAction(AccessibilityNodeInfo.ACTION_CLICK));
            find("Frühstück");
            assertEquals("2.0.0",prefs.getString("shown",""));
            activity.recreate();
            find("Frühstück");
            UpdateChecks.record(prefs,example("2.0.1"),10300,System.currentTimeMillis());
            find("Update auf 2.0.1");
            assertTrue(find("Später").performAction(AccessibilityNodeInfo.ACTION_CLICK));
            find("Frühstück");
            assertNull(UpdateChecks.pending(prefs,20001));
        }
    }
}
