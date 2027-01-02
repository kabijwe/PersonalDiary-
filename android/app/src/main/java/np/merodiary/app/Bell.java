package np.merodiary.app;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import androidx.core.app.NotificationCompat;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;
import java.util.TimeZone;

/** The diary's reminders and the bell of every hour, also while the diary is closed and after the phone was turned off and on.
 *  The page hands over the times to come; only the soonest is given to the phone, and after it the next. What rings is played by BellRing. */
public class Bell extends BroadcastReceiver {
    static final String RING = "np.merodiary.app.BELL_RING", DONE = "np.merodiary.app.BELL_DONE", LATER = "np.merodiary.app.BELL_LATER";
    static final String CH = "bell-soft", LOUD = "bell-ring", HOUR = "bell-hour"; private static final long TEN = 10 * 60_000L;
    static volatile Runnable heard, rang;      // the open diary
    private static final Object LOCK = new Object();

    static SharedPreferences box(Context c) { return c.getSharedPreferences("bell", Context.MODE_PRIVATE); }
    private static JSONArray list(Context c, String k) { try { return new JSONArray(box(c).getString(k, "[]")); } catch (JSONException e) { return new JSONArray(); } }
    private static JSONObject one(Context c, String k) { try { return new JSONObject(box(c).getString(k, "{}")); } catch (JSONException e) { return new JSONObject(); } }
    static String word(Context c, String k, String or) { return one(c, "words").optString(k, or); }
    static boolean buzz(Context c) { return box(c).getBoolean("buzz", true); }

    /** Today in words, as the diary wrote it for the days to come. */
    static String day(Context c) { JSONObject o = one(c, "words").optJSONObject("days"); return o == null ? "" : o.optString(new java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.US).format(new java.util.Date())); }
    static void set(Context c, JSONObject q) {
        synchronized (LOCK) {
            SharedPreferences.Editor e = box(c).edit().putString("list", String.valueOf(q.optJSONArray("list") == null ? new JSONArray() : q.optJSONArray("list"))).putString("hour", String.valueOf(q.optJSONObject("hour") == null ? new JSONObject() : q.optJSONObject("hour"))).putString("words", String.valueOf(q.optJSONObject("words") == null ? new JSONObject() : q.optJSONObject("words"))).putBoolean("buzz", q.optBoolean("buzz", true));
            if (list(c, "answers").length() == 0) e.remove("later"); if (!box(c).contains("last")) e.putLong("last", System.currentTimeMillis()); e.commit();
        } plan(c);
    }
    /** What was answered on notifications meanwhile, given once. */
    static JSONArray take(Context c) { synchronized (LOCK) { JSONArray a = list(c, "answers"); box(c).edit().remove("answers").commit(); return a; } }

    // ── the sounds ──
    private static File dir(Context c) { File d = new File(c.getFilesDir(), "ring"); d.mkdirs(); return d; }
    static File tone(Context c, String id) { return id.matches("[a-z]{1,20}") ? new File(dir(c), id) : null; }
    static boolean has(Context c, String id, String v) { File f = tone(c, id); return f != null && f.length() > 0 && v.equals(box(c).getString("tone-" + id, "")); }
    static boolean keep(Context c, String id, String v, InputStream from) throws IOException {
        File f = tone(c, id); if (f == null) return false; File t = new File(dir(c), id + ".part"); long n = 0;
        try (InputStream in = from; OutputStream o = new FileOutputStream(t)) { byte[] b = new byte[16384]; for (int r; (r = in.read(b)) > 0; ) { o.write(b, 0, r); if ((n += r) > 24_000_000L) throw new IOException("large"); } }
        if (n == 0 || !t.renameTo(f)) { t.delete(); return false; } box(c).edit().putString("tone-" + id, v).apply(); return true;
    }
    static boolean keep(Context c, String id, String v, File from) throws IOException { return keep(c, id, v, new FileInputStream(from)); }

    // ── when ──
    /** The next full hour after now that lies in the chosen part of the day. Needs no phone to be checked. */
    static long hour(long now, int from, int to, int every, TimeZone zone) {
        Calendar k = Calendar.getInstance(zone); k.setTimeInMillis(now); k.set(Calendar.MINUTE, 0); k.set(Calendar.SECOND, 0); k.set(Calendar.MILLISECOND, 0); every = Math.max(1, every);
        for (int i = 0; i < 49; i++) { k.add(Calendar.HOUR_OF_DAY, 1); int h = k.get(Calendar.HOUR_OF_DAY); if (k.getTimeInMillis() > now && h >= from && h <= to && (h - from) % every == 0) return k.getTimeInMillis(); } return 0;
    }
    private static long hour(Context c, long now) { JSONObject h = one(c, "hour"); return h.optBoolean("on") ? hour(now, h.optInt("from", 7), h.optInt("to", 21), h.optInt("every", 1), TimeZone.getDefault()) : 0; }
    private static boolean exact(Context c) { return Build.VERSION.SDK_INT < 31 || c.getSystemService(AlarmManager.class).canScheduleExactAlarms(); }

    static void plan(Context c) {
        long last = box(c).getLong("last", 0), now = System.currentTimeMillis(), best = 0; boolean loud = false;
        for (String k : new String[]{"list", "later"}) { JSONArray l = list(c, k); for (int i = 0; i < l.length(); i++) { JSONObject a = l.optJSONObject(i); long t = a == null ? 0 : a.optLong("at"); if (t > last && (best == 0 || t < best)) { best = t; loud = a.optBoolean("ring"); } } }
        long h = hour(c, now); if (h > 0 && (best == 0 || h < best)) { best = h; loud = false; }
        AlarmManager m = c.getSystemService(AlarmManager.class); PendingIntent p = PendingIntent.getBroadcast(c, 95, new Intent(c, Bell.class).setAction(RING), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE); m.cancel(p); if (best == 0) return; best = Math.max(best, now + 50);
        try { if (!exact(c)) m.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, best, p); else if (loud) m.setAlarmClock(new AlarmManager.AlarmClockInfo(best, open(c)), p); else m.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, best, p); } catch (SecurityException e) { m.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, best, p); }
    }

    @Override public void onReceive(Context c, Intent i) {
        String act = i.getAction(); String id = i.getStringExtra("id"); long at = i.getLongExtra("at", 0);
        if (DONE.equals(act) || LATER.equals(act)) { answer(c, id, DONE.equals(act), i.getStringExtra("item")); return; }
        long now = System.currentTimeMillis(), last; List<JSONObject> due = new ArrayList<>(); boolean hour;
        synchronized (LOCK) {
            last = box(c).getLong("last", now); if (last > now) last = now - 1000;      // the clock was set back
            for (String k : new String[]{"later", "list"}) { JSONArray l = list(c, k); for (int n = 0; n < l.length(); n++) { JSONObject a = l.optJSONObject(n); long t = a == null ? 0 : a.optLong("at"); if (t > last && t <= now + 1500) due.add(a); } }
            long h = hour(c, now - 120_000L); hour = RING.equals(act) && h > last && h <= now + 1500; box(c).edit().putLong("last", now + 1500).commit();
        }
        boolean ringing = false; int shown = 0; String told = null;
        for (JSONObject a : due) { boolean old = now - a.optLong("at") > TEN; if (a.optBoolean("ring") && !old && !ringing) { ringing = true; BellRing.ring(c, a); } else if (shown++ < 8) { tell(c, a, old); if (!old && told == null) told = a.optString("soft", "tuuu"); } }
        if (hour && !ringing) BellRing.hour(c, one(c, "hour")); else if (told != null && !ringing && TripNote.allowed(c)) once(c, told); if (!due.isEmpty() && rang != null) rang.run(); plan(c);
    }

    /** A notice sounds once, softly, for about a second, on the volume of notifications: a phone on silent stays silent. */
    private void once(Context c, String id) {
        if (buzz(c)) { android.os.Vibrator v = c.getSystemService(android.os.Vibrator.class); if (v != null && v.hasVibrator() && c.getSystemService(android.media.AudioManager.class).getRingerMode() != android.media.AudioManager.RINGER_MODE_SILENT) v.vibrate(android.os.VibrationEffect.createOneShot(45, v.hasAmplitudeControl() ? 90 : android.os.VibrationEffect.DEFAULT_AMPLITUDE)); }
        File f = tone(c, id); if (f == null || f.length() == 0 || "maun".equals(id)) return; PendingResult stay = goAsync(); android.media.MediaPlayer p = new android.media.MediaPlayer(); android.os.Handler h = new android.os.Handler(android.os.Looper.getMainLooper()); boolean[] gone = {false};
        Runnable end = () -> { if (gone[0]) return; gone[0] = true; try { p.release(); } catch (RuntimeException ignored) { } if (stay != null) stay.finish(); };
        try { p.setAudioAttributes(new android.media.AudioAttributes.Builder().setUsage(android.media.AudioAttributes.USAGE_NOTIFICATION).setContentType(android.media.AudioAttributes.CONTENT_TYPE_SONIFICATION).build()); p.setWakeMode(c, android.os.PowerManager.PARTIAL_WAKE_LOCK); p.setDataSource(f.getPath()); p.setOnCompletionListener(q -> end.run()); p.prepare(); p.start(); h.postDelayed(end, 4000); } catch (IOException | RuntimeException e) { end.run(); }
    }

    static void answer(Context c, String id, boolean done, String item) {
        long t = System.currentTimeMillis(); synchronized (LOCK) { try {
            box(c).edit().putString("answers", list(c, "answers").put(new JSONObject().put("id", id).put("a", done ? "done" : "later").put("t", t)).toString()).commit();
            if (!done && item != null) box(c).edit().putString("later", list(c, "later").put(new JSONObject(item).put("at", t + TEN)).toString()).commit();
        } catch (JSONException ignored) { } }
        BellRing.stop(c); c.getSystemService(NotificationManager.class).cancel("bell", String.valueOf(id).hashCode()); plan(c); if (heard != null) heard.run();
    }

    // ── what is seen ──
    static PendingIntent open(Context c) { return PendingIntent.getActivity(c, 96, new Intent(c, DiaryActivity.class).putExtra("go", "kam").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE); }
    private static PendingIntent act(Context c, String a, JSONObject o) { String id = o.optString("id"); return PendingIntent.getBroadcast(c, (a + id).hashCode(), new Intent(c, Bell.class).setAction(a).putExtra("id", id).putExtra("item", o.toString()), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE); }
    static void channels(Context c) {
        NotificationManager m = c.getSystemService(NotificationManager.class); NotificationChannel soft = new NotificationChannel(CH, word(c, "note", "रिमाइन्डर"), NotificationManager.IMPORTANCE_HIGH); soft.setSound(null, null); soft.enableVibration(false); m.deleteNotificationChannel("bell"); m.createNotificationChannel(soft);
        NotificationChannel l = new NotificationChannel(LOUD, word(c, "ring", "रिमाइन्डरको अलार्म"), NotificationManager.IMPORTANCE_HIGH), h = new NotificationChannel(HOUR, word(c, "hour", "हरेक घण्टाको घण्टी"), NotificationManager.IMPORTANCE_LOW); l.setSound(null, null); l.enableVibration(false); h.setSound(null, null); m.createNotificationChannel(l); m.createNotificationChannel(h);
    }
    /** On a locked screen only that a reminder is due; what it says is seen after unlocking. */
    static NotificationCompat.Builder note(Context c, String channel, JSONObject a) {
        channels(c); String title = a.optString("title"); NotificationCompat.Builder open = new NotificationCompat.Builder(c, channel).setSmallIcon(R.drawable.ic_bell).setColor(0xFF2E7D32).setContentTitle(word(c, "secret", "सम्झाउने समय भयो"));
        NotificationCompat.Builder n = new NotificationCompat.Builder(c, channel).setSmallIcon(R.drawable.ic_bell).setColor(0xFF2E7D32).setContentTitle(title.isEmpty() ? word(c, "note", "रिमाइन्डर") : title).setContentText(a.optString("note")).setContentIntent(open(c)).setCategory(NotificationCompat.CATEGORY_REMINDER).setVisibility(NotificationCompat.VISIBILITY_PRIVATE);
        if (!"write".equals(a.optString("id"))) { n.addAction(0, word(c, "done", "सकियो"), act(c, DONE, a)).addAction(0, word(c, "later", "१० मिनेटपछि"), act(c, LATER, a)); open.addAction(0, word(c, "done", "सकियो"), act(c, DONE, a)).addAction(0, word(c, "later", "१० मिनेटपछि"), act(c, LATER, a)); } return n.setPublicVersion(open.build());
    }
    static void tell(Context c, JSONObject a, boolean old) {
        if (!TripNote.allowed(c)) return; try { NotificationCompat.Builder n = note(c, CH, a).setAutoCancel(true).setPriority(NotificationCompat.PRIORITY_HIGH).setWhen(a.optLong("at")).setShowWhen(true); if (old) n.setSubText(word(c, "missed", "छुटेको")); c.getSystemService(NotificationManager.class).notify("bell", a.optString("id").hashCode(), n.build()); } catch (SecurityException ignored) { }
    }
}
