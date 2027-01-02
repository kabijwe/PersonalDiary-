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

/** The sounds of ध्यान are played by the page itself. This only keeps the diary awake while they sound with the phone locked, shows that they do, and stops them when a call or another sound begins. */
public class Calm extends Service implements AudioManager.OnAudioFocusChangeListener {
    private static final int ID = 78; private static final String CH = "calm", STOP = "np.merodiary.app.CALM_STOP"; private static final long MOST = 9 * 3600_000L;
    private static volatile Calm me; static Runnable heard;
    private final Handler h = new Handler(Looper.getMainLooper()); private final Runnable over = this::end; private AudioFocusRequest focus; private PowerManager.WakeLock awake;

    static void on(Context c, String title, String text, String stop, long ms) { c.startForegroundService(new Intent(c, Calm.class).putExtra("title", title).putExtra("text", text).putExtra("stop", stop).putExtra("ms", ms)); }
    /** Nothing sounds any more; the page knows it already. */
    static void off(Context c) { if (me != null) c.stopService(new Intent(c, Calm.class)); }
    static boolean sounds() { return me != null; }

    @Override public IBinder onBind(Intent i) { return null; }
    @Override public void onCreate() { super.onCreate(); me = this; }
    @Override public int onStartCommand(Intent i, int flags, int id) {
        if (i == null || STOP.equals(i.getAction())) { end(); return START_NOT_STICKY; }
        NotificationManager m = getSystemService(NotificationManager.class); if (m.getNotificationChannel(CH) == null) { NotificationChannel c = new NotificationChannel(CH, "ध्यान", NotificationManager.IMPORTANCE_LOW); c.setSound(null, null); m.createNotificationChannel(c); }
        String stop = i.getStringExtra("stop"); PendingIntent no = PendingIntent.getService(this, 84, new Intent(this, Calm.class).setAction(STOP), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE), open = PendingIntent.getActivity(this, 85, new Intent(this, DiaryActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification n = new NotificationCompat.Builder(this, CH).setSmallIcon(R.drawable.ic_bell).setColor(0xFF2E7D32).setContentTitle(i.getStringExtra("title")).setContentText(i.getStringExtra("text")).setOngoing(true).setSilent(true).setContentIntent(open).addAction(0, stop == null ? "रोक्नुहोस्" : stop, no).setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE).build();
        try { ServiceCompat.startForeground(this, ID, n, Build.VERSION.SDK_INT >= 29 ? ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK : 0); } catch (RuntimeException e) { stopSelf(); return START_NOT_STICKY; }
        long ms = i.getLongExtra("ms", 0); if (ms <= 0 || ms > MOST) ms = MOST; h.removeCallbacks(over); h.postDelayed(over, ms);
        if (awake == null) awake = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "mero:calm"); awake.setReferenceCounted(false); awake.acquire(ms + 5000);
        if (focus == null) { focus = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN).setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build()).setOnAudioFocusChangeListener(this, h).build(); getSystemService(AudioManager.class).requestAudioFocus(focus); }
        return START_NOT_STICKY;
    }
    // a soft notification only makes it quieter; the phone does that by itself
    @Override public void onAudioFocusChange(int f) { if (f == AudioManager.AUDIOFOCUS_LOSS || f == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) end(); }
    private void end() { Runnable r = heard; if (r != null) r.run(); stopSelf(); }
    @Override public void onTaskRemoved(Intent i) { stopSelf(); }
    @Override public void onDestroy() { h.removeCallbacksAndMessages(null); if (focus != null) getSystemService(AudioManager.class).abandonAudioFocusRequest(focus); focus = null; if (awake != null && awake.isHeld()) awake.release(); if (me == this) me = null; super.onDestroy(); }
}
