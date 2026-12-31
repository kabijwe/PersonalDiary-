package np.merodiary.app;

import static org.junit.Assert.assertEquals;

import org.junit.Test;

import java.util.TimeZone;

public class FmClockTest {
    private static final TimeZone NP = TimeZone.getTimeZone("Asia/Kathmandu"); private static final long THU_2000 = 1798726500000L, DAY = 86_400_000L;      // Thursday 31 December 2026, 20:00 in Nepal
    private static boolean[] d(int... on) { boolean[] x = new boolean[7]; for (int i : on) x[i] = true; return x; }
    @Test public void once() { assertEquals(THU_2000 + 585 * 60_000L, FmClock.next(THU_2000, 345, d(), NP)); assertEquals(THU_2000 + 60 * 60_000L, FmClock.next(THU_2000, 21 * 60, d(), NP)); }
    @Test public void chosenDays() { assertEquals(THU_2000 + 585 * 60_000L + 2 * DAY, FmClock.next(THU_2000, 345, d(0), NP)); assertEquals(THU_2000 + 585 * 60_000L + 6 * DAY, FmClock.next(THU_2000, 345, d(4), NP)); }
    @Test public void thisVeryMinuteIsNextWeek() { assertEquals(THU_2000 + 7 * DAY, FmClock.next(THU_2000, 20 * 60, d(4), NP)); assertEquals(THU_2000 + DAY, FmClock.next(THU_2000, 20 * 60, d(), NP)); }
}
