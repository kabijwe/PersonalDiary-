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
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;

import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;

import org.json.JSONException;
import org.json.JSONObject;

/** The sounds of ध्यान are played by the page itself. This keeps the diary awake while they sound with the phone locked, and shows the same kind of notification as the radio:
 *  what sounds, and buttons to pause, to add five minutes and to close. What is pressed there is told to the page, which alone stops or starts the sound. */
public class Calm extends Service implements AudioManager.OnAudioFocusChangeListener {
    interface Ear { void hear(String what); }
    private static final int ID = 78; private static final String CH = "dhyan", FLIP = "np.merodiary.app.CALM_FLIP", MORE = "np.merodiary.app.CALM_MORE", END = "np.merodiary.app.CALM_END"; private static final long MOST = 9 * 3600_000L, WAIT = 15 * 60_000L;
    private static volatile Calm me; static volatile Ear heard;
    private final Handler h = new Handler(Looper.getMainLooper()); private final Runnable over = () -> tell("calm.end"); private AudioFocusRequest focus; private PowerManager.WakeLock awake; private Keys keys; private JSONObject now = new JSONObject();

    /** A closed diary may not start a service anew, so one that runs is only told what changed. */
    static void on(Context c, JSONObject q) { Calm m = me; if (m != null) { m.h.post(() -> { if (me == m) { m.now = q; m.take(); } }); return; } c.startForegroundService(new Intent(c, Calm.class).putExtra("q", q.toString())); }
    /** Nothing sounds any more; the page knows it already. */
    static void off(Context c) { if (me != null) c.stopService(new Intent(c, Calm.class)); }

    @Override public IBinder onBind(Intent i) { return null; }
    @Override public void onCreate() { super.onCreate(); me = this; keys = new Keys(this, h, new Keys.Hands() { public void flip() { tell("calm.flip"); } public void turn(int d) { if (d > 0) tell("calm.more"); } public void stop() { tell("calm.end"); } }); }
    @Override public int onStartCommand(Intent i, int flags, int id) {
        String act = i == null ? END : i.getAction(); if (act != null) { tell(FLIP.equals(act) ? "calm.flip" : MORE.equals(act) ? "calm.more" : "calm.end"); return START_NOT_STICKY; }
        try { now = new JSONObject(String.valueOf(i.getStringExtra("q"))); } catch (JSONException e) { now = new JSONObject(); } take(); return START_NOT_STICKY;
    }
    private void take() {
        boolean held = now.optBoolean("held"); long ms = held ? WAIT : now.optLong("ms"); if (ms <= 0 || ms > MOST) ms = MOST;
        try { ServiceCompat.startForeground(this, ID, note(held), Build.VERSION.SDK_INT >= 29 ? ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK : 0); } catch (RuntimeException e) { stopSelf(); return; }
        keys.say(how(), now.optString("title"), !held); h.removeCallbacks(over); h.postDelayed(over, ms);
        if (awake == null) { awake = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "mero:calm"); awake.setReferenceCounted(false); } if (held) { if (awake.isHeld()) awake.release(); } else { awake.acquire(ms + 5000); listen(); }
    }
    private static AudioAttributes how() { return new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build(); }
    private void listen() { if (focus == null) focus = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN).setAudioAttributes(how()).setOnAudioFocusChangeListener(this, h).build(); getSystemService(AudioManager.class).requestAudioFocus(focus); }
    private PendingIntent act(String a, int n) { return PendingIntent.getService(this, n, new Intent(this, Calm.class).setAction(a), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE); }
    private Notification note(boolean held) {
        getSystemService(NotificationManager.class).createNotificationChannel(new NotificationChannel(CH, "ध्यान र राग", NotificationManager.IMPORTANCE_LOW)); long left = now.optLong("left");
        PendingIntent open = PendingIntent.getActivity(this, 85, new Intent(this, DiaryActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        NotificationCompat.Builder n = new NotificationCompat.Builder(this, CH).setSmallIcon(R.drawable.ic_news).setColor(0xFF2E7D32).setContentTitle(now.optString("title", "ध्यान")).setContentText(now.optString("text", "ध्यान बज्दै छ")).setOngoing(true).setOnlyAlertOnce(true).setContentIntent(open).setDeleteIntent(act(END, 88)).setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE).setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .addAction(0, held ? now.optString("go", "बजाउनुहोस्") : now.optString("stop", "रोक्नुहोस्"), act(FLIP, 86)).addAction(0, now.optString("more", "+ ५ मिनेट"), act(MORE, 87)).addAction(0, now.optString("end", "बन्द"), act(END, 88));
        if (!held && left > 0) n.setShowWhen(true).setWhen(System.currentTimeMillis() + left).setUsesChronometer(true).setChronometerCountDown(true); else n.setShowWhen(false); return n.build();      // the time that is left runs down in it
    }
    // a soft notification only makes it quieter; the phone does that by itself
    @Override public void onAudioFocusChange(int f) { if (now.optBoolean("held") && f != AudioManager.AUDIOFOCUS_GAIN) return; if (f == AudioManager.AUDIOFOCUS_LOSS) tell("calm"); else if (f == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) tell("calm.wait"); else if (f == AudioManager.AUDIOFOCUS_GAIN) tell("calm.go"); }
    private void tell(String w) { Ear e = heard; if (e != null) e.hear(w); if (e == null || "calm.end".equals(w)) stopSelf(); }
    @Override public void onTaskRemoved(Intent i) { stopSelf(); }
    @Override public void onDestroy() { h.removeCallbacksAndMessages(null); if (focus != null) getSystemService(AudioManager.class).abandonAudioFocusRequest(focus); focus = null; if (awake != null && awake.isHeld()) awake.release(); keys.end(); if (me == this) me = null; super.onDestroy(); }
}
