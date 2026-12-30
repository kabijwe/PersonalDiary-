package np.merodiary.app;

import android.appwidget.AppWidgetManager;
import android.content.Context;

/** The weight of the air: a dial, the number and where it is going. Drawn in DayWidget; measured again whenever the phone renews the box. */
public class BaroWidget extends DayWidget {
    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        draw(c); PendingResult r = goAsync(); Phone.pressure(c.getApplicationContext(), v -> { try { if (v instanceof Double) draw(c); } finally { r.finish(); } });
    }
}
