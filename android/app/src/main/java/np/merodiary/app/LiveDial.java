package np.merodiary.app;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.net.Uri;
import android.os.Bundle;
import android.view.Gravity;
import android.view.Surface;
import android.view.View;
import android.view.Window;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

import org.json.JSONObject;

import java.util.Locale;

/** A small window over the home screen with the living compass or barometer. It opens at once, for the diary itself is not loaded, and shows nothing of the diary. */
public class LiveDial extends Activity implements SensorEventListener {
    private boolean baro, np, none; private float head = Float.NaN; private double p = Double.NaN, first = Double.NaN; private SensorManager m; private Sensor s; private View dial; private TextView big, small; private int ink, soft, main; private Gauge.Air air;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b); requestWindowFeature(Window.FEATURE_NO_TITLE); baro = "baro".equals(getIntent().getStringExtra("kind")); JSONObject o = DayWidget.now(this); int[] k = DayWidget.colours(o); np = o.optBoolean("np", true); ink = k[1]; soft = k[2]; main = k[3]; air = Gauge.air(this, o); float d = getResources().getDisplayMetrics().density;
        m = getSystemService(SensorManager.class); if (m != null) { s = m.getDefaultSensor(baro ? Sensor.TYPE_PRESSURE : Sensor.TYPE_ROTATION_VECTOR); if (s == null && !baro) s = m.getDefaultSensor(Sensor.TYPE_GEOMAGNETIC_ROTATION_VECTOR); } none = s == null; if (!baro) head = DayWidget.box(this).getFloat("head", Float.NaN);
        LinearLayout l = new LinearLayout(this); l.setOrientation(LinearLayout.VERTICAL); l.setGravity(Gravity.CENTER_HORIZONTAL); int pad = (int) (20 * d); l.setPadding(pad, pad, pad, (int) (12 * d)); GradientDrawable back = new GradientDrawable(); back.setColor(k[0]); back.setCornerRadius(24 * d); getWindow().setBackgroundDrawable(back);
        dial = new View(this) { @Override protected void onDraw(Canvas g) { float w = Math.min(getWidth(), getHeight()); g.translate((getWidth() - w) / 2, 0); if (baro) Gauge.baro(g, w, sea(), air.seaOld(), ink, soft, main, np); else Gauge.compass(g, w, head, ink, soft, main, np); } }; dial.setContentDescription(baro ? np ? "ब्यारोमिटर" : "Barometer" : np ? "कम्पास" : "Compass");
        int side = (int) (Math.min(280 * d, Math.min(getResources().getDisplayMetrics().widthPixels * .72f, getResources().getDisplayMetrics().heightPixels * .5f))); l.addView(dial, new LinearLayout.LayoutParams(side, side));
        big = text(30, ink, true); small = text(15, soft, false); l.addView(big); l.addView(small);
        LinearLayout row = new LinearLayout(this); row.setPadding(0, (int) (12 * d), 0, 0); row.addView(button(np ? "डायरीमा खोल्नुहोस्" : "Open in the diary", v -> { startActivity(new Intent(this, DiaryActivity.class).setData(Uri.parse("mero:" + (baro ? 13 : 14))).putExtra("go", baro ? "baro" : "compass").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP)); finish(); })); row.addView(button(np ? "बन्द" : "Close", v -> finish())); l.addView(row); setContentView(l); setFinishOnTouchOutside(true); say();
    }
    private TextView text(int z, int c, boolean bold) { TextView t = new TextView(this); t.setTextSize(z); t.setTextColor(c); t.setGravity(Gravity.CENTER); if (bold) t.setTypeface(null, android.graphics.Typeface.BOLD); return t; }
    private Button button(String s, View.OnClickListener f) { Button b = new Button(this, null, android.R.attr.borderlessButtonStyle); b.setText(s); b.setTextColor(ink); b.setAllCaps(false); b.setTextSize(16); b.setOnClickListener(f); return b; }
    private float sea() { if (Double.isNaN(p)) return air.sea(); return Double.isNaN(air.high) ? Float.NaN : (float) (p / Math.pow(1 - air.high / 44330, 5.255)); }

    @Override protected void onResume() { super.onResume(); if (!none) m.registerListener(this, s, SensorManager.SENSOR_DELAY_UI); }
    @Override protected void onPause() { if (!none) m.unregisterListener(this); if (baro && !Double.isNaN(p)) Gauge.keep(this, p); if (!baro && !Float.isNaN(head)) DayWidget.box(this).edit().putFloat("head", head).apply(); DayWidget.draw(this); super.onPause(); }
    @Override public void onAccuracyChanged(Sensor x, int a) { }
    @Override public void onSensorChanged(SensorEvent e) {
        if (baro) { if (e.values.length == 0 || e.values[0] <= 0) return; p = Double.isNaN(p) ? e.values[0] : p * .8 + e.values[0] * .2; if (Double.isNaN(first)) first = p; }
        else {
            float[] r = new float[9]; try { SensorManager.getRotationMatrixFromVector(r, e.values); } catch (IllegalArgumentException x) { float[] v = new float[4]; System.arraycopy(e.values, 0, v, 0, 4); SensorManager.getRotationMatrixFromVector(r, v); }
            float x, y; if (Math.abs(r[8]) > .7f) { @SuppressWarnings("deprecation") int q = getWindowManager().getDefaultDisplay().getRotation(); int col = q == Surface.ROTATION_90 || q == Surface.ROTATION_270 ? 0 : 1, sign = q == Surface.ROTATION_180 || q == Surface.ROTATION_270 ? -1 : 1; x = r[col] * sign; y = r[col + 3] * sign; } else { x = -r[2]; y = -r[5]; }   // flat: where the top points; held up: where the back looks
            float h = (float) ((Math.toDegrees(Math.atan2(x, y)) + 360) % 360); head = Float.isNaN(head) ? h : (head + (((h - head + 540) % 360) - 180) * .25f + 360) % 360;
        }
        say(); dial.invalidate();
    }
    private void say() {
        if (baro) { double v = Double.isNaN(p) ? air.p : p; big.setText(Double.isNaN(v) ? np ? "रेकर्ड छैन" : "No reading" : Gauge.hpa(v, np)); String t = Gauge.trend(air, np);
            if (none) t = Double.isNaN(v) ? np ? "डायरी एक पटक खोल्नुहोस्, मौसमबाट चाप आउँछ" : "Open the diary once; the weather brings the pressure" : t.isEmpty() ? np ? "यो फोनमा ब्यारोमिटर छैन, अन्तिम मौसमको चाप" : "No barometer here; from the weather" : t; else if (!Double.isNaN(first)) { double z = 44330 * (Math.pow(first / 1013.25, .190295) - Math.pow(p / 1013.25, .190295)); if (Math.abs(z) > .8) t = Track.digits(String.format(Locale.US, "%.1f", Math.abs(z)), np) + (z > 0 ? np ? " मि. चढ्नुभयो" : " m climbed" : np ? " मि. झर्नुभयो" : " m gone down"); } small.setText(t.isEmpty() ? np ? "फोन बोकेर तला चढ्दा उचाइ देखिन्छ" : "Climb a floor with the phone to see the height" : t); }
        else if (none) { big.setText(np ? "दिशा आएन" : "No direction"); small.setText(np ? "यो फोनमा दिशा चिन्ने सेन्सर छैन" : "This phone has no direction sensor"); }
        else { big.setText(Float.isNaN(head) ? "…" : Track.digits(String.valueOf(Math.round(head) % 360), np) + "°  " + Gauge.dir(head, np)); small.setText(np ? "फोन समतल राख्नुहोस्" : "Keep the phone flat"); }
    }
}
