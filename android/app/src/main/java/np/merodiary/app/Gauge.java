package np.merodiary.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.Typeface;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.Locale;

/** The two dials drawn by the phone itself, for the home-screen boxes and for the small window that opens from them. */
final class Gauge {
    private static final String[] NP = {"उ", "पू", "द", "प"}, EN = {"N", "E", "S", "W"};
    private static final String[] DIR_NP = {"उत्तर", "उत्तर-पूर्व", "पूर्व", "दक्षिण-पूर्व", "दक्षिण", "दक्षिण-पश्चिम", "पश्चिम", "उत्तर-पश्चिम"}, DIR_EN = {"North", "North-east", "East", "South-east", "South", "South-west", "West", "North-west"};
    static String dir(float h, boolean np) { int i = Math.round((((h % 360) + 360) % 360) / 45f) % 8; return (np ? DIR_NP : DIR_EN)[i]; }

    private static Paint line(int c, float w) { Paint p = new Paint(Paint.ANTI_ALIAS_FLAG); p.setColor(c); p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(w); p.setStrokeCap(Paint.Cap.ROUND); return p; }
    private static Paint fill(int c) { Paint p = new Paint(Paint.ANTI_ALIAS_FLAG); p.setColor(c); return p; }
    private static Paint word(int c, float z, boolean bold) { Paint p = fill(c); p.setTextSize(z); p.setTextAlign(Paint.Align.CENTER); if (bold) p.setTypeface(Typeface.DEFAULT_BOLD); return p; }
    private static void middle(Canvas g, String s, float x, float y, Paint p) { g.drawText(s, x, y - (p.ascent() + p.descent()) / 2, p); }

    /** The card turns, the mark at the top stays: what is under it is where the phone points. h = degrees from north, or NaN when not known. */
    static void compass(Canvas g, float w, float h, int ink, int soft, int main, boolean np) {
        float m = w / 2, r = m * .94f; boolean known = !Float.isNaN(h); g.drawCircle(m, m, r, line(soft, w * .008f)); g.save(); g.rotate(known ? -h : 0, m, m);
        for (int a = 0; a < 360; a += 10) { boolean big = a % 30 == 0; g.save(); g.rotate(a, m, m); g.drawLine(m, m - r * .95f, m, m - r * (big ? .84f : .89f), line(big ? ink : soft, w * (big ? .012f : .007f))); g.restore(); }
        String[] c = np ? NP : EN; for (int i = 0; i < 4; i++) { g.save(); g.rotate(i * 90, m, m); g.save(); g.rotate(known ? h - i * 90 : -i * 90, m, m - r * .66f); middle(g, c[i], m, m - r * .66f, word(i == 0 ? main : ink, w * .13f, true)); g.restore(); g.restore(); }
        Path n = new Path(); n.moveTo(m, m - r * .47f); n.lineTo(m + r * .1f, m); n.lineTo(m - r * .1f, m); n.close(); g.drawPath(n, fill(main)); Path s = new Path(); s.moveTo(m, m + r * .47f); s.lineTo(m + r * .1f, m); s.lineTo(m - r * .1f, m); s.close(); g.drawPath(s, fill(soft)); g.restore();
        g.drawCircle(m, m, w * .025f, fill(ink)); Path t = new Path(); t.moveTo(m, w * .075f); t.lineTo(m + w * .035f, 0); t.lineTo(m - w * .035f, 0); t.close(); g.drawPath(t, fill(main));
    }

    /** The pressure here, on a dial where what is usual at this height (mid) stands a little to the right; before = three hours ago, paler. NaN leaves a hand out. */
    static void baro(Canvas g, float w, float now, float before, float mid, int ink, int soft, int main, boolean np) {
        float m = w / 2, r = m * .68f; RectF o = new RectF(m - r, m - r, m + r, m + r); g.drawArc(o, 135, 270, false, line(soft, w * .02f));
        for (int i = -24; i <= 15; i++) { boolean big = i % 10 == 0; if (!big && i % 5 != 0 && i % 2 != 0) continue; g.save(); g.rotate(slant(i), m, m); g.drawLine(m, m - r * .93f, m, m - r * (big ? .7f : .8f), line(big ? ink : soft, w * (big ? .016f : .009f))); g.restore(); }
        for (int i = -20; i <= 10; i += 10) { double a = Math.toRadians(slant(i)); middle(g, Track.digits(String.valueOf(Math.round(mid) + i), np), (float) (m + Math.sin(a) * r * 1.22), (float) (m - Math.cos(a) * r * 1.22), word(ink, w * .108f, true)); }
        if (!Float.isNaN(before)) hand(g, m, r, turn(before, mid), soft, w * .014f); if (!Float.isNaN(now)) hand(g, m, r, turn(now, mid), main, w * .026f); g.drawCircle(m, m, w * .045f, fill(ink));
    }
    // what is usual stands at a slant, as in the diary's own dial (baro.js): 30° to the right, 6.75° for each hPa
    private static float slant(float d) { return 30 + d * 6.75f; }
    private static float turn(float v, float mid) { return Math.max(-135, Math.min(135, slant(v - mid))); }
    /** The middle of the dial: as the diary told it, unless the phone has gone up or down since. */
    static float mid(Air a, double p) { if (Double.isNaN(p)) return Double.isNaN(a.mid) ? 1013 : (float) a.mid; return !Double.isNaN(a.mid) && Math.abs(a.mid - p) < 18 ? (float) a.mid : Math.round(p / 5) * 5f; }
    private static void hand(Canvas g, float m, float r, float a, int c, float w) { g.save(); g.rotate(a, m, m); g.drawLine(m, m + r * .16f, m, m - r * .72f, line(c, w)); g.restore(); }

    static Bitmap picture(int px) { return Bitmap.createBitmap(px, px, Bitmap.Config.ARGB_8888); }

    /* ── readings of the barometer: a few hours of them, kept beside the boxes ── */
    static synchronized void keep(Context c, double p) {
        SharedPreferences s = DayWidget.box(c); long t = System.currentTimeMillis(); JSONArray l = list(s), n = new JSONArray(); JSONObject last = l.optJSONObject(l.length() - 1); boolean near = last != null && t - last.optLong("t") < 10 * 60_000L;   // the last one is renewed until ten minutes have gone
        try { int end = l.length() - (near && l.length() > 1 ? 1 : 0); for (int i = Math.max(0, end - 40); i < end; i++) { JSONObject x = l.optJSONObject(i); if (x != null && t - x.optLong("t") < 26 * 3600_000L) n.put(x); } n.put(new JSONObject().put("t", t).put("p", Math.round(p * 100) / 100.0)); } catch (JSONException e) { return; }
        s.edit().putString("press", n.toString()).apply();
    }
    private static JSONArray list(SharedPreferences s) { try { return new JSONArray(s.getString("press", "[]")); } catch (JSONException e) { return new JSONArray(); } }
    /** What is known now: p and t of the newest reading, own (this phone) or not, old (three hours earlier, or NaN), mid (what is usual here). */
    static final class Air { double p = Double.NaN, old = Double.NaN, mid = Double.NaN; long t; boolean own; }
    static Air air(Context c, JSONObject now) {
        Air a = new Air(); JSONArray l = list(DayWidget.box(c)); JSONObject x = l.optJSONObject(l.length() - 1), d = now.optJSONObject("baro"); if (d != null && d.has("m")) a.mid = d.optDouble("m");
        if (x != null) { a.p = x.optDouble("p"); a.t = x.optLong("t"); a.own = true; }
        if (d != null && d.optLong("t") > a.t + 3600_000L && d.optDouble("p", 0) > 200) { a.p = d.optDouble("p"); a.t = d.optLong("t"); a.own = "own".equals(d.optString("src")); }
        if (a.own) for (int i = 0; i < l.length(); i++) { JSONObject y = l.optJSONObject(i); if (y != null && Math.abs(a.t - y.optLong("t") - 3 * 3600_000L) < 50 * 60_000L) a.old = y.optDouble("p"); }
        if (!a.own && d != null && d.has("o")) a.old = d.optDouble("o");      // no sensor here: three hours earlier by the weather service
        return a;
    }
    static String hpa(double p, boolean np) { return Track.digits(String.format(Locale.US, "%.1f", p), np) + " hPa"; }
    static String trend(Air a, boolean np) {
        if (Double.isNaN(a.old)) return ""; double d = a.p - a.old; String n = Track.digits(String.format(Locale.US, "%.1f", Math.abs(d)), np); return Math.abs(d) < .8 ? np ? "३ घण्टादेखि उस्तै" : "Steady for 3 hours" : d < 0 ? np ? "३ घण्टामा " + n + " घट्यो" : "Down " + n + " in 3 hours" : np ? "३ घण्टामा " + n + " बढ्यो" : "Up " + n + " in 3 hours";
    }
    private Gauge() { }
}
