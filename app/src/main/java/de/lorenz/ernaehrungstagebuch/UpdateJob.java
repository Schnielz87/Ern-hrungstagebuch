package de.lorenz.ernaehrungstagebuch;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Handler;
import android.os.Looper;
import android.os.PersistableBundle;
import java.util.concurrent.Future;

/** Schedule the next retrieval 24 hours after the last successful one.
 * Two IDs allow a running job to queue its successor before jobFinished().
 * Nothing here opens an activity, notifies the system tray or downloads an APK. */
public final class UpdateJob extends JobService {
    static final int FIRST = 13001, SECOND = 13002;
    private final Handler main = new Handler(Looper.getMainLooper());
    private JobParameters current;
    private Future<?> task;

    public static final class Replaced extends BroadcastReceiver {
        @Override public void onReceive(Context context, Intent intent) {
            if (Intent.ACTION_MY_PACKAGE_REPLACED.equals(intent.getAction())) ensure(context);
        }
    }

    static boolean ensure(Context context) { return schedule(context, 0); }

    // Only called on the main thread. Reopening the app must not postpone a check.
    private static boolean schedule(Context context, int finishing) {
        try {
            SharedPreferences prefs=UpdateChecks.preferences(context);
            JobScheduler scheduler=context.getSystemService(JobScheduler.class);
            if (scheduler==null) return false;
            if (!prefs.getBoolean("auto",true)) {
                scheduler.cancel(FIRST);
                scheduler.cancel(SECOND);
                return true;
            }
            long last=prefs.getLong("last",0);
            long now=System.currentTimeMillis();
            long delay=UpdatePolicy.delay(last,now);
            long target=delay>0?last+UpdatePolicy.DAY:0L;
            int id=finishing==FIRST?SECOND:FIRST;
            for (int existing : new int[]{FIRST,SECOND}) {
                if (existing==finishing) continue;
                JobInfo pending=scheduler.getPendingJob(existing);
                if (pending==null) continue;
                long due=pending.getExtras().getLong("target",-1);
                if (due==target || (target==0 && due>=0 && due<=now)) return true;
                id=existing;
            }
            PersistableBundle extras=new PersistableBundle();
            extras.putLong("target",target);
            JobInfo next=new JobInfo.Builder(id,new ComponentName(context,UpdateJob.class))
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                .setPersisted(true)
                .setMinimumLatency(delay)
                .setBackoffCriteria(UpdatePolicy.RETRY,JobInfo.BACKOFF_POLICY_EXPONENTIAL)
                .setExtras(extras)
                .build();
            return scheduler.schedule(next)==JobScheduler.RESULT_SUCCESS;
        } catch (RuntimeException unavailable) {
            // Foreground checks remain active when the OS refuses background work.
            return false;
        }
    }

    @Override public boolean onStartJob(JobParameters params) {
        if (!UpdateChecks.preferences(this).getBoolean("auto",true)) return false;
        current=params;
        Context app=getApplicationContext();
        task=UpdateChecks.QUEUE.submit(() -> {
            boolean success;
            try {
                UpdateChecks.check(app,false,params.getNetwork());
                success=true;
            } catch (Exception offline) {
                success=false;
            }
            final boolean ok=success;
            main.post(() -> {
                if (current!=params) return;
                current=null;
                task=null;
                boolean enabled=UpdateChecks.preferences(app).getBoolean("auto",true);
                boolean retry=enabled && (!ok || !schedule(app,params.getJobId()));
                jobFinished(params,retry);
            });
        });
        return true;
    }

    @Override public boolean onStopJob(JobParameters params) {
        if (current==params) {
            current=null;
            if (task!=null) task.cancel(true);
            task=null;
        }
        return UpdateChecks.preferences(this).getBoolean("auto",true);
    }
}
