package np.merodiary.app;

import java.util.Calendar;
import java.util.TimeZone;

/** When the radio comes on next. Needs no phone to be checked. */
final class FmClock {
    private FmClock() { }
    /** The next moment after now at this minute of the day; days begin with Sunday, none ticked means only once, at the first chance. */
    static long next(long now, int minute, boolean[] days, TimeZone zone) {
        boolean any = false; for (boolean d : days) any |= d; Calendar c = Calendar.getInstance(zone);
        for (int i = 0; i <= 7; i++) { c.setTimeInMillis(now); c.add(Calendar.DAY_OF_MONTH, i); c.set(Calendar.HOUR_OF_DAY, minute / 60); c.set(Calendar.MINUTE, minute % 60); c.set(Calendar.SECOND, 0); c.set(Calendar.MILLISECOND, 0); if (c.getTimeInMillis() > now && (!any || days[c.get(Calendar.DAY_OF_WEEK) - 1])) return c.getTimeInMillis(); }
        return 0;
    }
}
