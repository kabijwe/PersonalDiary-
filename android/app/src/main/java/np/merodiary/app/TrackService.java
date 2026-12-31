package np.merodiary.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;

import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;

/** Records the way of a running trip while the diary is closed. Runs only between "start" and "stop" of a trip, always with a notification in sight;
 *  the points stay in this app's own files until the diary takes them. */
public class TrackService extends Service implements LocationListener {
    private static final int ID = 72; private static final Object LOCK = new Object(); private static final String QUIET = "track";
    static Runnable fresh;   // the open diary, told of a new point
    static final String ONCE = "np.merodiary.app.ONCE"; private static final long WAIT = 45_000L;   // one place, asked from the home screen
    private LocationManager gps; private Steps steps; private boolean once; private Location best; private final Handler clock = new Handler(Looper.getMainLooper()); private final Runnable enough = () -> finish(best);

    static SharedPreferences box(Context c) { return c.getSharedPreferences("track", Context.MODE_PRIVATE); }
    private static File file(Context c) { return new File(c.getFilesDir(), "track.jsonl"); }
    static boolean allowed(Context c) { return c.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED || c.checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED; }

    static void start(Context c, JSONObject q) { box(c).edit().putBoolean("on", true).putString("trip", q.optString("trip")).putString("name", q.optString("name")).putInt("every", Math.max(1, Math.min(120, q.optInt("interval", 15)))).putInt("from", q.optInt("from")).putInt("to", q.optInt("to")).putLong("last", 0).apply(); c.startForegroundService(new Intent(c, TrackService.class)); }
    static void stop(Context c) { box(c).edit().putBoolean("on", false).apply(); c.stopService(new Intent(c, TrackService.class)); }
    static JSONObject state(Context c) { try { SharedPreferences b = box(c); return new JSONObject().put("available", true).put("on", b.getBoolean("on", false) && allowed(c)).put("trip", b.getString("trip", "")).put("last", b.getLong("last", 0) > 0 ? b.getLong("last", 0) : JSONObject.NULL); } catch (JSONException e) { return new JSONObject(); } }
    /** Points after `since`; everything up to it has been taken by the diary and is let go. */
    static JSONObject points(Context c, long since) throws JSONException, IOException {
        JSONArray a = new JSONArray(); synchronized (LOCK) {
            File f = file(c); if (f.exists()) { StringBuilder keep = new StringBuilder(); boolean old = false; try (BufferedReader r = new BufferedReader(new InputStreamReader(new FileInputStream(f), StandardCharsets.UTF_8))) { for (String l; (l = r.readLine()) != null; ) { JSONObject o; try { o = new JSONObject(l); } catch (JSONException e) { old = true; continue; } if (o.optLong("t") > since) { a.put(o); keep.append(l).append('\n'); } else old = true; } }
                if (old) { File n = new File(c.getFilesDir(), "track.tmp"); try (FileOutputStream o = new FileOutputStream(n)) { o.write(keep.toString().getBytes(StandardCharsets.UTF_8)); o.getFD().sync(); } if (!n.renameTo(f)) throw new IOException("track"); } }
        } return new JSONObject().put("points", a);
    }

    @Override public IBinder onBind(Intent i) { return null; }
    @SuppressLint("MissingPermission")
    @Override public int onStartCommand(Intent i, int flags, int id) {
        boolean one = i != null && ONCE.equals(i.getAction()), on = box(this).getBoolean("on", false); if (one) once = true;
        if (!on && !once || !allowed(this)) { stopSelf(); return START_NOT_STICKY; }
        // Android may refuse when it brings the service back by itself: then recording goes on the next time the diary is opened
        try { ServiceCompat.startForeground(this, ID, note(on), Build.VERSION.SDK_INT >= 29 ? ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION : 0); } catch (RuntimeException e) { stopSelf(); return START_NOT_STICKY; }
        if (gps == null) gps = getSystemService(LocationManager.class); else gps.removeUpdates(this);
        if (on && !once && !awake(true)) return START_STICKY;      // outside the hours that were set nothing is asked of the GPS
        if (one) { best = null; clock.removeCallbacks(enough); clock.postDelayed(enough, WAIT); DayWidget.say(this, "find"); }
        long ms = once ? 0 : box(this).getInt("every", 15) * 60_000L; for (String p : new String[]{LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER}) try { if (gps.getAllProviders().contains(p)) gps.requestLocationUpdates(p, ms, 0, this, Looper.getMainLooper()); } catch (SecurityException | IllegalArgumentException ignored) { }
        if (steps == null) { steps = new Steps(this); steps.listen(); } return on ? START_STICKY : START_NOT_STICKY;
    }
    private static int today() { java.util.Calendar c = java.util.Calendar.getInstance(); return c.get(java.util.Calendar.HOUR_OF_DAY) * 60 + c.get(java.util.Calendar.MINUTE); }
    private boolean rests() { SharedPreferences b = box(this); return b.getString("trip", "").isEmpty() && !Track.within(today(), b.getInt("from", 0), b.getInt("to", 0)); }
    /** Whether it is time to record; and lets the phone wake this service when that changes. */
    private boolean awake(boolean plan) {
        SharedPreferences b = box(this); int f = b.getInt("from", 0), t = b.getInt("to", 0); boolean rest = rests(); if (!plan || f == t || !b.getString("trip", "").isEmpty()) return !rest;
        long at = FmClock.next(System.currentTimeMillis(), rest ? f : t, new boolean[7], java.util.TimeZone.getDefault()); getSystemService(android.app.AlarmManager.class).setAndAllowWhileIdle(android.app.AlarmManager.RTC_WAKEUP, at + 5000, PendingIntent.getService(this, 73, new Intent(this, TrackService.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE)); return !rest;
    }
    /** The place asked for from the home screen: the first good one, or the best that came in time. */
    private void finish(Location l) {
        clock.removeCallbacks(enough); once = false; best = null; boolean ok = l != null && write(l, System.currentTimeMillis()); DayWidget.say(this, ok ? "kept" : "none");
        if (box(this).getBoolean("on", false)) onStartCommand(null, 0, 0); else stopSelf();
    }
    private Notification note(boolean on) {
        NotificationChannel ch = new NotificationChannel(QUIET, "बाटो रेकर्ड", NotificationManager.IMPORTANCE_LOW); getSystemService(NotificationManager.class).createNotificationChannel(ch);
        PendingIntent go = PendingIntent.getActivity(this, 5, new Intent(this, DiaryActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        return new NotificationCompat.Builder(this, QUIET).setSmallIcon(R.drawable.ic_trip).setContentTitle(on ? box(this).getString("name", "यात्रा") : "Mero diary").setContentText(on && box(this).getString("trip", "").isEmpty() && rests() ? "अहिले विश्राममा, तोकेको समयमा आफैँ सुरु हुन्छ।" : on && box(this).getString("trip", "").isEmpty() ? "हरेक " + Track.digits(String.valueOf(box(this).getInt("every", 30)), true) + " मिनेटमा ठाउँ रेकर्ड हुँदै छ। एपको सेटिङबाट बन्द गर्न मिल्छ।" : on ? "यात्राको बाटो रेकर्ड हुँदै छ। यात्रा सकिएपछि आफैँ रोकिन्छ।" : "यो ठाउँ राख्दै छ…").setOngoing(true).setShowWhen(false).setContentIntent(go).setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE).build();
    }

    @Override public void onLocationChanged(Location l) {
        SharedPreferences b = box(this); long now = System.currentTimeMillis(); arrived(l);
        if (once) { if (now - l.getTime() > 120_000L) return; if (best == null || acc(l) < acc(best)) best = l; if (acc(l) <= 40) finish(l); return; }
        if (rests()) { onStartCommand(null, 0, 0); return; }
        if (!Track.keep(now, b.getLong("last", 0), b.getInt("every", 15) * 60_000L, l.hasAccuracy() ? l.getAccuracy() : 999)) return;
        write(l, now);
    }
    private static float acc(Location l) { return l.hasAccuracy() ? l.getAccuracy() : 999; }
    private boolean write(Location l, long now) {
        SharedPreferences b = box(this); if (acc(l) > 1000) return false;
        try { JSONObject o = new JSONObject().put("id", Long.toString(now, 36)).put("t", now).put("lat", l.getLatitude()).put("lon", l.getLongitude()).put("acc", Math.round(l.getAccuracy())).put("trip", b.getBoolean("on", false) ? b.getString("trip", "") : ""); if (l.hasAltitude()) o.put("alt", Math.round(l.getAltitude())); if (l.hasSpeed()) o.put("speed", l.getSpeed());
            synchronized (LOCK) { try (FileOutputStream f = new FileOutputStream(file(this), true)) { f.write((o + "\n").getBytes(StandardCharsets.UTF_8)); } } b.edit().putLong("last", now).apply(); if (fresh != null) fresh.run(); return true;
        } catch (JSONException | IOException e) { return false; }
    }
    /** Reminders written for a place. */
    private void arrived(Location l) {
        if (l.hasAccuracy() && l.getAccuracy() > 500) return; try { JSONArray a = new JSONArray(box(this).getString("arrive", "[]")); if (a.length() == 0) return; String was = a.toString(); JSONArray hit = Track.reached(a, l.getLatitude(), l.getLongitude()); if (!was.equals(a.toString())) box(this).edit().putString("arrive", a.toString()).apply(); if (hit.length() == 0 || !TripNote.allowed(this)) return;
            NotificationManager m = getSystemService(NotificationManager.class); m.createNotificationChannel(new NotificationChannel("arrive", "पुगेपछि सम्झाउनुहोस्", NotificationManager.IMPORTANCE_HIGH)); PendingIntent go = PendingIntent.getActivity(this, 5, new Intent(this, DiaryActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            for (int i = 0; i < hit.length(); i++) { JSONObject r = hit.getJSONObject(i); m.notify(r.optString("id"), 73, new NotificationCompat.Builder(this, "arrive").setSmallIcon(R.drawable.ic_trip).setContentTitle(r.optString("name")).setContentText(r.optString("x")).setVisibility(NotificationCompat.VISIBILITY_PRIVATE).setAutoCancel(true).setContentIntent(go).build()); }
        } catch (JSONException ignored) { }
    }
    @Override public void onStatusChanged(String p, int s, Bundle b) { }
    @Override public void onProviderEnabled(String p) { }
    @Override public void onProviderDisabled(String p) { }
    @Override public void onDestroy() { clock.removeCallbacks(enough); if (gps != null) gps.removeUpdates(this); if (steps != null) steps.stop(); super.onDestroy(); }
}
