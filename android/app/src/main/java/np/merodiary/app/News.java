package np.merodiary.app;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/** Tells of friends' hearts, comments, requests and messages while the diary is closed. Only after the person turned it on;
 *  about every quarter of an hour the phone asks the diary's own server, and shows who did what, never what was written. */
public class News extends JobService {
    private static final int JOB = 81, ID = 81; private static final String CH = "news"; private static final long EVERY = 15 * 60_000L;
    static volatile boolean seen;   // the diary is in sight: it shows its own card
    private volatile Thread run;

    private static SharedPreferences box(Context c) { return c.getSharedPreferences("news", Context.MODE_PRIVATE); }

    static void set(Context c, JSONObject q) {
        String url = q.optString("url"), token = q.optString("token"); JobScheduler s = c.getSystemService(JobScheduler.class); NotificationManagerCompat.from(c).cancel(ID);
        if (!q.optBoolean("on") || !url.startsWith("https://") || token.isEmpty()) { box(c).edit().clear().apply(); s.cancel(JOB); return; }
        box(c).edit().putString("url", url).putString("token", token).putString("lang", "en".equals(q.optString("lang")) ? "en" : "ne").putLong("last", Math.max(box(c).getLong("last", 0), q.optLong("last"))).apply();
        for (JobInfo j : s.getAllPendingJobs()) if (j.getId() == JOB) return;
        s.schedule(new JobInfo.Builder(JOB, new ComponentName(c, News.class)).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPeriodic(EVERY).setPersisted(true).build());
    }

    @Override public boolean onStartJob(JobParameters p) {
        if (seen || !TripNote.allowed(this) || box(this).getString("token", "").isEmpty()) return false;
        run = new Thread(() -> { try { look(this); } catch (IOException | JSONException | RuntimeException ignored) { } jobFinished(p, false); }); run.start(); return true;
    }
    @Override public boolean onStopJob(JobParameters p) { if (run != null) run.interrupt(); return false; }

    private static void look(Context c) throws IOException, JSONException {
        SharedPreferences b = box(c); String url = b.getString("url", ""), token = b.getString("token", ""), lang = b.getString("lang", "ne"); long last = b.getLong("last", 0); if (!url.startsWith("https://")) return;
        HttpURLConnection h = (HttpURLConnection) new URL(url + "/api/news/brief?say=" + lang + "&since=" + last).openConnection(); JSONObject o;
        try {
            h.setInstanceFollowRedirects(false); h.setConnectTimeout(20000); h.setReadTimeout(20000); h.setRequestProperty("Authorization", "Bearer " + token); int code = h.getResponseCode();
            if (code == 401) { b.edit().clear().apply(); c.getSystemService(JobScheduler.class).cancel(JOB); return; } if (code != 200) return;
            ByteArrayOutputStream a = new ByteArrayOutputStream(); try (InputStream in = h.getInputStream()) { byte[] x = new byte[8192]; for (int r; (r = in.read(x)) > 0; ) { a.write(x, 0, r); if (a.size() > 200_000) return; } } o = new JSONObject(a.toString("UTF-8"));
        } finally { h.disconnect(); }
        JSONArray l = o.optJSONArray("lines"); if (!token.equals(b.getString("token", ""))) return; if (o.optLong("now") > last) b.edit().putLong("last", o.optLong("now")).apply(); if (l == null || l.length() == 0 || seen) return; show(c, o.optString("title"), l);
    }

    private static void show(Context c, String title, JSONArray l) {
        NotificationChannel ch = new NotificationChannel(CH, "साथीहरू", NotificationManager.IMPORTANCE_DEFAULT); ch.setLockscreenVisibility(NotificationCompat.VISIBILITY_PRIVATE); c.getSystemService(NotificationManager.class).createNotificationChannel(ch);
        PendingIntent go = PendingIntent.getActivity(c, 81, new Intent(c, DiaryActivity.class).putExtra("go", "news").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        NotificationCompat.InboxStyle all = new NotificationCompat.InboxStyle(); for (int i = 0; i < l.length(); i++) all.addLine(l.optString(i));
        NotificationCompat.Builder n = new NotificationCompat.Builder(c, CH).setSmallIcon(R.drawable.ic_news).setColor(0xFF2E7D32).setContentTitle(title).setContentText(l.optString(0)).setStyle(l.length() > 1 ? all : new NotificationCompat.BigTextStyle().bigText(l.optString(0))).setNumber(l.length()).setAutoCancel(true).setCategory(NotificationCompat.CATEGORY_SOCIAL).setVisibility(NotificationCompat.VISIBILITY_PRIVATE).setContentIntent(go);
        try { NotificationManagerCompat.from(c).notify(ID, n.build()); } catch (SecurityException ignored) { }
    }
}
