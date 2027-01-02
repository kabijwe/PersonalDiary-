package np.merodiary.app;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.PathMeasure;
import android.graphics.PorterDuff;
import android.graphics.PorterDuffXfermode;
import android.os.SystemClock;
import android.provider.Settings;
import android.view.View;

import androidx.core.graphics.PathParser;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** What lies over the diary while it is away and while it comes back: the word of the app's icon, written by the feather of the home page's "write" button. The page draws the same one while it loads (index.html).
 *  With a name, its first letter as in the logo takes the place of the word: outline, strokes and width of the brush come from the page (name-pen.js). */
final class PenCover extends View {
    private static final String FEATHER = "M20.5 3.5C13 3.5 7.5 8 6 16l-2.5 4.5M6 16c5.5.8 9.5-1 11.5-5l-3.5-.4c3.3-1 5.6-3.5 6.5-7.1";
    private static final String WORD = "M47.9 58.9V61.4H37Q37 62.8 36.2 63.7Q35.5 64.6 33.9 64.6Q32.3 64.6 31.6 63.9Q30.9 63.2 30.9 62.2Q30.9 61.7 31.1 61.2Q31.2 60.8 31.3 60.5H32.8Q34.2 60.5 34.2 59.1V48.6H37.1V58.9ZM48 48.9H29.1Q28.5 48.9 28.2 48.6Q27.9 48.3 27.9 47.6Q27.9 47.4 28 47.1Q28 46.8 28.1 46.5H47Q48.2 46.5 48.2 47.7Q48.2 48 48.1 48.3Q48.1 48.5 48 48.9ZM46.4 48.2H49.2V71.5Q49 71.5 48.7 71.6Q48.4 71.6 48.1 71.6Q47.2 71.6 46.8 71.3Q46.4 71 46.4 70.3ZM53.7 48.9H42.6Q42.1 48.9 41.8 48.6Q41.5 48.3 41.5 47.6Q41.5 47.4 41.5 47.1Q41.6 46.8 41.7 46.5H52.7Q53.8 46.5 53.8 47.7Q53.8 48 53.8 48.3Q53.8 48.5 53.7 48.9ZM49.1 46.8H46.4Q45.6 44.7 44 43Q42.4 41.3 40.6 40.1Q38.7 39 37.1 38.6Q37 38.5 37 38.4Q37 38.2 37 38Q37 37.2 37.4 36.8Q37.9 36.3 38.6 36.3Q39.8 36.3 41.3 37.1Q42.7 38 44.3 39.4Q45.8 40.8 47.1 42.7Q48.4 44.7 49.1 46.8ZM56.8 61.4Q55.8 61.4 55.2 61Q54.6 60.6 54.6 59.9Q54.6 59.4 54.8 59.1Q55 58.7 55.1 58.5Q55.6 58.6 56.2 58.7Q56.9 58.8 57.6 58.8Q60.9 58.8 62.2 57.3Q63.5 55.8 63.5 53.7Q63.5 52.1 62.9 50.7Q62.3 49.3 61.3 48.3L64 48Q65 49 65.8 50.4Q66.5 51.8 66.5 53.8Q66.5 56.3 65.4 57.9Q64.4 59.5 62.8 60.3Q61.2 61.2 59.4 61.3Q60.6 63.9 62.3 66.1Q64.1 68.3 66.9 69.9Q66.9 70.7 66.5 71.2Q66.1 71.7 65.3 71.7Q64.1 71.7 62.6 70.5Q61.1 69.3 59.6 67.1Q58 64.8 56.8 61.4ZM69.8 48.9H52.7Q52.1 48.9 51.9 48.6Q51.6 48.3 51.6 47.6Q51.6 47.4 51.6 47.1Q51.7 46.8 51.7 46.5H68.9Q70 46.5 70 47.7Q70 48 69.9 48.3Q69.9 48.5 69.8 48.9ZM75.4 46.8H72.7Q71.9 44.7 70.3 43Q68.7 41.3 66.8 40.1Q65 39 63.3 38.6Q63.3 38.5 63.3 38.4Q63.3 38.2 63.3 38Q63.3 37.2 63.7 36.8Q64.1 36.3 64.9 36.3Q66 36.3 67.5 37.1Q69 38 70.6 39.4Q72.1 40.8 73.4 42.7Q74.7 44.7 75.4 46.8ZM72.6 48.2H75.5V71.5Q75.2 71.5 74.9 71.6Q74.6 71.6 74.3 71.6Q73.4 71.6 73 71.3Q72.6 71 72.6 70.3ZM79.9 48.9H68.9Q68.3 48.9 68 48.6Q67.7 48.3 67.7 47.6Q67.7 47.4 67.8 47.1Q67.8 46.8 67.9 46.5H78.9Q80.1 46.5 80.1 47.7Q80.1 48 80 48.3Q80 48.5 79.9 48.9Z";
    private static final float[][] STROKES = {{35.6f, 51.8f, 35.6f, 54f, 35.6f, 56f, 35.6f, 59.5f, 35.6f, 62.5f, 34.6f, 63f, 33.6f, 63f, 31.6f, 63f, 31.6f, 60f, 34.5f, 60f, 39f, 60.1f, 43f, 60.1f, 47f, 60.1f}, {47.8f, 51.8f, 47.8f, 56f, 47.8f, 64f, 47.8f, 71f}, {63.6f, 50.6f, 65.6f, 52f, 66f, 57f, 61.5f, 59.3f, 59.5f, 60.3f, 57f, 60.2f, 55.6f, 59.9f, 58f, 60.1f, 59.5f, 67f, 65.6f, 70.3f}, {74f, 51.8f, 74f, 56f, 74f, 64f, 74f, 71f}, {38.2f, 37.8f, 42.5f, 38.6f, 46.5f, 42.5f, 48f, 47.3f}, {64.5f, 37.8f, 68.8f, 38.6f, 72.8f, 42.5f, 74.3f, 47.3f}, {28.3f, 47.7f, 45f, 47.7f, 62f, 47.7f, 79.8f, 47.7f}};
    private static final long WRITE = 1650, LINE = 1500;
    private final Paint pen = new Paint(Paint.ANTI_ALIAS_FLAG), ink = new Paint(Paint.ANTI_ALIAS_FLAG), under = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint keep = new Paint(Paint.ANTI_ALIAS_FLAG); private final Path feather = PathParser.createPathFromPathData(FEATHER), part = new Path(), line = new Path();
    private Path word; private PathMeasure[] ways; private float[][] ends; private float brush = 6.4f, low = 81; private long write = WRITE; private final float[] at = new float[2], from = new float[2], to = new float[2]; private float all; private long start = SystemClock.uptimeMillis(); private final boolean still;

    PenCover(Context c, int back, int main, JSONObject letter) {
        super(c); setBackgroundColor(back); setClickable(true); setContentDescription("Mero Diary");
        for (Paint p : new Paint[]{pen, ink, under}) { p.setStyle(Paint.Style.STROKE); p.setStrokeCap(Paint.Cap.ROUND); p.setStrokeJoin(Paint.Join.ROUND); p.setColor(main); } under.setColor(back); under.setStyle(Paint.Style.FILL_AND_STROKE); under.setStrokeWidth(3.2f); pen.setStrokeWidth(1.8f);
        Path[] drawn = letter == null ? null : own(letter);
        if (drawn == null) { word = bold(PathParser.createPathFromPathData(WORD), .9f); brush = 7.4f; drawn = new Path[STROKES.length]; for (int i = 0; i < STROKES.length; i++) { float[] s = STROKES[i]; Path p = drawn[i] = new Path(); p.moveTo(s[0], s[1]); for (int k = 2; k < s.length; k += 6) p.cubicTo(s[k], s[k + 1], s[k + 2], s[k + 3], s[k + 4], s[k + 5]); } }
        ways = new PathMeasure[drawn.length]; ends = new float[drawn.length][4]; float[] q = new float[2];
        for (int i = 0; i < drawn.length; i++) { ways[i] = new PathMeasure(drawn[i], false); ways[i].getPosTan(0, q, null); ends[i][0] = q[0]; ends[i][1] = q[1]; ways[i].getPosTan(ways[i].getLength(), q, null); ends[i][2] = q[0]; ends[i][3] = q[1]; all += ways[i].getLength() + gap(i); }
        keep.setXfermode(new PorterDuffXfermode(PorterDuff.Mode.DST_IN)); line.moveTo(30, low); line.quadTo(54, low - 2, 78, low);
        still = Settings.Global.getFloat(c.getContentResolver(), Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f;
    }
    /** Every name fills the same room, so joined letters have thinner strokes: what is missing is added, and the cover is always equally bold. */
    private static Path bold(Path thin, float more) { if (more <= 0) return thin; Paint p = new Paint(Paint.ANTI_ALIAS_FLAG); p.setStyle(Paint.Style.FILL_AND_STROKE); p.setStrokeWidth(more); p.setStrokeJoin(Paint.Join.ROUND); Path w = new Path(); return p.getFillPath(thin, w) && !w.isEmpty() ? w : thin; }
    /** The letter told by the page, or null when it cannot be read: then the word stands. */
    private Path[] own(JSONObject o) {
        try {
            Path w = PathParser.createPathFromPathData(o.getString("w")); JSONArray l = o.getJSONArray("s"); if (w == null || w.isEmpty() || l.length() == 0 || l.length() > 40) return null; Path[] d = new Path[l.length()]; float deep = 81;
            for (int i = 0; i < d.length; i++) { JSONArray s = l.getJSONArray(i); Path p = d[i] = new Path(); for (int k = 0; k + 1 < s.length(); k += 2) { float x = (float) s.getDouble(k), y = (float) s.getDouble(k + 1); if (k == 0) p.moveTo(x, y); else p.lineTo(x, y); deep = Math.max(deep, y + 7); } }
            float more = (float) Math.max(0, Math.min(2, o.optDouble("e", 0))); word = bold(w, more); brush = (float) o.optDouble("b", 6.4) + more; low = deep; write = 1450; return d;
        } catch (JSONException | RuntimeException e) { return null; }
    }
    /** The way of the pen through the air to where a stroke begins. */
    private float gap(int i) { return i == 0 ? 0 : (float) Math.hypot(ends[i][0] - ends[i - 1][2], ends[i][1] - ends[i - 1][3]) * .45f; }
    /** The diary is back: the word is written from its beginning. */
    void begin() { start = SystemClock.uptimeMillis(); invalidate(); }
    /** How long until the word stands. */
    long left() { return still ? 0 : Math.max(0, write + 120 - (SystemClock.uptimeMillis() - start)); }
    static int colour(String s, int other) { try { return Color.parseColor(s) | 0xff000000; } catch (RuntimeException e) { return other; } }

    @Override protected void onDraw(Canvas g) {
        float z = Math.min(getWidth(), getHeight()) / 120f; long ms = SystemClock.uptimeMillis() - start; float t = still ? 1 : Math.min(1, ms / (float) write); t = t < .5f ? 2 * t * t : 1 - (2 - 2 * t) * (2 - 2 * t) / 2; float d = all * t; boolean tip = false;
        g.save(); g.translate(getWidth() / 2f, getHeight() / 2f); g.scale(z, z); g.translate(-54, -54); ink.setAlpha(255);
        if (t >= 1) { ink.setStyle(Paint.Style.FILL); g.drawPath(word, ink); ink.setStyle(Paint.Style.STROKE); }
        else {
            int layer = g.saveLayer(20, 20, 90, 90, null); ink.setStrokeWidth(brush);
            for (int i = 0; i < ways.length && d >= 0; i++) {
                float air = gap(i), len = ways[i].getLength();
                if (d < air) { ways[i - 1].getPosTan(ways[i - 1].getLength(), from, null); ways[i].getPosTan(0, to, null); float f = d / air; f = f * f * (3 - 2 * f); at[0] = from[0] + (to[0] - from[0]) * f; at[1] = from[1] + (to[1] - from[1]) * f - (float) Math.sin(f * Math.PI) * 3; tip = true; break; }
                d -= air; float e = Math.min(len, d); part.rewind(); part.moveTo(ends[i][0], ends[i][1]); ways[i].getSegment(0, e, part, true); g.drawPath(part, ink); ways[i].getPosTan(e, at, null); tip = true; d -= len;
            }
            g.drawPath(word, keep); g.restoreToCount(layer);      // what lies outside the letters goes; their edges stay smooth
        }
        if (t >= 1 && !still) {      // written: a line is drawn under it until the diary is there
            long s = ms - write - 250; at[0] = ends[ends.length - 1][2]; at[1] = ends[ends.length - 1][3]; tip = true;
            if (s > 0) { float c = s % LINE / (float) LINE, v = Math.min(1, c / .7f); v = v * v * (3 - 2 * v); PathMeasure m = new PathMeasure(line, false); part.rewind(); m.getSegment(0, m.getLength() * v, part, true); ink.setStrokeWidth(2); ink.setAlpha(c > .75f ? Math.round((1 - c) * 4 * 255) : 255); g.drawPath(part, ink); m.getPosTan(m.getLength() * v, at, null); }
        }
        if (tip) { g.save(); g.translate(at[0], at[1]); g.rotate((float) Math.sin(ms / 130.0) * 3); g.scale(1.05f, 1.05f); g.translate(-3.5f, -20.5f); g.drawPath(feather, under); g.drawPath(feather, pen); g.restore(); }
        g.restore(); if (!still) postInvalidateOnAnimation();
    }
}
