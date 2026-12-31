package np.merodiary.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.TimeZone;

/** Brings the radio on at the times the person has set, also while the diary is closed and after the phone was turned off and on. Only the soonest time is given to the phone; when it has rung, the one after it. */
public class FmBell extends BroadcastReceiver {
    static final String RING = "np.merodiary.app.FM_RING";
    static SharedPreferences box(Context c) { return c.getSharedPreferences("fm", Context.MODE_PRIVATE); }
    private static JSONArray list(Context c) { try { return new JSONArray(box(c).getString("list", "[]")); } catch (JSONException e) { return new JSONArray(); } }

    static void set(Context c, JSONArray l) { box(c).edit().putString("list", l == null ? "[]" : l.toString()).remove("fired").apply(); plan(c); }
    /** Ten minutes more. */
    static void later(Context c, JSONObject a) { try { box(c).edit().putString("later", new JSONObject(a.toString()).put("at", System.currentTimeMillis() + 10 * 60_000L).toString()).apply(); } catch (JSONException ignored) { } plan(c); }
    static JSONObject state(Context c) { JSONObject o = new JSONObject(); try { o.put("next", box(c).getLong("next", 0)).put("exact", exact(c)).put("fired", new JSONArray(box(c).getString("fired", "[]"))); } catch (JSONException ignored) { } return o; }
    private static boolean exact(Context c) { return Build.VERSION.SDK_INT < 31 || c.getSystemService(AlarmManager.class).canScheduleExactAlarms(); }

    static void plan(Context c) {
        long now = System.currentTimeMillis(), best = 0; JSONObject who = null; JSONArray l = list(c);
        for (int i = 0; i < l.length(); i++) {
            JSONObject a = l.optJSONObject(i); if (a == null || !a.optBoolean("on")) continue; boolean[] d = new boolean[7]; JSONArray q = a.optJSONArray("d"); for (int k = 0; q != null && k < 7; k++) d[k] = q.optInt(k) == 1;
            long t = FmClock.next(now, Math.max(0, Math.min(1439, a.optInt("t"))), d, TimeZone.getDefault()); if (t > 0 && (best == 0 || t < best)) { best = t; who = a; }
        }
        try { String s = box(c).getString("later", ""); if (!s.isEmpty()) { JSONObject a = new JSONObject(s); long t = a.optLong("at"); if (t > now && (best == 0 || t < best)) { best = t; who = a; } } } catch (JSONException ignored) { }
        AlarmManager m = c.getSystemService(AlarmManager.class); PendingIntent p = PendingIntent.getBroadcast(c, 90, new Intent(c, FmBell.class).setAction(RING), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE); m.cancel(p); box(c).edit().putLong("next", best).putString("who", who == null ? "" : who.toString()).apply(); if (who == null) return;
        PendingIntent see = PendingIntent.getActivity(c, 91, new Intent(c, DiaryActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        try { if (exact(c)) m.setAlarmClock(new AlarmManager.AlarmClockInfo(best, see), p); else m.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, best, p); } catch (SecurityException e) { m.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, best, p); }
    }

    @Override public void onReceive(Context c, Intent i) {
        if (!RING.equals(i.getAction())) { plan(c); return; }      // the phone was started, its clock or the app changed
        SharedPreferences b = box(c); JSONObject a; try { a = new JSONObject(b.getString("who", "")); } catch (JSONException e) { plan(c); return; }
        if (a.has("at")) b.edit().remove("later").apply();
        else { JSONArray q = a.optJSONArray("d"); boolean any = false; for (int k = 0; q != null && k < q.length(); k++) any |= q.optInt(k) == 1;
            if (!any) try { JSONArray l = list(c), f = new JSONArray(b.getString("fired", "[]")); for (int k = 0; k < l.length(); k++) if (a.optString("id").equals(l.getJSONObject(k).optString("id"))) l.getJSONObject(k).put("on", false); f.put(a.optString("id")); b.edit().putString("list", l.toString()).putString("fired", f.toString()).apply(); } catch (JSONException ignored) { } }
        Fm.wake(c, a); plan(c);
    }
}
