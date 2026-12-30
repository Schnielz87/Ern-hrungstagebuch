package de.lorenz.ernaehrungstagebuch;

import java.util.concurrent.TimeUnit;

/** Elapsed wall time, independent of the greeting's calendar date and time zone. */
final class UpdatePolicy {
    static final long DAY = TimeUnit.HOURS.toMillis(24);
    static final long RETRY = TimeUnit.MINUTES.toMillis(15);

    private UpdatePolicy() {}

    static long delay(long last, long now) {
        if (last <= 0 || last > now) return 0;
        return Math.max(0, DAY - (now - last));
    }

    static boolean offer(String version, String shown, long shownAt, long now) {
        return !version.equals(shown) || delay(shownAt,now) == 0;
    }
}
