package np.merodiary.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.ColorStateList;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;

/** The home-screen boxes. This one: today's way, today's steps and one button that keeps this place without opening the diary.
 *  TripWidget adds the trip with expense and writing, MoodWidget keeps a mood with one touch. What is touched there waits in this app's own store until the diary takes it. */
public class DayWidget extends AppWidgetProvider {
    static final String MOOD = "np.merodiary.app.MOOD"; private static final Object LOCK = new Object();
    static Runnable touched;   // the open diary, told of a mood
    private static final int[] FACE = {R.id.m0, R.id.m1, R.id.m2, R.id.m3, R.id.m4, R.id.m5};
    private static final String[] MOODS = {"खुसी", "शान्त", "थकित", "उदास", "चिन्तित", "कृतज्ञ"};

    static SharedPreferences box(Context c) { return c.getSharedPreferences("home", Context.MODE_PRIVATE); }
    static void set(Context c, JSONObject q) { box(c).edit().putString("now", q.toString()).apply(); draw(c); }
    static String day() { SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd", Locale.US); f.setTimeZone(TimeZone.getTimeZone("Asia/Kathmandu")); return f.format(new Date()); }
    static JSONObject now(Context c) { try { return new JSONObject(box(c).getString("now", "{}")); } catch (JSONException e) { return new JSONObject(); } }
    private static int[] ids(Context c, AppWidgetManager m, Class<?> k) { return m.getAppWidgetIds(new ComponentName(c, k)); }

    static void draw(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c); if (m == null) return; JSONObject o = now(c); boolean np = o.optBoolean("np", true), today = day().equals(o.optString("day")); String said = said(c, np);
        int[] a = ids(c, m, DayWidget.class); if (a.length > 0) {
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.day_widget); v.setTextViewText(R.id.top, !said.isEmpty() ? said : o.optString("trip").isEmpty() ? o.optString("today", "आज") : o.optString("trip")); v.setTextViewText(R.id.km, today ? o.optString("km") : np ? "० कि.मि." : "0 km"); v.setTextViewText(R.id.rec, o.optString("rec", "रेकर्ड"));
            boolean s = Steps.wanted(c); v.setViewVisibility(R.id.steps, s ? View.VISIBLE : View.GONE); if (s) v.setTextViewText(R.id.steps, steps(c, np) + " " + o.optString("steps", "पाइला"));
            wear(v, o, R.id.top, R.id.km, R.id.steps, R.id.rec); v.setOnClickPendingIntent(R.id.rec, record(c)); v.setOnClickPendingIntent(R.id.box, open(c, 7, "")); m.updateAppWidget(a, v); }
        a = ids(c, m, TripWidget.class); if (a.length > 0) {
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.trip_widget); boolean trip = !o.optString("trip").isEmpty(); v.setTextViewText(R.id.top, trip ? o.optString("tripline", o.optString("trip")) : o.optString("today", "आज")); v.setTextViewText(R.id.km, trip ? o.optString("tripkm") : today ? o.optString("km") : np ? "० कि.मि." : "0 km");
            String next = trip ? o.optString("tripnext") : "", high = trip ? o.optString("tripheight") : ""; v.setTextViewText(R.id.next, next); v.setViewVisibility(R.id.next, next.isEmpty() ? View.GONE : View.VISIBLE); if (!high.isEmpty()) v.setTextViewText(R.id.km, o.optString("tripkm") + "  ·  " + high);
            v.setTextViewText(R.id.info, !said.isEmpty() ? said : trip || today ? o.optString("info") : ""); v.setTextViewText(R.id.rec, o.optString("rec", "रेकर्ड")); v.setTextViewText(R.id.exp, o.optString("exp", "खर्च")); v.setTextViewText(R.id.txt, o.optString("txt", "लेख्नुहोस्"));
            wear(v, o, R.id.top, R.id.km, R.id.info, R.id.rec, R.id.next, R.id.exp, R.id.txt); v.setOnClickPendingIntent(R.id.rec, record(c)); v.setOnClickPendingIntent(R.id.exp, open(c, 8, "exp")); v.setOnClickPendingIntent(R.id.txt, open(c, 9, "txt")); v.setOnClickPendingIntent(R.id.box, open(c, 10, "trip")); m.updateAppWidget(a, v); }
        a = ids(c, m, MoodWidget.class); if (a.length > 0) {
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.mood_widget); String mood = day().equals(box(c).getString("moodDay", "")) ? box(c).getString("mood", "") : today ? o.optString("mood") : ""; v.setTextViewText(R.id.top, mood.isEmpty() ? o.optString("ask", "आज मन कस्तो छ?") : o.optString("moodtop", "आजको मन"));
            JSONArray names = o.optJSONArray("moods"); for (int i = 0; i < FACE.length; i++) { boolean on = MOODS[i].equals(mood); v.setTextViewText(FACE[i], names == null ? MOODS[i] : names.optString(i, MOODS[i])); v.setInt(FACE[i], "setBackgroundResource", on ? R.drawable.widget_on : R.drawable.widget_soft); v.setTextColor(FACE[i], on ? 0xFFFFFFFF : 0xFF111111);
                v.setOnClickPendingIntent(FACE[i], PendingIntent.getBroadcast(c, 20 + i, new Intent(c, MoodWidget.class).setAction(MOOD).putExtra("mood", MOODS[i]), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE)); }
            v.setOnClickPendingIntent(R.id.box, open(c, 11, "mind")); m.updateAppWidget(a, v); }
        int[] k = colours(o); a = ids(c, m, BaroWidget.class); if (a.length > 0) {
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.baro_widget); Gauge.Air q = Gauge.air(c, o); boolean known = !Double.isNaN(q.p); Bitmap p = Gauge.picture(220); Gauge.baro(new Canvas(p), 220, q.sea(), q.seaOld(), k[1], k[2], k[3], np); v.setImageViewBitmap(R.id.pic, p);
            v.setTextViewText(R.id.top, known ? (np ? "हावाको चाप, " : "Air pressure, ") + clock(q.t, np) : np ? "हावाको चाप" : "Air pressure"); v.setTextViewText(R.id.km, known ? Gauge.hpa(q.p, np) : np ? "थिचेर नाप्नुहोस्" : "Touch to measure"); String t = !known ? "" : q.own ? Gauge.trend(q, np) : np ? "मौसम सेवाबाट" : "From the weather service"; v.setTextViewText(R.id.info, t); v.setViewVisibility(R.id.info, t.isEmpty() ? View.GONE : View.VISIBLE);
            tint(v, k); v.setTextColor(R.id.top, k[2]); v.setTextColor(R.id.info, k[2]); v.setTextColor(R.id.km, k[1]); v.setOnClickPendingIntent(R.id.box, live(c, 13, "baro")); m.updateAppWidget(a, v); }
        a = ids(c, m, CompassWidget.class); if (a.length > 0) {
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.compass_widget); Bitmap p = Gauge.picture(320); Gauge.compass(new Canvas(p), 320, Float.NaN, k[1], k[2], k[3], np); v.setImageViewBitmap(R.id.pic, p); v.setTextViewText(R.id.km, np ? "दिशा हेर्नुहोस्" : "Find direction"); tint(v, k); v.setTextColor(R.id.km, k[1]); v.setOnClickPendingIntent(R.id.box, live(c, 14, "compass")); m.updateAppWidget(a, v); }
    }
    /** back, ink, soft, main. Before Android 12 the round box stays white, so the words stay dark there. */
    static int[] colours(JSONObject o) {
        int[] k = {0xFFFFFFFF, 0xFF111111, 0xFF5C5C5C, 0xFFC40014}; JSONObject l = o.optJSONObject("look"); if (l == null || Build.VERSION.SDK_INT < 31) return k; String[] n = {"back", "ink", "soft", "main"}; int[] r = new int[4];
        try { for (int i = 0; i < 4; i++) r[i] = Color.parseColor(l.optString(n[i])); } catch (IllegalArgumentException | StringIndexOutOfBoundsException e) { return k; } if (l.optBoolean("dark")) r[3] = mix(r[3], 0xFFFFFFFF); return r;
    }
    private static void tint(RemoteViews v, int[] k) { if (Build.VERSION.SDK_INT >= 31) v.setColorStateList(R.id.box, "setBackgroundTintList", ColorStateList.valueOf(k[0])); }
    private static String clock(long t, boolean np) { SimpleDateFormat f = new SimpleDateFormat("HH:mm", Locale.US); f.setTimeZone(TimeZone.getTimeZone("Asia/Kathmandu")); return Track.digits(f.format(new Date(t)), np); }
    private static PendingIntent live(Context c, int n, String kind) { return PendingIntent.getActivity(c, n, new Intent(c, LiveDial.class).setData(Uri.parse("mero:live" + n)).putExtra("kind", kind).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE); }

    /** The look chosen in the diary: small words, number, green line, main button, then the plainer ones. Before Android 12 a round box cannot be recoloured, so it stays white. */
    private static void wear(RemoteViews v, JSONObject o, int soft, int ink, int good, int main, int... more) {
        JSONObject l = o.optJSONObject("look"); if (l == null || Build.VERSION.SDK_INT < 31) return;
        try { int i = Color.parseColor(l.optString("ink")), g = Color.parseColor(l.optString("good")), b = Color.parseColor(l.optString("back")); boolean dark = l.optBoolean("dark"); if (dark) g = mix(g, 0xFFFFFFFF); v.setColorStateList(R.id.box, "setBackgroundTintList", ColorStateList.valueOf(b)); v.setTextColor(soft, Color.parseColor(l.optString("soft"))); v.setTextColor(ink, i); v.setTextColor(good, g);
            v.setColorStateList(main, "setBackgroundTintList", ColorStateList.valueOf(Color.parseColor(l.optString("main")))); for (int m : more) { v.setTextColor(m, i); if (m != R.id.next) v.setColorStateList(m, "setBackgroundTintList", ColorStateList.valueOf(dark ? 0x24FFFFFF : 0x12000000)); }
        } catch (IllegalArgumentException ignored) { }
    }
    private static int mix(int a, int b) { return Color.rgb((Color.red(a) * 3 + Color.red(b) * 2) / 5, (Color.green(a) * 3 + Color.green(b) * 2) / 5, (Color.blue(a) * 3 + Color.blue(b) * 2) / 5); }
    private static String steps(Context c, boolean np) { return Track.digits(String.format(Locale.US, "%,d", Steps.today(c)), np); }

    /** A short word under the numbers after a touch: "finding the place", "kept 14:05", "not found". */
    static void say(Context c, String what) { box(c).edit().putString("say", what).putLong("sayAt", System.currentTimeMillis()).apply(); draw(c); }
    private static String said(Context c, boolean np) { String s = box(c).getString("say", ""); long t = System.currentTimeMillis() - box(c).getLong("sayAt", 0); if (s.isEmpty() || t > ("find".equals(s) ? 90_000L : 20 * 60_000L)) return "";
        SimpleDateFormat f = new SimpleDateFormat("HH:mm", Locale.US); f.setTimeZone(TimeZone.getTimeZone("Asia/Kathmandu")); String at = Track.digits(f.format(new Date(box(c).getLong("sayAt", 0))), np); return "find".equals(s) ? np ? "ठाउँ हेर्दै…" : "Finding the place…" : "kept".equals(s) ? np ? at + " मा ठाउँ राखियो ✓" : "Place kept at " + at + " ✓" : np ? "ठाउँ भेटिएन, फेरि थिच्नुहोस्" : "Place not found, try again"; }

    /** With location allowed the place is kept by the service alone; otherwise the diary opens and asks. */
    private static PendingIntent record(Context c) { return TrackService.allowed(c) ? PendingIntent.getForegroundService(c, 6, new Intent(c, TrackService.class).setAction(TrackService.ONCE), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE) : open(c, 12, "rec"); }
    private static PendingIntent open(Context c, int n, String go) { return PendingIntent.getActivity(c, n, new Intent(c, DiaryActivity.class).setData(Uri.parse("mero:" + n)).putExtra("rec", "rec".equals(go)).putExtra("go", go).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE); }

    static void mood(Context c, String m) {
        boolean known = false; for (String x : MOODS) if (x.equals(m)) known = true; if (!known) return; long t = System.currentTimeMillis();
        synchronized (LOCK) { try { JSONArray l = new JSONArray(box(c).getString("moods", "[]")); JSONObject last = l.optJSONObject(l.length() - 1), one = new JSONObject().put("t", t).put("mood", m).put("day", day()); if (last != null && t - last.optLong("t") < 60_000L) l.put(l.length() - 1, one); else l.put(one);   // a second thought within a minute replaces the first
            box(c).edit().putString("moods", l.toString()).putString("mood", m).putString("moodDay", day()).commit(); } catch (JSONException ignored) { } } draw(c); if (touched != null) touched.run();
    }
    /** Moods touched meanwhile, given once. */
    static JSONArray take(Context c) { synchronized (LOCK) { JSONArray a; try { a = new JSONArray(box(c).getString("moods", "[]")); } catch (JSONException e) { a = new JSONArray(); } box(c).edit().remove("moods").remove("mood").remove("moodDay").commit(); return a; } }

    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) { draw(c); }
}
