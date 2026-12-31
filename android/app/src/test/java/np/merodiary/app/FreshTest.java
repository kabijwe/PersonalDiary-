package np.merodiary.app;

import static org.junit.Assert.assertEquals;

import org.junit.Test;

public class FreshTest {
    private static final String T = "https://github.com/kabijwe/PersonalDiary-/releases/tag/";
    @Test public void onlyOurOwnReleasesCount() {
        assertEquals(340, Fresh.number(T + "v340")); assertEquals(0, Fresh.number(null)); assertEquals(0, Fresh.number(T + "v340/x")); assertEquals(0, Fresh.number(T + "beta"));
        assertEquals(0, Fresh.number("https://evil.example/kabijwe/PersonalDiary-/releases/tag/v999")); assertEquals(0, Fresh.number(T.replace("https", "http") + "v999"));
    }
}
