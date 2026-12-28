package np.merodiary.app;

import android.Manifest;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.Build;

import java.util.TimeZone;

/** Today's steps from the phone's own step sensor, kept on the phone only. */
final class Steps implements SensorEventListener {
    private final Context c; private final SensorManager m;
    Steps(Context c) { this.c = c.getApplicationContext(); m = c.getSystemService(SensorManager.class); }
    static boolean has(Context c) { SensorManager m = c.getSystemService(SensorManager.class); return m != null && m.getDefaultSensor(Sensor.TYPE_STEP_COUNTER) != null; }
    static boolean allowed(Context c) { return Build.VERSION.SDK_INT < 29 || c.checkSelfPermission(Manifest.permission.ACTIVITY_RECOGNITION) == PackageManager.PERMISSION_GRANTED; }
    private static SharedPreferences box(Context c) { return c.getSharedPreferences("steps", Context.MODE_PRIVATE); }
    private static long day() { long t = System.currentTimeMillis(); return (t + TimeZone.getDefault().getOffset(t)) / 86400000L; }
    static boolean wanted(Context c) { return box(c).getBoolean("on", false) && has(c) && allowed(c); }
    static void want(Context c) { box(c).edit().putBoolean("on", true).apply(); }
    static long today(Context c) { SharedPreferences b = box(c); return b.getLong("day", -1) == day() ? b.getLong("sum", 0) : 0; }
    void listen() { if (wanted(c)) m.registerListener(this, m.getDefaultSensor(Sensor.TYPE_STEP_COUNTER), SensorManager.SENSOR_DELAY_NORMAL, 60_000_000); }
    void stop() { m.unregisterListener(this); }
    @Override public void onSensorChanged(SensorEvent e) { SharedPreferences b = box(c); long[] r = Track.steps(b.getLong("day", -1), b.getLong("last", -1), b.getLong("sum", 0), day(), (long) e.values[0]); b.edit().putLong("day", r[0]).putLong("last", r[1]).putLong("sum", r[2]).apply(); DayWidget.draw(c); }
    @Override public void onAccuracyChanged(Sensor s, int a) { }
}
