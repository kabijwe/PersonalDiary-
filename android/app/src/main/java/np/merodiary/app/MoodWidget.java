package np.merodiary.app;

import android.content.Context;
import android.content.Intent;

/** Six moods; one touch keeps it. Drawn in DayWidget. */
public class MoodWidget extends DayWidget {
    @Override public void onReceive(Context c, Intent i) { if (MOOD.equals(i.getAction())) { String m = i.getStringExtra("mood"); if (m != null) mood(c, m); } else super.onReceive(c, i); }
}
