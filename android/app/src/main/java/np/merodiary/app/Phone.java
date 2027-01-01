package np.merodiary.app;

import android.annotation.SuppressLint;
import android.app.ActivityManager;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.net.wifi.WifiInfo;
import android.net.wifi.WifiManager;
import android.os.BatteryManager;
import android.os.Build;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.os.StatFs;
import android.os.SystemClock;
import android.telephony.CellIdentityGsm;
import android.telephony.CellIdentityLte;
import android.telephony.CellIdentityNr;
import android.telephony.CellIdentityWcdma;
import android.telephony.CellInfo;
import android.telephony.CellInfoGsm;
import android.telephony.CellInfoLte;
import android.telephony.CellInfoNr;
import android.telephony.CellInfoWcdma;
import android.telephony.CellSignalStrength;
import android.telephony.CellSignalStrengthLte;
import android.telephony.CellSignalStrengthNr;
import android.telephony.TelephonyManager;
import android.util.DisplayMetrics;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** What the phone itself measures at this moment: every sensor once, the mobile towers around, battery, network, memory.
 *  Nothing that names the phone or its owner (no IMEI, number, SIM serial, Wi-Fi name or address). It is only handed to the diary's own page. */
final class Phone {
    interface Got { void with(Object v); }
    private static final Handler MAIN = new Handler(Looper.getMainLooper());

    /** One value of the barometer in hPa, or null when the phone has none. */
    static void pressure(Context c, Got got) {
        SensorManager m = c.getSystemService(SensorManager.class); Sensor s = m == null ? null : m.getDefaultSensor(Sensor.TYPE_PRESSURE); if (s == null) { got.with(JSONObject.NULL); return; }
        boolean[] done = {false}; SensorEventListener[] l = {null}; java.util.List<Float> seen = new java.util.ArrayList<>();      // the first numbers after waking can be old or jump: the middle one of several is taken
        Runnable late = () -> { if (done[0]) return; done[0] = true; m.unregisterListener(l[0]); if (seen.isEmpty()) { got.with(JSONObject.NULL); return; } java.util.Collections.sort(seen); float v = seen.get(seen.size() / 2); Gauge.keep(c, v); got.with((double) v); };
        l[0] = new SensorEventListener() {
            @Override public void onSensorChanged(SensorEvent e) { if (done[0] || e.values.length == 0 || e.values[0] < 200 || e.values[0] > 1100) return; seen.add(e.values[0]); if (seen.size() >= 7) { MAIN.removeCallbacks(late); late.run(); } }
            @Override public void onAccuracyChanged(Sensor x, int a) { }
        };
        if (!m.registerListener(l[0], s, SensorManager.SENSOR_DELAY_UI, MAIN)) { got.with(JSONObject.NULL); return; } MAIN.postDelayed(late, 2000);
    }

    static void all(Context c, Got got) {
        SensorManager m = c.getSystemService(SensorManager.class); List<Sensor> list = m == null ? java.util.Collections.emptyList() : m.getSensorList(Sensor.TYPE_ALL); Map<Sensor, float[]> seen = new HashMap<>();
        SensorEventListener l = new SensorEventListener() {
            @Override public void onSensorChanged(SensorEvent e) { seen.put(e.sensor, e.values.clone()); }
            @Override public void onAccuracyChanged(Sensor s, int a) { }
        };
        for (Sensor s : list) if (s.getReportingMode() != Sensor.REPORTING_MODE_ONE_SHOT) try { m.registerListener(l, s, SensorManager.SENSOR_DELAY_NORMAL, MAIN); } catch (RuntimeException ignored) { }
        MAIN.postDelayed(() -> {
            if (m != null) m.unregisterListener(l); JSONObject o = new JSONObject();
            try { JSONArray a = new JSONArray(); for (Sensor s : list) a.put(sensor(s, seen.get(s))); o.put("sensors", a); } catch (JSONException ignored) { }
            part(o, "cells", () -> cells(c)); part(o, "network", () -> network(c)); part(o, "battery", () -> battery(c)); part(o, "device", () -> device(c)); got.with(o);
        }, 1300);
    }

    private interface Make { Object get() throws Exception; }
    private static void part(JSONObject o, String k, Make f) { try { o.put(k, f.get()); } catch (Exception ignored) { } }
    private static Object num(double v) { return Double.isNaN(v) || Double.isInfinite(v) ? JSONObject.NULL : Math.round(v * 1e5) / 1e5; }

    private static JSONObject sensor(Sensor s, float[] v) throws JSONException {
        JSONObject o = new JSONObject().put("name", s.getName()).put("type", s.getType()).put("kind", String.valueOf(s.getStringType())).put("maker", s.getVendor()).put("range", num(s.getMaximumRange())).put("step", num(s.getResolution())).put("mA", num(s.getPower())).put("minDelay", s.getMinDelay()).put("wakes", s.isWakeUpSensor());
        if (v != null) { JSONArray a = new JSONArray(); for (int i = 0; i < Math.min(v.length, 16); i++) a.put(num(v[i])); o.put("v", a); } return o;
    }

    @SuppressLint("MissingPermission")
    private static JSONArray cells(Context c) throws JSONException {
        JSONArray a = new JSONArray(); TelephonyManager t = c.getSystemService(TelephonyManager.class);
        if (t == null || c.checkSelfPermission(android.Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) return a; List<CellInfo> l = t.getAllCellInfo(); if (l == null) return a;
        for (CellInfo i : l) {
            JSONObject o = new JSONObject().put("used", i.isRegistered()); CellSignalStrength s = null;
            if (i instanceof CellInfoLte) { CellIdentityLte d = ((CellInfoLte) i).getCellIdentity(); CellSignalStrengthLte q = ((CellInfoLte) i).getCellSignalStrength(); s = q; o.put("net", "4G LTE"); put(o, "cell", d.getCi()); put(o, "pci", d.getPci()); put(o, "area", d.getTac()); put(o, "channel", d.getEarfcn()); if (Build.VERSION.SDK_INT >= 28) { put(o, "band_kHz", d.getBandwidth()); word(o, "mcc", d.getMccString()); word(o, "mnc", d.getMncString()); } put(o, "rsrp", q.getRsrp()); put(o, "rsrq", q.getRsrq()); put(o, "snr", q.getRssnr()); put(o, "cqi", q.getCqi()); put(o, "advance", q.getTimingAdvance()); }
            else if (i instanceof CellInfoWcdma) { CellIdentityWcdma d = ((CellInfoWcdma) i).getCellIdentity(); s = ((CellInfoWcdma) i).getCellSignalStrength(); o.put("net", "3G WCDMA"); put(o, "cell", d.getCid()); put(o, "psc", d.getPsc()); put(o, "area", d.getLac()); put(o, "channel", d.getUarfcn()); }
            else if (i instanceof CellInfoGsm) { CellIdentityGsm d = ((CellInfoGsm) i).getCellIdentity(); s = ((CellInfoGsm) i).getCellSignalStrength(); o.put("net", "2G GSM"); put(o, "cell", d.getCid()); put(o, "area", d.getLac()); put(o, "channel", d.getArfcn()); }
            else if (Build.VERSION.SDK_INT >= 29 && i instanceof CellInfoNr) { CellIdentityNr d = (CellIdentityNr) ((CellInfoNr) i).getCellIdentity(); CellSignalStrengthNr q = (CellSignalStrengthNr) ((CellInfoNr) i).getCellSignalStrength(); s = q; o.put("net", "5G NR"); put(o, "pci", d.getPci()); put(o, "area", d.getTac()); put(o, "channel", d.getNrarfcn()); put(o, "rsrp", q.getSsRsrp()); put(o, "rsrq", q.getSsRsrq()); put(o, "snr", q.getSsSinr()); }
            if (s == null) continue; put(o, "dbm", s.getDbm()); put(o, "asu", s.getAsuLevel()); o.put("bars", s.getLevel()); a.put(o);
        }
        return a;
    }
    private static void put(JSONObject o, String k, int v) throws JSONException { if (v != Integer.MAX_VALUE && v != -1) o.put(k, v); }   // MAX = the phone does not know
    private static void word(JSONObject o, String k, String v) throws JSONException { if (v != null) o.put(k, v); }

    private static JSONObject network(Context c) throws JSONException {
        JSONObject o = new JSONObject(); TelephonyManager t = c.getSystemService(TelephonyManager.class); if (t != null) { word(o, "operator", t.getNetworkOperatorName()); word(o, "country", t.getNetworkCountryIso()); word(o, "sim", t.getSimOperatorName()); o.put("roaming", t.isNetworkRoaming()); }
        ConnectivityManager n = c.getSystemService(ConnectivityManager.class); NetworkCapabilities k = n == null ? null : n.getNetworkCapabilities(n.getActiveNetwork()); o.put("online", k != null);
        if (k != null) { boolean wifi = k.hasTransport(NetworkCapabilities.TRANSPORT_WIFI); o.put("by", wifi ? "Wi-Fi" : k.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR) ? "Mobile" : "Other").put("vpn", k.hasTransport(NetworkCapabilities.TRANSPORT_VPN)).put("metered", n.isActiveNetworkMetered()).put("downKbps", k.getLinkDownstreamBandwidthKbps()).put("upKbps", k.getLinkUpstreamBandwidthKbps());
            if (wifi) { WifiManager w = c.getApplicationContext().getSystemService(WifiManager.class); @SuppressWarnings("deprecation") WifiInfo i = w == null ? null : w.getConnectionInfo(); if (i != null) o.put("wifiDbm", i.getRssi()).put("wifiMbps", i.getLinkSpeed()).put("wifiMHz", i.getFrequency()); } }
        return o;
    }

    private static JSONObject battery(Context c) throws JSONException {
        JSONObject o = new JSONObject(); Intent i = c.registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED)); BatteryManager b = c.getSystemService(BatteryManager.class);
        if (i != null) { int full = Math.max(1, i.getIntExtra(BatteryManager.EXTRA_SCALE, 100)); o.put("percent", i.getIntExtra(BatteryManager.EXTRA_LEVEL, 0) * 100 / full).put("temperature", i.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, 0) / 10.0).put("mV", i.getIntExtra(BatteryManager.EXTRA_VOLTAGE, 0)).put("plugged", i.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) != 0).put("health", i.getIntExtra(BatteryManager.EXTRA_HEALTH, 0)); word(o, "technology", i.getStringExtra(BatteryManager.EXTRA_TECHNOLOGY)); }
        if (b != null) { put(o, "uA", b.getIntProperty(BatteryManager.BATTERY_PROPERTY_CURRENT_NOW)); int q = b.getIntProperty(BatteryManager.BATTERY_PROPERTY_CHARGE_COUNTER); if (q > 0) o.put("uAh", q); } return o;
    }

    private static JSONObject device(Context c) throws JSONException {
        DisplayMetrics d = c.getResources().getDisplayMetrics(); ActivityManager.MemoryInfo m = new ActivityManager.MemoryInfo(); ActivityManager a = c.getSystemService(ActivityManager.class); if (a != null) a.getMemoryInfo(m); StatFs s = new StatFs(Environment.getDataDirectory().getPath());
        return new JSONObject().put("maker", Build.MANUFACTURER).put("model", Build.MODEL).put("android", Build.VERSION.RELEASE).put("api", Build.VERSION.SDK_INT).put("patch", Build.VERSION.SECURITY_PATCH).put("board", Build.HARDWARE).put("cpu", Build.SUPPORTED_ABIS.length > 0 ? Build.SUPPORTED_ABIS[0] : "").put("cores", Runtime.getRuntime().availableProcessors())
            .put("ramMB", m.totalMem >> 20).put("ramFreeMB", m.availMem >> 20).put("spaceMB", s.getTotalBytes() >> 20).put("spaceFreeMB", s.getAvailableBytes() >> 20).put("upMin", SystemClock.elapsedRealtime() / 60000).put("screenW", d.widthPixels).put("screenH", d.heightPixels).put("dpi", d.densityDpi);
    }
}
