package np.merodiary.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;

import java.util.Calendar;
import java.util.TimeZone;

/** The place kept every so often, when the person has turned that on: the phone wakes this for half a minute, one place is written, and it is over.
 *  Nothing runs in between, so there is no notification. While the diary is closed Android gives the place only if the person has chosen "Allow all the time". */
public class AutoPlace extends BroadcastReceiver {
    private static final long LOOK = 25_000L;
    static boolean always(Context c) { return Build.VERSION.SDK_INT < 29 ? TrackService.allowed(c) : c.checkSelfPermission(Manifest.permission.ACCESS_BACKGROUND_LOCATION) == PackageManager.PERMISSION_GRANTED; }
    private static PendingIntent wake(Context c) { return PendingIntent.getBroadcast(c, 74, new Intent(c, AutoPlace.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE); }
    static boolean wanted(Context c) { return TrackService.box(c).getBoolean("on", false) && !TrackService.trip(c); }
    static void off(Context c) { c.getSystemService(AlarmManager.class).cancel(wake(c)); }
    /** The next time: after `in` ms, or when the hours that were set begin. */
    static void plan(Context c, long in) {
        if (!wanted(c)) { off(c); return; } SharedPreferences b = TrackService.box(c); int f = b.getInt("from", 0), t = b.getInt("to", 0); long at = System.currentTimeMillis() + in; Calendar d = Calendar.getInstance(); d.setTimeInMillis(at);
        if (f != t && !Track.within(d.get(Calendar.HOUR_OF_DAY) * 60 + d.get(Calendar.MINUTE), f, t)) at = FmClock.next(at, f, new boolean[7], TimeZone.getDefault()) + 5000;
        c.getSystemService(AlarmManager.class).setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, wake(c));
    }
    private static long every(Context c) { return TrackService.box(c).getInt("every", 30) * 60_000L; }

    @SuppressLint("MissingPermission")
    @Override public void onReceive(Context context, Intent i) {
        Context c = context.getApplicationContext(); if (!wanted(c)) return;
        if (i.getAction() != null) { plan(c, 60_000L); return; }      // the phone was turned on, or the diary was renewed
        plan(c, every(c)); if (!TrackService.allowed(c)) return;
        long last = TrackService.box(c).getLong("last", 0), now = System.currentTimeMillis(); if (now - last < every(c) / 2 && now >= last) return;
        PendingResult wait = goAsync(); LocationManager m = c.getSystemService(LocationManager.class); Handler clock = new Handler(Looper.getMainLooper()); new Look(c, m, clock, wait).go();
    }

    private static final class Look implements LocationListener {
        private final Context c; private final LocationManager m; private final Handler clock; private final PendingResult wait; private Location best; private boolean over;
        Look(Context c, LocationManager m, Handler clock, PendingResult wait) { this.c = c; this.m = m; this.clock = clock; this.wait = wait; }
        @SuppressLint("MissingPermission") void go() { clock.postDelayed(this::end, LOOK); for (String p : new String[]{LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER}) try { if (m.getAllProviders().contains(p)) m.requestLocationUpdates(p, 0, 0, this, Looper.getMainLooper()); } catch (SecurityException | IllegalArgumentException ignored) { } }
        @Override public void onLocationChanged(Location l) { if (over || System.currentTimeMillis() - l.getTime() > 120_000L) return; if (best == null || TrackService.acc(l) < TrackService.acc(best)) best = l; if (TrackService.acc(l) <= 40) end(); }
        @SuppressLint("MissingPermission") private void end() {
            if (over) return; over = true; clock.removeCallbacksAndMessages(null); try { m.removeUpdates(this); } catch (SecurityException ignored) { }
            // nothing new was given: what another app has asked for a little while ago is as good
            if (best == null) for (String p : new String[]{LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER}) try { Location l = m.getLastKnownLocation(p); if (l != null && System.currentTimeMillis() - l.getTime() < every(c) / 2 && (best == null || l.getTime() > best.getTime())) best = l; } catch (SecurityException | IllegalArgumentException ignored) { }
            try { if (best != null && wanted(c)) { TrackService.arrived(c, best); TrackService.write(c, best, System.currentTimeMillis()); } } finally { wait.finish(); }
        }
        @Override public void onStatusChanged(String p, int s, Bundle b) { }
        @Override public void onProviderEnabled(String p) { }
        @Override public void onProviderDisabled(String p) { }
    }
}
