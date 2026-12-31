package np.merodiary.app;

import android.annotation.SuppressLint;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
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

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Shows chosen friends where the phone is, from "start" until the time the person has set, always with a notification that stops it.
 *  Only the newest place is sent, to the diary's own server; nothing of it is written on the phone. */
public class Live extends Service implements LocationListener {
    static final String STOP = "np.merodiary.app.LIVE_STOP"; private static final int ID = 74; private static final String CH = "live"; private static final long EVERY = 20_000L;
    private LocationManager gps; private final ExecutorService net = Executors.newSingleThreadExecutor(); private final Handler clock = new Handler(Looper.getMainLooper()); private final Runnable over = () -> end(false); private volatile long sent; private Location best;

    private static SharedPreferences box(Context c) { return c.getSharedPreferences("live", Context.MODE_PRIVATE); }
    static boolean start(Context c, JSONObject q) {
        String url = q.optString("url"); long until = q.optLong("until"), now = System.currentTimeMillis();
        if (!url.startsWith("https://") || q.optString("token").isEmpty() || until <= now || until > now + 9 * 3600_000L || !TrackService.allowed(c)) return false;
        box(c).edit().putString("url", url).putString("token", q.optString("token")).putLong("until", until).putString("title", q.optString("title")).putString("text", q.optString("text")).putString("stop", q.optString("stop", "रोक्नुहोस्")).apply(); c.startForegroundService(new Intent(c, Live.class)); return true;
    }
    static void stop(Context c) { box(c).edit().clear().apply(); c.stopService(new Intent(c, Live.class)); }

    @Override public IBinder onBind(Intent i) { return null; }
    @SuppressLint("MissingPermission")
    @Override public int onStartCommand(Intent i, int flags, int id) {
        long rest = box(this).getLong("until", 0) - System.currentTimeMillis();
        try { ServiceCompat.startForeground(this, ID, note(), Build.VERSION.SDK_INT >= 29 ? ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION : 0); } catch (RuntimeException e) { stopSelf(); return START_NOT_STICKY; }
        if (i != null && STOP.equals(i.getAction())) { end(true); return START_NOT_STICKY; } if (rest <= 0 || !TrackService.allowed(this)) { end(false); return START_NOT_STICKY; }
        clock.removeCallbacks(over); clock.postDelayed(over, rest); if (gps == null) gps = getSystemService(LocationManager.class); else gps.removeUpdates(this);
        for (String p : new String[]{LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER}) try { if (gps.getAllProviders().contains(p)) gps.requestLocationUpdates(p, EVERY, 0, this, Looper.getMainLooper()); } catch (SecurityException | IllegalArgumentException ignored) { }
        return START_STICKY;
    }
    private void end(boolean tell) {
        SharedPreferences b = box(this); String url = b.getString("url", ""), token = b.getString("token", ""); b.edit().clear().apply(); clock.removeCallbacks(over); if (gps != null) gps.removeUpdates(this);
        if (!tell || url.isEmpty()) { stopSelf(); return; } net.execute(() -> { try { post(url + "/api/live/stop", token, "{}"); } catch (IOException ignored) { } clock.post(this::stopSelf); });
    }
    private Notification note() {
        SharedPreferences b = box(this); NotificationChannel ch = new NotificationChannel(CH, "ठाउँ देखाउने", NotificationManager.IMPORTANCE_LOW); getSystemService(NotificationManager.class).createNotificationChannel(ch); long until = b.getLong("until", 0);
        PendingIntent go = PendingIntent.getActivity(this, 74, new Intent(this, DiaryActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE), no = PendingIntent.getService(this, 75, new Intent(this, Live.class).setAction(STOP), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        NotificationCompat.Builder n = new NotificationCompat.Builder(this, CH).setSmallIcon(R.drawable.ic_trip).setContentTitle(b.getString("title", "ठाउँ देखाइँदै छ")).setContentText(b.getString("text", "")).setOngoing(true).setOnlyAlertOnce(true).setColor(0xFF1D4ED8).setVisibility(NotificationCompat.VISIBILITY_PRIVATE).setContentIntent(go).addAction(0, b.getString("stop", "रोक्नुहोस्"), no).setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE);
        if (until > 0) n.setWhen(until).setShowWhen(true).setUsesChronometer(true).setChronometerCountDown(true); return n.build();
    }
    @Override public void onLocationChanged(Location l) {
        long now = System.currentTimeMillis(); if (l.hasAccuracy() && l.getAccuracy() > 2000) return; if (best != null && now - best.getTime() < 30_000L && l.getAccuracy() > best.getAccuracy() * 3) return; best = l; if (now - sent < 15_000L) return; sent = now;
        SharedPreferences b = box(this); String url = b.getString("url", ""), token = b.getString("token", ""); if (url.isEmpty()) return;
        final String body; try { body = new JSONObject().put("lat", l.getLatitude()).put("lon", l.getLongitude()).put("acc", l.hasAccuracy() ? Math.round(l.getAccuracy()) : 0).toString(); } catch (JSONException e) { return; }
        net.execute(() -> { try { if (!post(url + "/api/live/at", token, body)) clock.post(() -> { if (token.equals(box(this).getString("token", ""))) end(false); }); } catch (IOException e) { sent = System.currentTimeMillis() - 8_000L; } });
    }
    /** False only when the server says that nothing is shown any more. */
    private static boolean post(String to, String token, String body) throws IOException {
        HttpURLConnection h = (HttpURLConnection) new URL(to).openConnection();
        try {
            h.setInstanceFollowRedirects(false); h.setConnectTimeout(15000); h.setReadTimeout(15000); h.setRequestMethod("POST"); h.setDoOutput(true); h.setRequestProperty("Content-Type", "application/json"); h.setRequestProperty("Authorization", "Bearer " + token);
            try (OutputStream o = h.getOutputStream()) { o.write(body.getBytes(StandardCharsets.UTF_8)); } int code = h.getResponseCode(); if (code == 401) return false; if (code != 200) throw new IOException("" + code);
            ByteArrayOutputStream a = new ByteArrayOutputStream(); try (InputStream in = h.getInputStream()) { byte[] x = new byte[2048]; for (int r; (r = in.read(x)) > 0 && a.size() < 20000; ) a.write(x, 0, r); }
            try { return new JSONObject(a.toString("UTF-8")).optBoolean("on", true); } catch (JSONException e) { return true; }
        } finally { h.disconnect(); }
    }
    @Override public void onStatusChanged(String p, int s, Bundle b) { }
    @Override public void onProviderEnabled(String p) { }
    @Override public void onProviderDisabled(String p) { }
    @Override public void onDestroy() { clock.removeCallbacks(over); if (gps != null) gps.removeUpdates(this); net.shutdown(); super.onDestroy(); }
}
