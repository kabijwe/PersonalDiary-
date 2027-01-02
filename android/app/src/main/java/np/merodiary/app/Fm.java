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
import android.os.HandlerThread;
import android.os.IBinder;
import android.os.PowerManager;

import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;

/** Plays a radio station while the diary is closed, always with a notification that stops it. As an alarm it begins softly, and when the station does not come, the phone's own bell rings instead.
 *  A live stream can hold up whoever opens, asks or closes its player, so the player lives on a thread of its own: the page only ever reads what was last written down here. */
public class Fm extends Service implements AudioManager.OnAudioFocusChangeListener {
    private static final int ID = 76; private static final String CH = "radio", BELL = "radio-bell", STOP = "np.merodiary.app.FM_STOP", LATER = "np.merodiary.app.FM_LATER", FLIP = "np.merodiary.app.FM_FLIP", NEXT = "np.merodiary.app.FM_NEXT", PREV = "np.merodiary.app.FM_PREV", BOX = "np.merodiary.app.FM_BOX"; private static final long WAIT = 25_000L;
    private static volatile Fm me; private static volatile String state = "";      // "", load, play, hold, ring, fail
    private static volatile JSONArray queue = new JSONArray();
    private HandlerThread room; private Handler clock; private Keys keys; private AudioFocusRequest focus;
    // read by the page from another thread
    private volatile String url = "", name = ""; private volatile JSONObject alarm; private volatile boolean pod; private volatile long until; private volatile int at, length;
    // only on the player's own thread
    private MediaPlayer p; private boolean ready; private int tries, from; private long began, since; private float loud = 1;
    private final Runnable over = () -> end(""), late = this::again;

    static boolean play(Context c, String url, String name, JSONArray q, boolean pod, int pos) { if (!url.startsWith("https://")) return false; if (q != null) { queue = q; if (q.length() > 0) FmBell.box(c).edit().putString("queue", q.toString()).apply(); } state = "load"; c.startForegroundService(new Intent(c, Fm.class).putExtra("url", url).putExtra("name", name).putExtra("pod", pod).putExtra("pos", pos)); return true; }
    static void wake(Context c, JSONObject a) { try { c.startForegroundService(new Intent(c, Fm.class).putExtra("alarm", a.toString())); } catch (RuntimeException e) { missed(c, a.optString("name")); } }
    static boolean on() { return me != null && ("play".equals(state) || "load".equals(state) || "ring".equals(state)); }
    /** On which volume it sounds: for the volume buttons while the diary is open. */
    static int stream() { Fm f = me; return f != null && f.alarm != null ? AudioManager.STREAM_ALARM : AudioManager.USE_DEFAULT_STREAM_TYPE; }
    /** It rings as an alarm now. */
    static boolean waking() { Fm f = me; return f != null && f.alarm != null && !state.isEmpty() && !"fail".equals(state); }
    /** The stations one may turn to: those of the last time the radio was opened, also after the phone slept. */
    static int many(Context c) { if (queue.length() == 0) try { queue = new JSONArray(FmBell.box(c).getString("queue", "[]")); } catch (JSONException ignored) { } return queue.length(); }
    static void skip() { Fm f = me; if (f != null) f.clock.post(() -> f.turn(1)); }
    /** One is awake: the alarm ends, the radio goes on as any other time. */
    static void keep() { Fm f = me; if (f != null) f.clock.post(() -> { if (f.alarm == null || me != f) return; f.alarm = null; f.loud = 1; f.until = 0; f.clock.removeCallbacksAndMessages(null); f.go(); }); }
    static String title() { Fm f = me; return f == null ? "" : f.name; }
    /** The button of the box on the home screen: plays the last station, or stops. */
    static PendingIntent box(Context c, JSONObject s) { return PendingIntent.getForegroundService(c, 82, new Intent(c, Fm.class).setAction(BOX).putExtra("url", s == null ? "" : s.optString("u")).putExtra("name", s == null ? "" : s.optString("n")), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE); }
    static void hold() { Fm f = me; if (f != null) f.clock.post(f::pause); }
    static void seek(int s) { Fm f = me; if (f != null) f.clock.post(() -> f.jump(s * 1000)); }
    static void stop(Context c) { state = ""; c.stopService(new Intent(c, Fm.class)); }
    static void later(Context c) { Fm f = me; JSONObject a = f == null ? null : f.alarm; if (a != null) FmBell.later(c, a); stop(c); }
    static void sleep(long ms) { Fm f = me; if (f != null) f.clock.post(() -> { f.clock.removeCallbacks(f.over); f.until = ms > 0 ? System.currentTimeMillis() + ms : 0; if (ms > 0) f.clock.postDelayed(f.over, ms); }); }
    static JSONObject now() { JSONObject o = new JSONObject(); Fm f = me; try { o.put("state", state); if (f != null) o.put("url", f.url).put("name", f.name).put("until", f.until).put("alarm", f.alarm != null).put("pod", f.pod).put("pos", f.at / 1000).put("dur", f.length / 1000); } catch (JSONException ignored) { } return o; }
    /** Seconds heard since the page last asked: [{d: day, u: url, n: name, pod, s: seconds}]. */
    static JSONArray heard(Context c) { android.content.SharedPreferences b = FmBell.box(c); String s; synchronized (Fm.class) { s = b.getString("heard", "[]"); b.edit().remove("heard").apply(); } try { return new JSONArray(s); } catch (JSONException e) { return new JSONArray(); } }

    @Override public IBinder onBind(Intent i) { return null; }
    @Override public void onCreate() { super.onCreate(); room = new HandlerThread("fm"); room.start(); clock = new Handler(room.getLooper()); me = this;
        keys = new Keys(this, clock, new Keys.Hands() { public void flip() { if ("hold".equals(state)) go(); else pause(); } public void turn(int d) { Fm.this.turn(d); } public void stop() { end(""); } }); }
    @Override public int onStartCommand(Intent i, int flags, int id) {
        String act = i == null ? STOP : i.getAction(); if (LATER.equals(act) && alarm != null) FmBell.later(this, alarm); if (STOP.equals(act) || LATER.equals(act)) { state = ""; stopSelf(); return START_NOT_STICKY; }
        if (FLIP.equals(act)) { clock.post(() -> { if ("hold".equals(state)) go(); else pause(); }); return START_NOT_STICKY; } if (NEXT.equals(act) || PREV.equals(act)) { clock.post(() -> turn(NEXT.equals(act) ? 1 : -1)); return START_NOT_STICKY; }
        if (BOX.equals(act) && (on() || "hold".equals(state) && !url.isEmpty())) {      // already here: stop, or go on
            try { ServiceCompat.startForeground(this, ID, note(name, alarm != null, !on()), Build.VERSION.SDK_INT >= 29 ? ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK : 0); } catch (RuntimeException ignored) { } if (on()) { state = ""; stopSelf(); } else clock.post(this::go); return START_NOT_STICKY; }
        JSONObject bell = null; String a = i.getStringExtra("alarm"), u = i.getStringExtra("url"), n = i.getStringExtra("name"); if (a != null) try { bell = new JSONObject(a); u = bell.optString("url"); n = bell.optString("name"); } catch (JSONException ignored) { }
        final String to = u == null ? "" : u, title = n == null ? "" : n; final JSONObject ring = bell; final boolean show = i.getBooleanExtra("pod", false); final int pos = i.getIntExtra("pos", 0) * 1000;
        try { ServiceCompat.startForeground(this, ID, note(title, ring != null, false), Build.VERSION.SDK_INT >= 29 ? ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK : 0); } catch (RuntimeException e) { if (ring != null) missed(this, title); state = "fail"; stopSelf(); return START_NOT_STICKY; }
        if (ring != null && News.seen) try { startActivity(AlarmScreen.of(this, "fm")); } catch (RuntimeException ignored) { }      // the phone is in use, with the diary open
        alarm = ring; if (ring != null) name = title;      // at once: its screen may already be asking
        state = "load"; seen(); clock.post(() -> {
            drop(); clock.removeCallbacksAndMessages(null); alarm = ring; url = to; name = title; pod = show; from = pos; at = pos; length = 0; tries = 0; began = 0; loud = ring != null ? .06f : 1; long mins = ring == null ? 0 : ring.optInt("len", 60); if (ring != null && mins <= 0) mins = 180;
            keys.say(how(), name, true); until = mins > 0 ? System.currentTimeMillis() + mins * 60_000L : 0; if (mins > 0) clock.postDelayed(over, mins * 60_000L); clock.post(tick); listen(); begin();
        }); return START_NOT_STICKY;
    }
    // once a second: how far it is, and how long it has been heard
    private int beats; private final Runnable tick = new Runnable() { @Override public void run() { clock.removeCallbacks(this); if (pod && ready && p != null) at = spot(); if (++beats % 10 == 0) count(); clock.postDelayed(this, 1000); } };
    private void count() {
        long t = System.currentTimeMillis(), s = since > 0 ? (t - since) / 1000 : 0; if (s < 1) return; since = t; String d = new java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.US).format(new java.util.Date(t)); android.content.SharedPreferences b = FmBell.box(this);
        synchronized (Fm.class) { try { JSONArray l = new JSONArray(b.getString("heard", "[]")); JSONObject o = null; for (int i = 0; i < l.length(); i++) if (url.equals(l.getJSONObject(i).optString("u")) && d.equals(l.getJSONObject(i).optString("d"))) o = l.getJSONObject(i); if (o == null) { if (l.length() > 200) return; l.put(o = new JSONObject().put("u", url).put("d", d).put("n", name).put("pod", pod)); } o.put("s", o.optLong("s") + s); b.edit().putString("heard", l.toString()).apply(); } catch (JSONException ignored) { } }
    }
    private AudioAttributes how() { return new AudioAttributes.Builder().setUsage(alarm != null ? AudioAttributes.USAGE_ALARM : AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build(); }
    private void quiet() { if (focus != null) getSystemService(AudioManager.class).abandonAudioFocusRequest(focus); focus = null; }
    private void listen() { quiet(); focus = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN).setAudioAttributes(how()).setOnAudioFocusChangeListener(this, clock).build(); getSystemService(AudioManager.class).requestAudioFocus(focus); }

    private int spot() { try { return p != null && ready ? p.getCurrentPosition() : from; } catch (IllegalStateException e) { return from; } }
    private void jump(int ms) { if (!pod) return; from = at = Math.max(0, ms); try { if (p != null && ready) p.seekTo(from, MediaPlayer.SEEK_CLOSEST); } catch (IllegalStateException ignored) { } }
    /** Letting go of a stream may take seconds; nobody waits for it. */
    private void drop() {
        count(); since = 0; if (pod) from = spot(); ready = false; MediaPlayer x = p; p = null; if (x == null) return; x.setOnErrorListener(null); x.setOnCompletionListener(null); x.setOnPreparedListener(null); try { x.setVolume(0, 0); } catch (IllegalStateException ignored) { }
        new Thread(() -> { try { x.release(); } catch (RuntimeException ignored) { } }, "fm-release").start();
    }
    private void begin() {
        if (me != this) return;
        drop(); clock.removeCallbacks(late); state = "load"; if (!url.startsWith("https://")) { fallen(); return; } MediaPlayer x = p = new MediaPlayer(); x.setAudioAttributes(how()); x.setWakeMode(this, PowerManager.PARTIAL_WAKE_LOCK);
        x.setOnPreparedListener(q -> { if (p != q || me != this) return; clock.removeCallbacks(late); state = "play"; began = System.currentTimeMillis(); ready = true; q.setVolume(loud, loud); if (pod) { length = Math.max(0, q.getDuration()); if (from > 5000 && from < length - 10_000) q.seekTo(from, MediaPlayer.SEEK_CLOSEST); } q.start(); since = began; if (alarm != null) rise(); });
        x.setOnErrorListener((q, w, e) -> { if (p == q) again(); return true; }); x.setOnCompletionListener(q -> { if (p != q) return; if (pod) { from = at = 0; end(""); } else again(); });
        try { x.setDataSource(url); x.prepareAsync(); clock.postDelayed(late, WAIT); } catch (IOException | RuntimeException e) { again(); }
    }
    private void go() { tries = 0; clock.removeCallbacks(over); clock.post(tick); listen(); begin(); show(); }
    /** Silent, but the notification stays for a while to go on from. */
    private void pause() { if (alarm != null) { end(""); return; } if ("hold".equals(state)) return; drop(); clock.removeCallbacksAndMessages(null); if (pod) at = from; quiet(); until = 0; state = "hold"; show(); clock.postDelayed(over, 15 * 60_000L); }
    /** The station before or after this one in the list that the page gave; in a podcast some seconds back or on. */
    private void turn(int d) {
        if (pod) { jump(spot() + (d > 0 ? 30_000 : -15_000)); return; }
        JSONArray l = queue; int n = l.length(); if (n == 0) return; int i = -1; for (int k = 0; k < n; k++) { JSONObject o = l.optJSONObject(k); if (o != null && url.equals(o.optString("url"))) i = k; } JSONObject o = l.optJSONObject(((i < 0 ? 0 : i + d) % n + n) % n); if (o == null || !o.optString("url").startsWith("https://")) return;
        boolean was = "hold".equals(state); drop(); clock.removeCallbacks(late); url = o.optString("url"); name = o.optString("name"); tries = 0; began = 0; if (!was) begin(); show();
    }
    private void seen() { clock.postDelayed(() -> { try { DayWidget.draw(getApplicationContext()); } catch (RuntimeException ignored) { } }, 300); }
    private void show() { seen(); keys.say(how(), name, !"hold".equals(state)); try { getSystemService(NotificationManager.class).notify(ID, note(name, alarm != null, "hold".equals(state))); } catch (SecurityException ignored) { } }
    /** The line broke or never came: a few more times, then the bell (alarm) or the end. */
    private void again() { if (me != this) return; clock.removeCallbacks(late); long b = began; drop(); if (b > 0 && System.currentTimeMillis() - b > 60_000L) tries = 0; began = 0; if (++tries > (alarm != null ? 1 : 3)) { fallen(); return; } state = "load"; clock.postDelayed(once, 1500L * tries); }
    private final Runnable once = () -> { if ("load".equals(state)) begin(); };
    private void fallen() { if (alarm == null) { end("fail"); return; } if (ring()) { state = "ring"; clock.postDelayed(over, 10 * 60_000L); rise(); } else end("fail"); }
    private boolean ring() {
        for (int t : new int[]{RingtoneManager.TYPE_ALARM, RingtoneManager.TYPE_RINGTONE, RingtoneManager.TYPE_NOTIFICATION}) { Uri u = RingtoneManager.getDefaultUri(t); if (u == null) continue; drop(); MediaPlayer x = p = new MediaPlayer(); try { x.setAudioAttributes(how()); x.setWakeMode(this, PowerManager.PARTIAL_WAKE_LOCK); x.setDataSource(this, u); x.setLooping(true); x.prepare(); x.setVolume(loud, loud); x.start(); return true; } catch (IOException | RuntimeException ignored) { } }
        drop(); return false;
    }
    private void rise() { if (loud >= 1 || p == null) return; loud = Math.min(1, loud + .03f); try { p.setVolume(loud, loud); } catch (IllegalStateException ignored) { } clock.postDelayed(this::rise, 1200); }
    private void end(String s) { if (me != this) return; drop(); clock.removeCallbacksAndMessages(null); quiet(); state = s; stopSelf(); }

    @Override public void onAudioFocusChange(int f) {
        if (p == null) return; try {
            if (f == AudioManager.AUDIOFOCUS_LOSS) { if (alarm == null) pause(); } else if (f == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) p.setVolume(0, 0); else if (f == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK) p.setVolume(loud * .2f, loud * .2f); else if (f == AudioManager.AUDIOFOCUS_GAIN) p.setVolume(loud, loud);
        } catch (IllegalStateException ignored) { }
    }
    private static PendingIntent open(Context c) { return PendingIntent.getActivity(c, 76, new Intent(c, DiaryActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE); }
    private PendingIntent act(String a, int n) { return PendingIntent.getService(this, n, new Intent(this, Fm.class).setAction(a), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE); }
    private static void channels(Context c) {
        NotificationManager m = c.getSystemService(NotificationManager.class); m.createNotificationChannel(new NotificationChannel(CH, "रेडियो", NotificationManager.IMPORTANCE_LOW)); NotificationChannel b = new NotificationChannel(BELL, "रेडियोको अलार्म", NotificationManager.IMPORTANCE_HIGH); b.setSound(null, null); b.enableVibration(true); m.createNotificationChannel(b);
    }
    private Notification note(String name, boolean alarm, boolean held) {
        channels(this); NotificationCompat.Builder n = new NotificationCompat.Builder(this, alarm ? BELL : CH).setSmallIcon(R.drawable.ic_news).setColor(0xFF2E7D32).setContentTitle(name.isEmpty() ? "रेडियो" : name).setContentText(alarm ? "उठ्ने समय भयो" : held ? "रोकिएको छ" : "रेडियो बज्दै छ").setOngoing(true).setShowWhen(alarm).setContentIntent(open(this)).setDeleteIntent(act(STOP, 77)).setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE).setVisibility(NotificationCompat.VISIBILITY_PUBLIC);
        if (alarm) n.addAction(0, "रोक्नुहोस्", act(STOP, 77)); else n.addAction(0, "अघिल्लो", act(PREV, 79)).addAction(0, held ? "बजाउनुहोस्" : "रोक्नुहोस्", act(FLIP, 80)).addAction(0, "अर्को", act(NEXT, 81));
        if (alarm) n.setContentIntent(AlarmScreen.see(this, "fm")).setFullScreenIntent(AlarmScreen.see(this, "fm"), true).setCategory(NotificationCompat.CATEGORY_ALARM).setPriority(NotificationCompat.PRIORITY_MAX).addAction(0, "१० मिनेटपछि", act(LATER, 78)); return n.build();
    }
    /** The phone did not let the radio start by itself: at least it is told. */
    private static void missed(Context c, String name) { channels(c); try { c.getSystemService(NotificationManager.class).notify(79, new NotificationCompat.Builder(c, BELL).setSmallIcon(R.drawable.ic_news).setColor(0xFF2E7D32).setContentTitle("उठ्ने समय भयो").setContentText(name + " सुन्न थिच्नुहोस्").setContentIntent(open(c)).setAutoCancel(true).setDefaults(Notification.DEFAULT_ALL).build()); } catch (SecurityException ignored) { } }
    @Override public void onDestroy() { if (me == this) me = null; if (!"fail".equals(state)) state = ""; try { DayWidget.draw(getApplicationContext()); } catch (RuntimeException ignored) { } clock.post(() -> { drop(); clock.removeCallbacksAndMessages(null); quiet(); keys.end(); room.quitSafely(); }); super.onDestroy(); }
}
