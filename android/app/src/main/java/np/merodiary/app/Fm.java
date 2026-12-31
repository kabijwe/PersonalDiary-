package np.merodiary.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;

import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;

/** Plays a radio station while the diary is closed, always with a notification that stops it. As an alarm it begins softly, and when the station does not come, the phone's own bell rings instead. */
public class Fm extends Service implements AudioManager.OnAudioFocusChangeListener {
    private static final int ID = 76; private static final String CH = "radio", BELL = "radio-bell", STOP = "np.merodiary.app.FM_STOP", LATER = "np.merodiary.app.FM_LATER", FLIP = "np.merodiary.app.FM_FLIP", NEXT = "np.merodiary.app.FM_NEXT", PREV = "np.merodiary.app.FM_PREV"; private static final long WAIT = 25_000L;
    private static volatile Fm me; private static volatile String state = "";      // "", load, play, hold, ring, fail
    private final Handler clock = new Handler(Looper.getMainLooper()); private MediaPlayer p; private AudioFocusRequest focus; private String url = "", name = ""; private JSONObject alarm; private int tries; private long began, until; private float loud = 1;
    private final Runnable over = () -> end(""), late = () -> again();

    private static JSONArray queue = new JSONArray();
    static boolean play(Context c, String url, String name, JSONArray q) { if (!url.startsWith("https://")) return false; if (q != null) queue = q; state = "load"; c.startForegroundService(new Intent(c, Fm.class).putExtra("url", url).putExtra("name", name)); return true; }
    static void wake(Context c, JSONObject a) { try { c.startForegroundService(new Intent(c, Fm.class).putExtra("alarm", a.toString())); } catch (RuntimeException e) { missed(c, a.optString("name")); } }
    static void hold() { Fm f = me; if (f != null) f.clock.post(() -> f.pause()); }
    static void stop(Context c) { state = ""; c.stopService(new Intent(c, Fm.class)); }
    static void later(Context c) { Fm f = me; if (f != null && f.alarm != null) FmBell.later(c, f.alarm); stop(c); }
    static void sleep(long ms) { Fm f = me; if (f != null) f.clock.post(() -> { f.clock.removeCallbacks(f.over); f.until = ms > 0 ? System.currentTimeMillis() + ms : 0; if (ms > 0) f.clock.postDelayed(f.over, ms); }); }
    static JSONObject now() { JSONObject o = new JSONObject(); Fm f = me; try { o.put("state", state); if (f != null) o.put("url", f.url).put("name", f.name).put("until", f.until).put("alarm", f.alarm != null); } catch (JSONException ignored) { } return o; }

    @Override public IBinder onBind(Intent i) { return null; }
    @Override public void onCreate() { super.onCreate(); me = this; }
    @Override public int onStartCommand(Intent i, int flags, int id) {
        String act = i == null ? STOP : i.getAction(); if (LATER.equals(act) && alarm != null) FmBell.later(this, alarm); if (STOP.equals(act) || LATER.equals(act)) { end(""); return START_NOT_STICKY; }
        if (FLIP.equals(act)) { if ("hold".equals(state)) { tries = 0; clock.removeCallbacks(over); listen(); begin(); show(); } else pause(); return START_NOT_STICKY; } if (NEXT.equals(act) || PREV.equals(act)) { turn(NEXT.equals(act) ? 1 : -1); return START_NOT_STICKY; }
        alarm = null; String a = i.getStringExtra("alarm"); long mins = 0; if (a != null) try { alarm = new JSONObject(a); url = alarm.optString("url"); name = alarm.optString("name"); mins = alarm.optInt("len", 60); if (mins <= 0) mins = 180; } catch (JSONException ignored) { } else { url = i.getStringExtra("url"); name = i.getStringExtra("name"); }
        if (url == null) url = ""; if (name == null) name = ""; tries = 0; loud = alarm != null ? .06f : 1; clock.removeCallbacksAndMessages(null); until = mins > 0 ? System.currentTimeMillis() + mins * 60_000L : 0;
        try { ServiceCompat.startForeground(this, ID, note(), Build.VERSION.SDK_INT >= 29 ? ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK : 0); } catch (RuntimeException e) { if (alarm != null) missed(this, name); state = "fail"; stopSelf(); return START_NOT_STICKY; }
        if (mins > 0) clock.postDelayed(over, mins * 60_000L); listen(); begin(); return START_NOT_STICKY;
    }
    private AudioAttributes how() { return new AudioAttributes.Builder().setUsage(alarm != null ? AudioAttributes.USAGE_ALARM : AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build(); }
    private void listen() { AudioManager m = getSystemService(AudioManager.class); if (focus != null) m.abandonAudioFocusRequest(focus); focus = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN).setAudioAttributes(how()).setOnAudioFocusChangeListener(this, clock).build(); m.requestAudioFocus(focus); }

    private void drop() { MediaPlayer x = p; p = null; if (x == null) return; x.setOnErrorListener(null); x.setOnCompletionListener(null); x.setOnPreparedListener(null); try { x.release(); } catch (RuntimeException ignored) { } }
    private void begin() {
        drop(); clock.removeCallbacks(late); state = "load"; if (!url.startsWith("https://")) { fallen(); return; } MediaPlayer x = p = new MediaPlayer(); x.setAudioAttributes(how()); x.setWakeMode(this, PowerManager.PARTIAL_WAKE_LOCK);
        x.setOnPreparedListener(q -> { if (p != q) return; clock.removeCallbacks(late); state = "play"; began = System.currentTimeMillis(); q.setVolume(loud, loud); q.start(); if (alarm != null) rise(); }); x.setOnErrorListener((q, w, e) -> { if (p == q) again(); return true; }); x.setOnCompletionListener(q -> { if (p == q) again(); });
        try { x.setDataSource(url); x.prepareAsync(); clock.postDelayed(late, WAIT); } catch (IOException | RuntimeException e) { again(); }
    }
    /** Silent, but the notification stays for a while to go on from. */
    private void pause() { if (alarm != null) { end(""); return; } clock.removeCallbacksAndMessages(null); drop(); if (focus != null) getSystemService(AudioManager.class).abandonAudioFocusRequest(focus); until = 0; state = "hold"; show(); clock.postDelayed(over, 15 * 60_000L); }
    /** The station before or after this one in the list that the page gave. */
    private void turn(int d) {
        int n = queue.length(); if (n == 0 || alarm != null) return; int i = -1; for (int k = 0; k < n; k++) { JSONObject o = queue.optJSONObject(k); if (o != null && url.equals(o.optString("url"))) i = k; } JSONObject o = queue.optJSONObject(((i < 0 ? 0 : i + d) % n + n) % n); if (o == null || !o.optString("url").startsWith("https://")) return;
        boolean was = "hold".equals(state); url = o.optString("url"); name = o.optString("name"); tries = 0; began = 0; clock.removeCallbacksAndMessages(null); drop(); if (was) { clock.postDelayed(over, 15 * 60_000L); } else { if (until > 0) clock.postDelayed(over, Math.max(1000, until - System.currentTimeMillis())); begin(); } show();
    }
    private void show() { try { getSystemService(NotificationManager.class).notify(ID, note()); } catch (SecurityException ignored) { } }
    /** The line broke or never came: a few more times, then the bell (alarm) or the end. */
    private void again() { clock.removeCallbacks(late); drop(); if (began > 0 && System.currentTimeMillis() - began > 60_000L) tries = 0; began = 0; if (++tries > (alarm != null ? 1 : 3)) { fallen(); return; } state = "load"; clock.postDelayed(this::begin, 1500L * tries); }
    private void fallen() { if (alarm == null) { end("fail"); return; } if (ring()) { state = "ring"; clock.postDelayed(over, 10 * 60_000L); rise(); } else end("fail"); }
    private boolean ring() {
        for (int t : new int[]{RingtoneManager.TYPE_ALARM, RingtoneManager.TYPE_RINGTONE, RingtoneManager.TYPE_NOTIFICATION}) { Uri u = RingtoneManager.getDefaultUri(t); if (u == null) continue; drop(); MediaPlayer x = p = new MediaPlayer(); try { x.setAudioAttributes(how()); x.setWakeMode(this, PowerManager.PARTIAL_WAKE_LOCK); x.setDataSource(this, u); x.setLooping(true); x.prepare(); x.setVolume(loud, loud); x.start(); return true; } catch (IOException | RuntimeException ignored) { } }
        drop(); return false;
    }
    private void rise() { if (loud >= 1 || p == null) return; loud = Math.min(1, loud + .03f); try { p.setVolume(loud, loud); } catch (IllegalStateException ignored) { } clock.postDelayed(this::rise, 1200); }
    private void end(String s) { clock.removeCallbacksAndMessages(null); drop(); state = s; stopSelf(); }

    @Override public void onAudioFocusChange(int f) {
        if (p == null) return; try {
            if (f == AudioManager.AUDIOFOCUS_LOSS) { if (alarm == null) end(""); } else if (f == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) p.setVolume(0, 0); else if (f == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK) p.setVolume(loud * .2f, loud * .2f); else if (f == AudioManager.AUDIOFOCUS_GAIN) p.setVolume(loud, loud);
        } catch (IllegalStateException ignored) { }
    }
    private static PendingIntent open(Context c) { return PendingIntent.getActivity(c, 76, new Intent(c, DiaryActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE); }
    private PendingIntent act(String a, int n) { return PendingIntent.getService(this, n, new Intent(this, Fm.class).setAction(a), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE); }
    private static void channels(Context c) {
        NotificationManager m = c.getSystemService(NotificationManager.class); m.createNotificationChannel(new NotificationChannel(CH, "रेडियो", NotificationManager.IMPORTANCE_LOW)); NotificationChannel b = new NotificationChannel(BELL, "रेडियोको अलार्म", NotificationManager.IMPORTANCE_HIGH); b.setSound(null, null); b.enableVibration(true); m.createNotificationChannel(b);
    }
    private Notification note() {
        channels(this); NotificationCompat.Builder n = new NotificationCompat.Builder(this, alarm != null ? BELL : CH).setSmallIcon(R.drawable.ic_news).setColor(0xFF2E7D32).setContentTitle(name.isEmpty() ? "रेडियो" : name).setContentText(alarm != null ? "उठ्ने समय भयो" : "hold".equals(state) ? "रोकिएको छ" : "रेडियो बज्दै छ").setOngoing(true).setShowWhen(alarm != null).setContentIntent(open(this)).setDeleteIntent(act(STOP, 77)).setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE).setVisibility(NotificationCompat.VISIBILITY_PUBLIC);
        if (alarm != null) n.addAction(0, "रोक्नुहोस्", act(STOP, 77)); else n.addAction(0, "अघिल्लो", act(PREV, 79)).addAction(0, "hold".equals(state) ? "बजाउनुहोस्" : "रोक्नुहोस्", act(FLIP, 80)).addAction(0, "अर्को", act(NEXT, 81));
        if (alarm != null) n.setCategory(NotificationCompat.CATEGORY_ALARM).setPriority(NotificationCompat.PRIORITY_HIGH).addAction(0, "१० मिनेटपछि", act(LATER, 78)); return n.build();
    }
    /** The phone did not let the radio start by itself: at least it is told. */
    private static void missed(Context c, String name) { channels(c); try { c.getSystemService(NotificationManager.class).notify(79, new NotificationCompat.Builder(c, BELL).setSmallIcon(R.drawable.ic_news).setColor(0xFF2E7D32).setContentTitle("उठ्ने समय भयो").setContentText(name + " सुन्न थिच्नुहोस्").setContentIntent(open(c)).setAutoCancel(true).setDefaults(Notification.DEFAULT_ALL).build()); } catch (SecurityException ignored) { } }
    @Override public void onDestroy() { clock.removeCallbacksAndMessages(null); drop(); if (focus != null) getSystemService(AudioManager.class).abandonAudioFocusRequest(focus); if (me == this) me = null; if (!"fail".equals(state)) state = ""; super.onDestroy(); }
}
