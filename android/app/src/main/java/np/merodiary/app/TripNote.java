package np.merodiary.app;

import android.Manifest;
import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.app.RemoteInput;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.Calendar;
import java.util.TimeZone;

/** A running trip on the phone's lock screen: one question, answered there. Answers wait in this app's own store until the diary takes them. */
public class TripNote extends BroadcastReceiver {
    static final String REPLY = "np.merodiary.app.TRIP_REPLY", RING = "np.merodiary.app.TRIP_RING"; private static final String KEY = "note", CALM = "trip", LOUD = "trip.ask"; private static final int ID = 71; private static final long EVERY = 3 * 3600_000L;
    interface Heard { void run(); }
    static Heard heard;   // the open diary, told at once

    private static SharedPreferences box(Context c) { return c.getSharedPreferences("trip", Context.MODE_PRIVATE); }
    static boolean allowed(Context c) { return (Build.VERSION.SDK_INT < 33 || c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED) && NotificationManagerCompat.from(c).areNotificationsEnabled(); }

    static void show(Context c, JSONObject o) { box(c).edit().putString("now", o.toString()).apply(); post(c, o.optString("text"), o.optString("q"), false); alarm(c, true); }
    static void hide(Context c) { box(c).edit().remove("now").apply(); NotificationManagerCompat.from(c).cancel(ID); alarm(c, false); }
    /** What was written meanwhile, given once. */
    static synchronized JSONArray take(Context c) { JSONArray a = list(c); box(c).edit().remove("notes").apply(); return a; }
    private static JSONArray list(Context c) { try { return new JSONArray(box(c).getString("notes", "[]")); } catch (JSONException e) { return new JSONArray(); } }
    private static synchronized void keep(Context c, String text, String q) {
        long t = System.currentTimeMillis(); try { box(c).edit().putString("notes", list(c).put(new JSONObject().put("id", "n" + Long.toString(t, 36) + Integer.toString((int) (Math.random() * 1e6), 36)).put("at", t).put("text", text).put("q", q)).toString()).putLong("last", t).commit(); } catch (JSONException ignored) { }
    }

    /** What the screen over the lock may show of a running trip; null when none runs or the lock screen was not wanted. */
    static JSONObject full(Context c) { try { return new JSONObject(box(c).getString("now", "")).optJSONObject("full"); } catch (JSONException e) { return null; } }
    /** Written on that screen. */
    static void said(Context c, String text) { JSONObject o; try { o = new JSONObject(box(c).getString("now", "")); } catch (JSONException e) { return; } if (text.length() > 2000) text = text.substring(0, 2000); keep(c, text, ""); post(c, o.optString("done", "✓") + "  " + SmsParser.cut(text, 80), "", false); if (heard != null) heard.run(); }

    static int hour(long t) { Calendar k = Calendar.getInstance(TimeZone.getTimeZone("Asia/Kathmandu")); k.setTimeInMillis(t); return k.get(Calendar.HOUR_OF_DAY); }
    static boolean due(long now, long last) { int h = hour(now); return h >= 7 && h <= 20 && now - last >= EVERY - 600_000L; }
    /** The latest question of this hour that differs from the one just asked. */
    static JSONObject next(JSONArray asks, int hour, String was) { JSONObject best = null; for (int i = 0; asks != null && i < asks.length(); i++) { JSONObject a = asks.optJSONObject(i); if (a != null && a.optInt("h") <= hour && !a.optString("q").equals(was) && (best == null || a.optInt("h") > best.optInt("h"))) best = a; } return best; }

    private static void alarm(Context c, boolean on) {
        AlarmManager m = c.getSystemService(AlarmManager.class); PendingIntent p = PendingIntent.getBroadcast(c, 2, new Intent(c, TripNote.class).setAction(RING), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        if (on) m.setInexactRepeating(AlarmManager.RTC_WAKEUP, System.currentTimeMillis() + EVERY, EVERY, p); else m.cancel(p);
    }

    private static void post(Context c, String text, String q, boolean ring) {
        if (!allowed(c)) return; JSONObject o; try { o = new JSONObject(box(c).getString("now", "")); } catch (JSONException e) { return; }
        NotificationManager m = c.getSystemService(NotificationManager.class); NotificationChannel a = new NotificationChannel(CALM, "यात्रा", NotificationManager.IMPORTANCE_DEFAULT), b = new NotificationChannel(LOUD, "यात्राको सम्झना", NotificationManager.IMPORTANCE_DEFAULT); a.setSound(null, null); a.enableVibration(false); a.setLockscreenVisibility(NotificationCompat.VISIBILITY_PUBLIC); b.setLockscreenVisibility(NotificationCompat.VISIBILITY_PUBLIC); m.createNotificationChannel(a); m.createNotificationChannel(b);
        Intent open = new Intent(c, DiaryActivity.class).putExtra("trip", true).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP); PendingIntent go = PendingIntent.getActivity(c, 1, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        // only this one must stay changeable: Android puts the written words into it, and it can reach nothing but this class
        PendingIntent say = PendingIntent.getBroadcast(c, 3, new Intent(c, TripNote.class).setAction(REPLY).putExtra("q", q), PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0));
        NotificationCompat.Action write = new NotificationCompat.Action.Builder(0, o.optString("reply", "लेख्नुहोस्"), say).addRemoteInput(new RemoteInput.Builder(KEY).setLabel(o.optString("hint", "यहाँ लेख्नुहोस्")).build()).setAllowGeneratedReplies(false).setAuthenticationRequired(false).build();
        NotificationCompat.Builder n = new NotificationCompat.Builder(c, ring ? LOUD : CALM).setSmallIcon(R.drawable.ic_trip).setContentTitle(o.optString("title", "यात्रा")).setContentText(text).setStyle(new NotificationCompat.BigTextStyle().bigText(text)).setOngoing(true).setOnlyAlertOnce(!ring).setShowWhen(false).setVisibility(NotificationCompat.VISIBILITY_PUBLIC).setCategory(NotificationCompat.CATEGORY_REMINDER).setContentIntent(o.has("full") ? AlarmScreen.see(c, "trip") : go).addAction(write).addAction(new NotificationCompat.Action.Builder(0, o.optString("open", "बोल्नुहोस्"), go).build());
        try { if (ring) NotificationManagerCompat.from(c).cancel(ID); NotificationManagerCompat.from(c).notify(ID, n.build()); } catch (SecurityException ignored) { }
    }

    @Override public void onReceive(Context c, Intent i) {
        JSONObject o; try { o = new JSONObject(box(c).getString("now", "")); } catch (JSONException e) { return; }
        if (REPLY.equals(i.getAction())) {
            Bundle r = RemoteInput.getResultsFromIntent(i); CharSequence s = r == null ? null : r.getCharSequence(KEY); String text = s == null ? "" : s.toString().trim(); if (text.length() > 2000) text = text.substring(0, 2000);
            String q = i.getStringExtra("q"); if (!text.isEmpty()) keep(c, text, q == null ? "" : q); post(c, text.isEmpty() ? o.optString("text") : o.optString("done", "✓") + "  " + SmsParser.cut(text, 80), "", false); if (!text.isEmpty() && heard != null) heard.run();
        } else if (RING.equals(i.getAction())) {
            long now = System.currentTimeMillis(), last = box(c).getLong("last", 0); if (!due(now, last)) return; JSONObject a = next(o.optJSONArray("asks"), hour(now), box(c).getString("was", "")); if (a == null) return;
            box(c).edit().putString("was", a.optString("q")).apply(); post(c, a.optString("t"), a.optString("q"), true);
        }
    }
}
