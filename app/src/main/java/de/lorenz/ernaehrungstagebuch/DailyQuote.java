package de.lorenz.ernaehrungstagebuch;

import android.content.SharedPreferences;
import java.time.LocalDate;

final class DailyQuote {
    private DailyQuote() {}

    // Advance on the first opening of a local calendar day. Missed days don't
    // skip any sayings. A changed clock cannot roll the sequence backwards.
    static synchronized int take(SharedPreferences prefs, LocalDate today, int count,
                                 boolean replay) {
        if (count < 1) return -1;
        if (today.toString().equals(prefs.getString("date", ""))) {
            // Earlier versions already stored the index immediately after today's
            // saying. Reuse it even after an upgrade, without advancing the sequence.
            if (!replay) return -1;
            return Math.floorMod(prefs.getInt("next", 1) - 1, count);
        }
        int next = Math.floorMod(prefs.getInt("next", 0), count);
        prefs.edit().putString("date", today.toString()).putInt("next", next + 1).apply();
        return next;
    }
}
