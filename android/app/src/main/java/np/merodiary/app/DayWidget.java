package np.merodiary.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONException;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;

/** The home-screen box: today's way, today's steps and one button that records this place. */
public class DayWidget extends AppWidgetProvider {
    private static SharedPreferences box(Context c) { return c.getSharedPreferences("home", Context.MODE_PRIVATE); }
    static void set(Context c, JSONObject q) { box(c).edit().putString("now", q.toString()).apply(); draw(c); }
    static void draw(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c); if (m == null) return; int[] ids = m.getAppWidgetIds(new ComponentName(c, DayWidget.class)); if (ids.length == 0) return;
        JSONObject o; try { o = new JSONObject(box(c).getString("now", "{}")); } catch (JSONException e) { o = new JSONObject(); } boolean np = o.optBoolean("np", true);
        SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd", Locale.US); f.setTimeZone(TimeZone.getTimeZone("Asia/Kathmandu")); boolean now = f.format(new Date()).equals(o.optString("day"));
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.day_widget); v.setTextViewText(R.id.top, o.optString("trip").isEmpty() ? o.optString("today", "आज") : o.optString("trip")); v.setTextViewText(R.id.km, now ? o.optString("km") : np ? "० कि.मि." : "0 km"); v.setTextViewText(R.id.rec, o.optString("rec", "रेकर्ड"));
        boolean s = Steps.wanted(c); v.setViewVisibility(R.id.steps, s ? View.VISIBLE : View.GONE); if (s) v.setTextViewText(R.id.steps, Track.digits(String.format(Locale.US, "%,d", Steps.today(c)), np) + " " + o.optString("steps", "पाइला"));
        v.setOnClickPendingIntent(R.id.rec, open(c, 6, true)); v.setOnClickPendingIntent(R.id.box, open(c, 7, false)); m.updateAppWidget(ids, v);
    }
    private static PendingIntent open(Context c, int n, boolean rec) { return PendingIntent.getActivity(c, n, new Intent(c, MainActivity.class).putExtra("rec", rec).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE); }
    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) { draw(c); }
}
