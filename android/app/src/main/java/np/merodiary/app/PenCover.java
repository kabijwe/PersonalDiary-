package np.merodiary.app;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.PathMeasure;
import android.os.SystemClock;
import android.provider.Settings;
import android.view.View;

import androidx.core.graphics.PathParser;

/** What lies over the diary while it is away and while it comes back: the feather of the home page's "write" button, writing a line. */
final class PenCover extends View {
    private static final String FEATHER = "M20.5 3.5C13 3.5 7.5 8 6 16l-2.5 4.5M6 16c5.5.8 9.5-1 11.5-5l-3.5-.4c3.3-1 5.6-3.5 6.5-7.1";
    private static final long ROUND = 2200;
    private final Paint pen = new Paint(Paint.ANTI_ALIAS_FLAG), ink = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Path feather = PathParser.createPathFromPathData(FEATHER), line = new Path(), part = new Path();
    private final PathMeasure way = new PathMeasure(); private final float[] at = new float[2]; private final long start = SystemClock.uptimeMillis(); private final boolean still;

    PenCover(Context c, int back, int main) {
        super(c); setBackgroundColor(back); setClickable(true); setContentDescription("Mero Diary");
        for (Paint p : new Paint[]{pen, ink}) { p.setStyle(Paint.Style.STROKE); p.setStrokeCap(Paint.Cap.ROUND); p.setStrokeJoin(Paint.Join.ROUND); p.setColor(main); }
        still = Settings.Global.getFloat(c.getContentResolver(), Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f;
    }
    static int colour(String s, int other) { try { return Color.parseColor(s) | 0xff000000; } catch (RuntimeException e) { return other; } }

    @Override protected void onSizeChanged(int w, int h, int ow, int oh) {      // one line of handwriting: loops that run on, and a tail
        float u = Math.min(w, h) / 360f, x = w / 2f - 62 * u, y = h / 2f + 26 * u; line.reset(); line.moveTo(x, y);
        for (int i = 0; i < 4; i++) { float a = x + i * 27 * u; line.cubicTo(a + 12 * u, y - 4 * u, a + 22 * u, y - 24 * u, a + 13 * u, y - 24 * u); line.cubicTo(a + 5 * u, y - 24 * u, a + 9 * u, y + 2 * u, a + 27 * u, y); }
        line.cubicTo(x + 116 * u, y - 3 * u, x + 122 * u, y - 5 * u, x + 130 * u, y - 7 * u); way.setPath(line, false); ink.setStrokeWidth(3.2f * u);
    }
    @Override protected void onDraw(Canvas g) {
        float u = Math.min(getWidth(), getHeight()) / 360f, k = still ? 1 : (SystemClock.uptimeMillis() - start) % ROUND / (float) ROUND, t = Math.min(1, k / .78f); t = t * t * (3 - 2 * t); float gone = k > .9f ? (1 - k) / .1f : 1; if (still) gone = 1;
        part.rewind(); way.getSegment(0, way.getLength() * t, part, true); ink.setAlpha(Math.round(255 * gone)); g.drawPath(part, ink); way.getPosTan(way.getLength() * t, at, null);
        // the tip of the feather is at 3.5, 20.5 of its picture
        g.save(); g.translate(at[0], at[1]); g.rotate(still ? 0 : (float) Math.sin(k * 30) * 3); float z = 3.1f * u; g.scale(z, z); g.translate(-3.5f, -20.5f); pen.setStrokeWidth(1.7f); pen.setAlpha(255); g.drawPath(feather, pen); g.restore(); if (!still) postInvalidateOnAnimation();
    }
}
