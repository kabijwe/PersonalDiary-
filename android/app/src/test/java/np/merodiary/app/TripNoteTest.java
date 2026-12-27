package np.merodiary.app;

import static org.junit.Assert.*;
import org.json.JSONArray;
import org.junit.Test;

public class TripNoteTest {
    @Test public void asksOnlyByDayAndAfterAWhile() {
        long day = java.time.Instant.parse("2026-12-26T06:30:00Z").toEpochMilli(), night = java.time.Instant.parse("2026-12-26T20:00:00Z").toEpochMilli();
        assertEquals(12, TripNote.hour(day)); assertTrue(TripNote.due(day, 0)); assertFalse(TripNote.due(day, day - 3600_000)); assertTrue(TripNote.due(day, day - 3 * 3600_000)); assertFalse(TripNote.due(night, 0));
    }
    @Test public void asksSomethingElseThanBefore() throws Exception {
        JSONArray a = new JSONArray("[{\"q\":\"go\",\"h\":0},{\"q\":\"at\",\"h\":10},{\"q\":\"food\",\"h\":10},{\"q\":\"best\",\"h\":18}]");
        assertEquals("at", TripNote.next(a, 12, "").getString("q")); assertEquals("food", TripNote.next(a, 12, "at").getString("q")); assertEquals("go", TripNote.next(a, 8, "").getString("q")); assertNull(TripNote.next(null, 8, ""));
    }
}
