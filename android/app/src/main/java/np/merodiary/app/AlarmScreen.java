package np.merodiary.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.KeyguardManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Color;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.IOException;

/** The whole screen of an alarm, of the radio that wakes, and of a running trip, also over the locked phone. It shows alarm.html and hands over only what rings: nothing of the diary can be reached from here.
 *  The sound itself is played by {@link BellRing} and {@link Fm}; when they fall silent, this goes away too. Anything that opens the diary asks for the phone's lock first. */
public class AlarmScreen extends Activity {
    private static final String HOST = "alarm.merodiary.invalid";
    private final Handler h = new Handler(Looper.getMainLooper()); private volatile String kind = ""; private WebView web; private int silent;
    // a trip: how far since the diary last counted, how fast, how high
    private LocationManager gps; private volatile Location here; private volatile double more; private boolean listening;
    private final LocationListener walk = new LocationListener() {
        @Override public void onLocationChanged(Location l) { if (l.hasAccuracy() && l.getAccuracy() > 100) return; Location w = here; if (w != null) { double m = Track.metres(w.getLatitude(), w.getLongitude(), l.getLatitude(), l.getLongitude()); if (m < Math.max(20, l.getAccuracy())) { l.setLatitude(w.getLatitude()); l.setLongitude(w.getLongitude()); } else if (m < 300_000) more += m / 1000; } here = l; }
        @Override public void onStatusChanged(String p, int s, Bundle b) { }
        @Override public void onProviderEnabled(String p) { }
        @Override public void onProviderDisabled(String p) { }
    };

    static Intent of(Context c, String kind) { return new Intent(c, AlarmScreen.class).setAction("np.merodiary.app.SEE_" + kind).putExtra("kind", kind).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP); }
    static PendingIntent see(Context c, String kind) { return PendingIntent.getActivity(c, "fm".equals(kind) ? 121 : "trip".equals(kind) ? 122 : 120, of(c, kind), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE); }

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override protected void onCreate(Bundle old) {
        super.onCreate(old); take(getIntent()); if (isFinishing()) return;
        boolean trip = "trip".equals(kind); if (Build.VERSION.SDK_INT >= 27) { setShowWhenLocked(true); setTurnScreenOn(!trip); } else getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | (trip ? 0 : WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON));
        if (!trip) { getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); setVolumeControlStream(AudioManager.STREAM_ALARM); }
        try {
            web = new WebView(this); web.setBackgroundColor(Color.parseColor("#0c2014")); web.getSettings().setJavaScriptEnabled(true); web.getSettings().setAllowFileAccess(false); web.getSettings().setAllowContentAccess(false); web.getSettings().setTextZoom(100); web.setVerticalScrollBarEnabled(false); web.addJavascriptInterface(new Hands(), "MeroPhone");
            web.setWebViewClient(new WebViewClient() {
                @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return page(r.getUrl()); }
                @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; }
            });
            setContentView(web); web.loadUrl("https://" + HOST + "/alarm.html");
        } catch (RuntimeException e) { shut(); return; }      // no web view now: the buttons of the notification are still there
        h.postDelayed(this::watch, 3000);
    }
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); silent = 0; take(i); }
    private void take(Intent i) {
        String k = i == null ? null : i.getStringExtra("kind"); kind = k == null ? "" : k; if (!"trip".equals(kind)) return;
        // from the notification of an unlocked phone the diary itself opens; over the lock, or when asked for, this
        if (!i.getBooleanExtra("stay", false) && !locked()) { startActivity(new Intent(this, DiaryActivity.class).putExtra("trip", true).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP)); shut(); }
    }
    private boolean locked() { KeyguardManager k = getSystemService(KeyguardManager.class); return k != null && k.isKeyguardLocked(); }
    private void shut() { h.removeCallbacksAndMessages(null); if (!isFinishing()) finishAndRemoveTask(); }
    private boolean rings() { return "fm".equals(kind) ? Fm.waking() : "trip".equals(kind) ? TripNote.full(this) != null : BellRing.sounds(); }
    private void watch() { if (rings()) silent = 0; else if (++silent > 2) { shut(); return; } h.postDelayed(this::watch, 1000); }

    private WebResourceResponse page(Uri u) {
        String p = u.getPath() == null ? "" : u.getPath().replaceFirst("^/+", ""); if (!HOST.equals(u.getHost()) || p.contains("..") || !p.matches("alarm\\.html|alarm-screen\\.js|ui-fonts\\.css|fonts/[A-Za-z0-9_.-]+\\.woff2")) return new WebResourceResponse("text/plain", "utf-8", new ByteArrayInputStream(new byte[0]));
        String t = p.endsWith(".html") ? "text/html" : p.endsWith(".js") ? "text/javascript" : p.endsWith(".css") ? "text/css" : "font/woff2"; try { return new WebResourceResponse(t, p.endsWith(".woff2") ? null : "utf-8", getAssets().open("www/" + p)); } catch (IOException e) { return new WebResourceResponse("text/plain", "utf-8", new ByteArrayInputStream(new byte[0])); }
    }

    @SuppressLint("MissingPermission")
    private void listen(boolean on) {
        if (on == listening || on && !"trip".equals(kind)) return; if (gps == null) gps = getSystemService(LocationManager.class); if (gps == null) return; if (!on) { gps.removeUpdates(walk); listening = false; return; }
        if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) return; try { gps.requestLocationUpdates(LocationManager.GPS_PROVIDER, 2000, 0, walk, Looper.getMainLooper()); listening = true; } catch (SecurityException | IllegalArgumentException ignored) { }
    }
    @Override protected void onResume() { super.onResume(); listen(true); }
    @Override protected void onPause() { listen(false); super.onPause(); }
    @Override public void onConfigurationChanged(Configuration c) { super.onConfigurationChanged(c); }
    @Override protected void onDestroy() { h.removeCallbacksAndMessages(null); listen(false); if (web != null) { web.removeJavascriptInterface("MeroPhone"); web.destroy(); web = null; } super.onDestroy(); }

    /** What the page may ask. Called on a thread of the web view. */
    private final class Hands {
        @JavascriptInterface public String data() {
            JSONObject o = new JSONObject(); Context c = AlarmScreen.this; try {
                String k = kind; o.put("en", Bell.word(c, "np", "1").isEmpty()).put("day", Bell.day(c));
                if ("fm".equals(k)) { if (!Fm.waking()) return "{}"; AudioManager m = getSystemService(AudioManager.class); int most = m.getStreamMaxVolume(AudioManager.STREAM_ALARM); return o.put("k", "fm").put("title", Fm.title()).put("next", Fm.many(c) > 1).put("vol", most > 0 ? m.getStreamVolume(AudioManager.STREAM_ALARM) / (double) most : 1).toString(); }
                if ("trip".equals(k)) {
                    JSONObject f = TripNote.full(c); if (f == null) return "{}"; if (here == null && f.has("lat")) { Location l = new Location("diary"); l.setLatitude(f.optDouble("lat")); l.setLongitude(f.optDouble("lon")); more = TrackService.way(c, f.optLong("t"), l); here = l; }
                    Location l = here; JSONObject x = new JSONObject().put("start", f.optLong("start")).put("km", f.optDouble("km", 0) + more).put("next", f.optString("next")).put("nextOf", f.optString("nextOf")); if (l != null && l.hasAltitude()) x.put("alt", l.getAltitude()); else if (f.has("alt")) x.put("alt", f.optDouble("alt")); if (l != null && l.hasSpeed() && System.currentTimeMillis() - l.getTime() < 20_000) x.put("kmh", l.getSpeed() * 3.6);
                    return o.put("en", f.optBoolean("en")).put("k", "trip").put("id", f.optString("id")).put("title", f.optString("name")).put("hint", f.optString("hint")).put("x", x).toString();
                }
                JSONObject a = BellRing.ringing(); if (a == null) return "{}"; boolean hide = locked() && !Bell.word(c, "hide", "").isEmpty();
                return o.put("k", a.optBoolean("bday") ? "bday" : "bell").put("id", a.optString("id")).put("title", hide || a.optString("title").isEmpty() ? Bell.word(c, "secret", "सम्झाउने समय भयो") : a.optString("title")).put("note", hide ? "" : a.optString("note")).toString();
            } catch (JSONException e) { return "{}"; }
        }
        @JavascriptInterface public void act(String a, String v) { h.post(() -> did(a == null ? "" : a, v == null ? "" : v)); }
    }
    private void did(String a, String v) {
        boolean fm = "fm".equals(kind), trip = "trip".equals(kind);
        switch (a) {
            case "done": if (trip) { open("tend"); return; } if (fm) Fm.stop(this); else answer(true); shut(); return;
            case "later": if (fm) Fm.later(this); else if (!trip) answer(false); shut(); return;
            case "keep": if (fm) { Fm.keep(); shut(); } return;
            case "next": if (fm) Fm.skip(); return;
            case "vol": try { AudioManager m = getSystemService(AudioManager.class); int most = m.getStreamMaxVolume(AudioManager.STREAM_ALARM); m.setStreamVolume(AudioManager.STREAM_ALARM, Math.max(1, (int) Math.round(most * Math.max(0, Math.min(1, Double.parseDouble(v))))), 0); } catch (RuntimeException ignored) { } return;
            case "say": if (trip && !v.trim().isEmpty()) TripNote.said(this, v.trim()); return;
            case "write": answer(true); open("write"); return;
            case "photo": open("tphoto"); return;
            case "exp": open("exp"); return;
            case "shut": if (!rings()) shut(); return;
            default:
        }
    }
    private void answer(boolean done) { JSONObject a = BellRing.ringing(); if (a == null) { BellRing.stop(this); return; } Bell.answer(this, a.optString("id"), done, a.toString()); }
    /** The diary opens only after the phone is unlocked. */
    private void open(String where) {
        Intent i = new Intent(this, DiaryActivity.class).putExtra("go", where).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP); KeyguardManager k = getSystemService(KeyguardManager.class);
        if (k == null || !k.isKeyguardLocked()) { startActivity(i); shut(); return; }
        k.requestDismissKeyguard(this, new KeyguardManager.KeyguardDismissCallback() { @Override public void onDismissSucceeded() { startActivity(i); shut(); } });
    }
}
