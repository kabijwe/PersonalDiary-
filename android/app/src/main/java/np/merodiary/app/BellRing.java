package np.merodiary.app;

import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;

import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.IOException;

/** Plays the ringtone of a reminder, softly at first, for three minutes at most; or the short bell of the hour, once. */
public class BellRing extends Service {
    private static final int ID = 97; private static final long MOST = 3 * 60_000L;
    private static volatile BellRing me; private final Handler h = new Handler(Looper.getMainLooper());
    private MediaPlayer p; private JSONObject now; private boolean once; private float loud; private Keys keys;
    private final Runnable over = () -> end(true);

    static void ring(Context c, JSONObject a) { try { c.startForegroundService(new Intent(c, BellRing.class).putExtra("item", a.toString())); } catch (RuntimeException e) { Bell.tell(c, a, false); } }
    static void hour(Context c, JSONObject q) { if (me != null && !me.once) return; try { c.startForegroundService(new Intent(c, BellRing.class).putExtra("hour", q.toString())); } catch (RuntimeException ignored) { } }
    /** One round of a sound, to listen to it while choosing. */
    static void taste(Context c, String tone) { try { c.startForegroundService(new Intent(c, BellRing.class).putExtra("hour", new JSONObject().put("tone", tone).put("taste", true).toString())); } catch (RuntimeException | JSONException ignored) { } }
    static void stop(Context c) { c.stopService(new Intent(c, BellRing.class)); }
    static void hush(Context c) { BellRing b = me; if (b != null && b.once) stop(c); }

    @Override public IBinder onBind(Intent i) { return null; }
    @Override public void onCreate() { super.onCreate(); me = this; }
    @Override public int onStartCommand(Intent i, int flags, int id) {
        JSONObject a = null, q = null; try { if (i != null && i.hasExtra("item")) a = new JSONObject(i.getStringExtra("item")); else if (i != null && i.hasExtra("hour")) q = new JSONObject(i.getStringExtra("hour")); } catch (JSONException ignored) { }
        JSONObject was = now; boolean wasOnce = once; once = a == null; now = a != null ? a : q == null ? new JSONObject() : q; String text = now.optString("text"); Bell.channels(this);
        NotificationCompat.Builder n = a != null ? Bell.note(this, Bell.LOUD, a).setOngoing(true).setCategory(NotificationCompat.CATEGORY_ALARM).setPriority(NotificationCompat.PRIORITY_MAX) : new NotificationCompat.Builder(this, Bell.HOUR).setSmallIcon(R.drawable.ic_bell).setColor(0xFF2E7D32).setContentTitle(now.optBoolean("taste") || text.isEmpty() ? Bell.word(this, "hour", "हरेक घण्टाको घण्टी") : text).setContentIntent(Bell.open(this));
        try { ServiceCompat.startForeground(this, ID, n.setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE).build(), Build.VERSION.SDK_INT >= 29 ? ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK : 0); } catch (RuntimeException e) { if (a != null) Bell.tell(this, a, false); stopSelf(); return START_NOT_STICKY; }
        if (i == null) { stopSelf(); return START_NOT_STICKY; }
        if (was != null && !wasOnce && a != null && !was.optString("id").equals(a.optString("id"))) Bell.tell(this, was, true);      // two at once: the first stays as a notice
        h.removeCallbacksAndMessages(null); drop(); loud = a != null ? .12f : 1; if (!play(now.optString("tone")) && a == null) { end(false); return START_NOT_STICKY; } if (a != null) { if (keys == null) keys = new Keys(this, h, new Keys.Hands() { public void flip() { } public void turn(int d) { } public void stop() { BellRing.this.end(true); } }); keys.say(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build(), text, true); rise(); if (Bell.buzz(this)) shake(); h.postDelayed(over, MOST); } else h.postDelayed(over, 45_000L);
        return START_NOT_STICKY;
    }

    private boolean play(String tone) {
        File f = Bell.tone(this, tone); AudioAttributes how = new AudioAttributes.Builder().setUsage(once && !now.optBoolean("taste") ? AudioAttributes.USAGE_NOTIFICATION : AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build();
        if (f != null && f.length() > 0) { MediaPlayer x = p = new MediaPlayer(); try { x.setDataSource(f.getPath()); start(x, how); return true; } catch (IOException | RuntimeException e) { drop(); } }
        if (once) return false;
        for (int t : new int[]{RingtoneManager.TYPE_ALARM, RingtoneManager.TYPE_RINGTONE, RingtoneManager.TYPE_NOTIFICATION}) { Uri u = RingtoneManager.getDefaultUri(t); if (u == null) continue; MediaPlayer x = p = new MediaPlayer(); try { x.setDataSource(this, u); start(x, how); return true; } catch (IOException | RuntimeException e) { drop(); } }
        return false;
    }
    private void start(MediaPlayer x, AudioAttributes how) throws IOException { x.setAudioAttributes(how); x.setWakeMode(this, PowerManager.PARTIAL_WAKE_LOCK); x.setLooping(!once); x.setOnCompletionListener(q -> end(false)); x.prepare(); x.setVolume(loud, loud); x.start(); }
    private void rise() { if (p == null || loud >= 1) return; loud = Math.min(1, loud + .05f); try { p.setVolume(loud, loud); } catch (IllegalStateException ignored) { } h.postDelayed(this::rise, 1000); }
    private void shake() { Vibrator v = getSystemService(Vibrator.class); if (v != null && v.hasVibrator()) v.vibrate(VibrationEffect.createWaveform(new long[]{0, 600, 500, 600, 1100}, 0), new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build()); }
    private void drop() { MediaPlayer x = p; p = null; if (x != null) { try { x.release(); } catch (RuntimeException ignored) { } } Vibrator v = getSystemService(Vibrator.class); if (v != null) v.cancel(); }
    /** Nobody answered: it falls silent and stays as a notice. The words of an hour stay to be read. */
    private void end(boolean late) {
        h.removeCallbacksAndMessages(null); drop(); if (!once && now != null && late) Bell.tell(this, now, true);
        boolean stay = once && now != null && !now.optString("text").isEmpty() && !now.optBoolean("taste"); stopForeground(stay ? STOP_FOREGROUND_DETACH : STOP_FOREGROUND_REMOVE); stopSelf();
    }
    static boolean sounds() { BellRing b = me; return b != null && !b.once; }
    @Override public void onDestroy() { h.removeCallbacksAndMessages(null); drop(); if (keys != null) keys.end(); if (me == this) me = null; super.onDestroy(); }
}
