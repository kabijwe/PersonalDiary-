package np.merodiary.app;

import static org.junit.Assert.*;

import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;

public class TrackTest {
    @Test public void distance() { assertEquals(143_000, Track.metres(27.7172, 85.3240, 28.2096, 83.9856), 2500); assertEquals(0, Track.metres(28, 84, 28, 84), .01); }
    @Test public void pointsAreKeptInTime() { assertTrue(Track.keep(600_000, 0, 600_000, 20)); assertTrue(Track.keep(1_145_000, 600_000, 600_000, 20)); assertFalse(Track.keep(700_000, 600_000, 600_000, 20)); assertFalse(Track.keep(9_000_000, 0, 600_000, 400)); }
    @Test public void aReminderRingsOnceOnArrival() throws Exception {
        JSONArray l = new JSONArray().put(new JSONObject().put("id", "a").put("lat", 28.21).put("lon", 83.98).put("r", 1).put("away", false));
        assertEquals("written on the spot", 0, Track.reached(l, 28.21, 83.98).length()); assertEquals(0, Track.reached(l, 28.0, 83.98).length()); assertEquals(1, Track.reached(l, 28.211, 83.98).length()); assertEquals("only once", 0, Track.reached(l, 28.211, 83.98).length());
    }
    @Test public void stepsAddUp() {
        long[] r = Track.steps(-1, -1, 0, 100, 5000); assertEquals(0, r[2]); r = Track.steps(r[0], r[1], r[2], 100, 5600); assertEquals(600, r[2]); r = Track.steps(r[0], r[1], r[2], 100, 40); assertEquals("after a restart", 640, r[2]); r = Track.steps(r[0], r[1], r[2], 101, 900); assertEquals("a new day", 0, r[2]);
    }
    @Test public void digits() { assertEquals("१,२०९", Track.digits("1,209", true)); assertEquals("1,209", Track.digits("1,209", false)); }
    @org.junit.Test public void hours() { org.junit.Assert.assertTrue(Track.within(100, 0, 0)); org.junit.Assert.assertTrue(Track.within(360, 360, 1320)); org.junit.Assert.assertFalse(Track.within(1320, 360, 1320)); org.junit.Assert.assertTrue(Track.within(30, 1320, 360)); org.junit.Assert.assertFalse(Track.within(700, 1320, 360)); }
}
