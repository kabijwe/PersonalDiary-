package np.merodiary.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.provider.Settings;
import android.speech.RecognizerIntent;
import android.util.Base64;
import android.view.View;
import android.webkit.GeolocationPermissions;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;

import androidx.activity.ComponentActivity;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.core.content.FileProvider;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** The diary's pages, carried inside the app, on an address only this app answers. The page can ask for what is listed in ask(); other addresses cannot. */
public class DiaryActivity extends ComponentActivity {
    static final String HOST = "appassets.androidplatform.net", ORIGIN = "https://" + HOST;
    private interface Then { void run(Map<String, Boolean> ok); }

    private WebView web, printer; private FrameLayout root;
    private final ExecutorService work = Executors.newSingleThreadExecutor();
    private final Map<String, File> files = new HashMap<>();
    private ActivityResultLauncher<String[]> asker; private ActivityResultLauncher<Intent> picker, saver, hearer, toner; private Heard spoken; private interface Heard { void run(String text); } private boolean trip, rec; private String go = ""; private Steps steps;
    private final java.util.ArrayDeque<Runnable> line = new java.util.ArrayDeque<>();   // Android asks one question at a time: the next waits here
    private Then then; private ValueCallback<Uri[]> chosen; private Uri shot; private Runnable1 saved;
    private interface Runnable1 { void run(Uri to); }

    @SuppressLint("SetJavaScriptEnabled")
    @Override protected void onCreate(Bundle old) {
        super.onCreate(null);
        asker = registerForActivityResult(new ActivityResultContracts.RequestMultiplePermissions(), r -> { Then t = then; then = null; if (t != null) t.run(r); Runnable n = line.poll(); if (n != null) n.run(); });
        picker = registerForActivityResult(new ActivityResultContracts.StartActivityForResult(), r -> picked(r.getResultCode(), r.getData()));
        saver = registerForActivityResult(new ActivityResultContracts.StartActivityForResult(), r -> { Runnable1 s = saved; saved = null; if (s != null) s.run(r.getResultCode() == RESULT_OK && r.getData() != null ? r.getData().getData() : null); });
        toner = registerForActivityResult(new ActivityResultContracts.StartActivityForResult(), r -> { Tone t = toned; toned = null; if (t != null) t.run(r.getResultCode() == RESULT_OK && r.getData() != null ? r.getData().<Uri>getParcelableExtra(android.media.RingtoneManager.EXTRA_RINGTONE_PICKED_URI) : null); });
        hearer = registerForActivityResult(new ActivityResultContracts.StartActivityForResult(), r -> { Heard h = spoken; spoken = null; List<String> l = r.getResultCode() == RESULT_OK && r.getData() != null ? r.getData().getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS) : null; if (h != null) h.run(l == null || l.isEmpty() ? "" : l.get(0)); });
        if (old == null) gave(getIntent()); trip = old == null && getIntent().getBooleanExtra("trip", false); rec = old == null && getIntent().getBooleanExtra("rec", false); go = old == null ? goOf(getIntent()) : ""; steps = new Steps(this); TrackService.fresh = () -> runOnUiThread(() -> tell("track.new")); Calm.heard = w -> runOnUiThread(() -> tell(w)); Bell.heard = () -> runOnUiThread(() -> tell("bell")); Bell.rang = () -> runOnUiThread(() -> tell("bell.rang")); DayWidget.touched = () -> runOnUiThread(() -> tell("home.mood")); TripNote.heard = () -> runOnUiThread(() -> tell("trip.notes"));
        root = new FrameLayout(this); root.setBackgroundColor(Color.parseColor("#080b10")); setContentView(root);
        ViewCompat.setOnApplyWindowInsetsListener(root, (v, i) -> { Insets b = i.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout() | WindowInsetsCompat.Type.ime()); v.setPadding(b.left, b.top, b.right, b.bottom); return WindowInsetsCompat.CONSUMED; });
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) { @Override public void handleOnBackPressed() { if (web == null) finish(); else if (web.canGoBack()) web.goBack(); else web.evaluateJavascript("window.MeroNative&&MeroNative.back?(MeroNative.back(),1):0", v -> { if (!"1".equals(v)) finish(); }); } });
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER) || !WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) { TextView t = new TextView(this); t.setText("Play Store मा “Android System WebView” र Chrome अपडेट गरेर फेरि खोल्नुहोस्।"); t.setTextColor(Color.WHITE); t.setTextSize(18); t.setPadding(60, 160, 60, 60); root.addView(t); return; }
        work.execute(() -> wipe(new File(getCacheDir(), "out")));
        start();
    }

    @SuppressLint({"SetJavaScriptEnabled", "RequiresFeature"})
    private void start() {
        web = new WebView(this); web.setBackgroundColor(Color.parseColor("#080b10")); root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        WebSettings s = web.getSettings(); s.setUserAgentString(s.getUserAgentString() + " MeroDiary/" + BuildConfig.VERSION_NAME + " (+https://kabijwe.github.io/PersonalDiary-/; kabijwe@gmail.com)");   // the free map and weather services ask apps to say who they are
        s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setMediaPlaybackRequiresUserGesture(false); s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW); s.setTextZoom(100); s.setGeolocationEnabled(true);
        Set<String> only = Collections.singleton(ORIGIN);
        WebViewCompat.addWebMessageListener(web, "MeroPort", only, (v, m, from, main, reply) -> { if (main && ORIGIN.equals(from.toString()) && m.getData() != null) ask(m.getData(), reply); });
        try (InputStream in = getAssets().open("native.js")) { WebViewCompat.addDocumentStartJavaScript(web, new String(all(in), StandardCharsets.UTF_8), only); } catch (IOException e) { throw new IllegalStateException(e); }
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return HOST.equals(r.getUrl().getHost()) ? page(r.getUrl()) : null; }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { if (!r.isForMainFrame() || HOST.equals(r.getUrl().getHost())) return false; outside(r.getUrl()); return true; }
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { root.removeView(v); v.destroy(); web = null; start(); return true; }   // the phone ran out of memory: open again, everything saved is still there
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onGeolocationPermissionsShowPrompt(String o, GeolocationPermissions.Callback c) { boolean own = Uri.parse(o).getHost() != null && HOST.equals(Uri.parse(o).getHost()); if (!own) { c.invoke(o, false, false); return; } need(r -> c.invoke(o, has(Manifest.permission.ACCESS_COARSE_LOCATION) || has(Manifest.permission.ACCESS_FINE_LOCATION), false), Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION); }
            @Override public void onPermissionRequest(PermissionRequest q) { runOnUiThread(() -> media(q)); }
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) { if (chosen != null) chosen.onReceiveValue(null); chosen = cb; choose(p); return true; }
        });
        web.loadUrl(ORIGIN + "/index.html" + (rec ? "?rec=1" : trip ? "?trip=1" : go.isEmpty() ? "" : "?go=" + go)); trip = false; rec = false; go = "";
    }
    // a bank message the person shared, or marked and sent here: kept only until the page takes it
    private static String given = "";
    private static boolean gave(Intent i) {
        if (i == null || (i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return false; String a = i.getAction(); CharSequence t = Intent.ACTION_SEND.equals(a) ? i.getCharSequenceExtra(Intent.EXTRA_TEXT) : Intent.ACTION_PROCESS_TEXT.equals(a) ? i.getCharSequenceExtra(Intent.EXTRA_PROCESS_TEXT) : null;
        if (t == null || t.length() == 0) return false; given = SmsParser.cut(t.toString(), 100000); return true;
    }
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); if (gave(i)) { tell("text.in"); return; } if (i.getBooleanExtra("trip", false)) tell("trip.open"); if (i.getBooleanExtra("rec", false)) tell("track.rec"); String g = goOf(i); if (!g.isEmpty()) tell("home." + g); }
    private static String goOf(Intent i) { String g = i.getStringExtra("go"); return g != null && g.matches("exp|txt|write|trip|mind|baro|compass|news|kam|bani|money|patro|paila|radio|feed|tphoto|tend") ? g : ""; }
    // a trip that Android had stopped recording goes on as soon as the diary is in sight again
    @Override protected void onStart() { super.onStart(); News.seen = true; steps.listen(); if (AutoPlace.wanted(this)) { stopService(new Intent(this, TrackService.class)); AutoPlace.plan(this, 3000); } else if (TrackService.box(this).getBoolean("on", false) && TrackService.allowed(this)) try { startForegroundService(new Intent(this, TrackService.class)); } catch (IllegalStateException ignored) { } }
    @Override protected void onStop() {
        News.seen = false;
        steps.stop(); super.onStop();
        if (away()) { hide(); Face.wear(getApplicationContext()); }   // really left, not only gone to choose a photo or answer a question
    }
    /* The cover over the diary while it is away: put on when it is really left, taken off by the page itself (auth.js) once the lock, if one is due, is drawn.
       Only for a diary that has an owner; the page says so each time. */
    private boolean owned = true; private PenCover cover; private long left; private boolean slow; private final Runnable bare = () -> { if (cover != null) { root.removeView(cover); cover = null; } };
    private org.json.JSONObject letter;      // how the letter of the name is written (name-pen.js)
    private int back = Color.parseColor("#080b10"), main = Color.parseColor("#4caf50");      // the colours of the theme, told by the page
    private void hide() { if (!owned || cover != null || root == null) return; cover = new PenCover(this, back, main, letter); left = android.os.SystemClock.elapsedRealtime(); root.addView(cover, new FrameLayout.LayoutParams(-1, -1)); }
    private boolean away() { return then == null && chosen == null && saved == null && spoken == null && toned == null && !isChangingConfigurations(); }
    // the phone takes its small picture for the list of open apps as the diary goes: it may not hold a page
    @Override protected void onPause() { super.onPause(); if (Build.VERSION.SDK_INT < 33 && owned && away()) getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE); }
    /** A radio or a bell that came on as an alarm sounds on the alarm's own volume: that is what the buttons change then, also here. */
    @Override public boolean dispatchKeyEvent(android.view.KeyEvent e) { int k = e.getKeyCode(); if (k == android.view.KeyEvent.KEYCODE_VOLUME_UP || k == android.view.KeyEvent.KEYCODE_VOLUME_DOWN) setVolumeControlStream(BellRing.sounds() ? android.media.AudioManager.STREAM_ALARM : Fm.stream()); return super.dispatchKeyEvent(e); }
    @Override protected void onResume() { super.onResume(); getWindow().clearFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE); if (Build.VERSION.SDK_INT >= 33) setRecentsScreenshotEnabled(!owned); if (cover != null) { slow = android.os.SystemClock.elapsedRealtime() - left > 30_000; if (slow) cover.begin(); root.removeCallbacks(bare); root.postDelayed(bare, 8000); } }   // a page that no longer answers is not covered for ever
    private void tell(String what) { if (web != null) web.evaluateJavascript("window.MeroNativeEvent&&MeroNativeEvent('" + what + "')", null); }

    // ── the pages ──
    private WebResourceResponse page(Uri u) {
        String p = u.getPath() == null ? "" : u.getPath().replaceFirst("^/+", "");
        if (p.startsWith("api/")) return answer(503, "Service Unavailable", "application/json", "{\"error\":\"यो एप अझै अनलाइन सर्भरसँग जोडिएको छैन।\"}");
        if (p.isEmpty()) p = "index.html"; if (p.contains("..")) return answer(404, "Not Found", "text/plain", "");
        String e = p.substring(p.lastIndexOf('.') + 1), t = "html".equals(e) ? "text/html" : "js".equals(e) ? "text/javascript" : "css".equals(e) ? "text/css" : "svg".equals(e) ? "image/svg+xml" : "woff2".equals(e) ? "font/woff2" : "webmanifest".equals(e) ? "application/manifest+json" : "png".equals(e) ? "image/png" : "application/octet-stream";
        try { return new WebResourceResponse(t, t.startsWith("image/png") || t.startsWith("font") ? null : "utf-8", 200, "OK", Collections.singletonMap("Cache-Control", "no-cache"), getAssets().open("www/" + p)); } catch (IOException x) { return answer(404, "Not Found", "text/plain", ""); }
    }
    private static WebResourceResponse answer(int code, String why, String type, String body) { return new WebResourceResponse(type, "utf-8", code, why, Collections.emptyMap(), new ByteArrayInputStream(body.getBytes(StandardCharsets.UTF_8))); }
    private void outside(Uri u) {
        String s = u.getScheme() == null ? "" : u.getScheme(); if (!s.matches("https?|tel|mailto|geo|sms|smsto")) return;
        try { startActivity(new Intent("tel".equals(s) ? Intent.ACTION_DIAL : Intent.ACTION_VIEW, u)); } catch (ActivityNotFoundException ignored) { }
    }

    // ── permissions: asked only when a feature is used ──
    private boolean has(String p) { return checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED; }
    private void need(Then t, String... ps) { List<String> no = new ArrayList<>(); for (String p : ps) if (!has(p)) no.add(p); if (no.isEmpty()) { t.run(Collections.emptyMap()); return; } if (then != null) { line.add(() -> need(t, ps)); return; } then = t; asker.launch(no.toArray(new String[0])); }
    private void media(PermissionRequest q) {
        if (!HOST.equals(q.getOrigin().getHost())) { q.deny(); return; }
        Map<String, String> m = new HashMap<>(); for (String r : q.getResources()) { if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r)) m.put(r, Manifest.permission.RECORD_AUDIO); if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r)) m.put(r, Manifest.permission.CAMERA); }
        need(x -> { List<String> yes = new ArrayList<>(); m.forEach((r, p) -> { if (has(p)) yes.add(r); }); if (yes.isEmpty()) q.deny(); else q.grant(yes.toArray(new String[0])); }, m.values().toArray(new String[0]));
    }

    // ── choosing a file or taking a photo ──
    private void choose(WebChromeClient.FileChooserParams p) {
        String type = p.getAcceptTypes().length > 0 && !p.getAcceptTypes()[0].isEmpty() ? p.getAcceptTypes()[0] : "*/*"; boolean video = type.startsWith("video");
        if (p.isCaptureEnabled() && (video || type.startsWith("image"))) { need(r -> { if (has(Manifest.permission.CAMERA)) shoot(video); else pickedNone(); }, Manifest.permission.CAMERA); return; }
        // files kept by name (.json, .txt) are not known by kind on every phone, so there everything is shown
        List<String> l = new ArrayList<>(); boolean any = false; for (String x : p.getAcceptTypes()) for (String y : x.split(",")) { y = y.trim(); if (y.startsWith(".") || y.contains("json")) any = true; else if (!y.isEmpty()) l.add(y); }
        String[] kinds = any || l.isEmpty() ? new String[]{"*/*"} : l.toArray(new String[0]);
        Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(kinds.length == 1 ? kinds[0] : "*/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.getMode() == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE);
        if (kinds.length > 1) i.putExtra(Intent.EXTRA_MIME_TYPES, kinds);
        shot = null; go(i);
    }
    private void shoot(boolean video) {
        try { File f = fresh(video ? "video.mp4" : "photo.jpg"); shot = FileProvider.getUriForFile(this, getPackageName() + ".files", f); } catch (IOException e) { pickedNone(); return; }
        Intent i = new Intent(video ? MediaStore.ACTION_VIDEO_CAPTURE : MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, shot).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION); i.setClipData(ClipData.newRawUri("", shot)); go(i);
    }
    private void go(Intent i) { try { picker.launch(i); } catch (ActivityNotFoundException e) { pickedNone(); } }
    private void pickedNone() { picked(RESULT_CANCELED, null); }
    private void picked(int code, Intent d) {
        ValueCallback<Uri[]> cb = chosen; chosen = null; Uri own = shot; shot = null; if (cb == null) return; if (code != RESULT_OK) { cb.onReceiveValue(null); return; }
        List<Uri> l = new ArrayList<>(); if (own != null) l.add(own); else if (d != null && d.getClipData() != null) for (int i = 0; i < d.getClipData().getItemCount(); i++) l.add(d.getClipData().getItemAt(i).getUri()); else if (d != null && d.getData() != null) l.add(d.getData());
        l.removeIf(u -> !"content".equals(u.getScheme())); cb.onReceiveValue(l.isEmpty() ? null : l.toArray(new Uri[0]));
    }

    // ── what the page may ask ──
    private void ask(String text, JavaScriptReplyProxy reply) {
        final JSONObject q; final int id; try { q = new JSONObject(text); id = q.getInt("id"); } catch (JSONException e) { return; }
        String op = q.optString("op");
        switch (op) {
            case "sms.state": ok(reply, id, smsState()); break;
            case "sms.allow":
                if (!SmsInbox.built(this)) { ok(reply, id, smsState()); break; }
                boolean could = shouldShowRequestPermissionRationale(Manifest.permission.READ_SMS); SharedPreferences sp = getSharedPreferences("app", MODE_PRIVATE); boolean before = sp.getBoolean("askedSms", false); sp.edit().putBoolean("askedSms", true).apply();
                need(r -> { JSONObject o = smsState(); try { o.put("blocked", !SmsInbox.allowed(this) && !shouldShowRequestPermissionRationale(Manifest.permission.READ_SMS) && (before || could || r.isEmpty())); } catch (JSONException ignored) { } ok(reply, id, o); }, Manifest.permission.READ_SMS); break;
            case "sms.senders": case "sms.scan":
                if (!SmsInbox.allowed(this)) { no(reply, id, "SMS हेर्ने अनुमति छैन।", "NotAllowedError"); break; }
                work.execute(() -> { try {
                    List<SmsParser.Msg> all = SmsInbox.read(this, Math.max(0, q.optInt("days", 90))); if (op.endsWith("senders")) { ok(reply, id, SmsParser.senders(all)); return; }
                    Set<String> want = new HashSet<>(); JSONArray a = q.optJSONArray("senders"); for (int i = 0; a != null && i < a.length(); i++) want.add(a.getString(i)); ok(reply, id, SmsParser.scan(all, want));
                } catch (Exception e) { no(reply, id, "SMS पढ्न सकिएन।", "Error"); } }); break;
            case "trip.show": TripNote.show(this, q); ok(reply, id, TripNote.allowed(this)); break;
            case "trip.screen": startActivity(AlarmScreen.of(this, "trip").putExtra("stay", true)); ok(reply, id, true); break;
            case "full.state": ok(reply, id, Build.VERSION.SDK_INT < 34 || getSystemService(android.app.NotificationManager.class).canUseFullScreenIntent()); break;
            case "full.ask": try { if (Build.VERSION.SDK_INT >= 34) startActivity(new Intent("android.settings.MANAGE_APP_USE_FULL_SCREEN_INTENT", Uri.parse("package:" + getPackageName()))); ok(reply, id, true); } catch (ActivityNotFoundException e) { ok(reply, id, false); } break;
            case "trip.hide": TripNote.hide(this); ok(reply, id, true); break;
            case "fm.play": ok(reply, id, Fm.play(this, q.optString("url"), q.optString("name"), q.optJSONArray("q"), q.optBoolean("pod"), q.optInt("pos"))); break;
            case "calm.on": try { Calm.on(this, q); ok(reply, id, true); } catch (RuntimeException e) { ok(reply, id, false); } break;
            case "calm.off": Calm.off(this); ok(reply, id, true); break;
            case "phone.font": ok(reply, id, (double) getResources().getConfiguration().fontScale); break;
            case "fm.seek": Fm.seek(q.optInt("s")); ok(reply, id, true); break;
            case "fm.heard": ok(reply, id, Fm.heard(this)); break;
            case "fm.pause": Fm.hold(); ok(reply, id, true); break;
            case "fm.stop": Fm.stop(this); ok(reply, id, true); break;
            case "fm.later": Fm.later(this); ok(reply, id, true); break;
            case "fm.state": ok(reply, id, Fm.now()); break;
            case "fm.sleep": Fm.sleep(Math.max(0, Math.min(12 * 3600_000L, q.optLong("ms")))); ok(reply, id, true); break;
            case "torch.state": ok(reply, id, lampState()); break;
            case "torch.set": ok(reply, id, lamp(q.optBoolean("on"), q.optDouble("v", 1))); break;
            case "screen.light": { final float l = (float) q.optDouble("v", -1); runOnUiThread(() -> { android.view.WindowManager.LayoutParams p = getWindow().getAttributes(); p.screenBrightness = l < 0 ? -1f : Math.max(.01f, Math.min(1f, l)); getWindow().setAttributes(p); }); ok(reply, id, true); break; }
            case "pic.get": new Thread(() -> picture(q, id, reply)).start(); break;
            case "note.show": TrackService.note(this, q.optString("id"), q.optString("title"), q.optString("body")); ok(reply, id, true); break;
            case "bell.set": work.execute(() -> { Bell.set(this, q); ok(reply, id, true); }); break;
            case "bell.take": ok(reply, id, Bell.take(this)); break;
            case "bell.has": ok(reply, id, Bell.has(this, q.optString("tone"), q.optString("v"))); break;
            case "bell.tone": work.execute(() -> { try { File f; synchronized (files) { f = files.remove(q.optString("file")); } ok(reply, id, f != null && Bell.keep(this, q.optString("tone"), q.optString("v"), f)); if (f != null) f.delete(); } catch (IOException e) { no(reply, id, "tone", "Error"); } }); break;
            case "bell.pick": tonePick(id, reply); break;
            case "bell.try": BellRing.taste(this, q.optString("tone")); ok(reply, id, true); break;
            case "bell.hush": BellRing.hush(this); ok(reply, id, true); break;
            case "bell.stop": BellRing.stop(this); ok(reply, id, true); break;
            case "buzz.wave": ok(reply, id, wave(q)); break;
            case "buzz.stop": { android.os.Vibrator v = getSystemService(android.os.Vibrator.class); if (v != null) v.cancel(); ok(reply, id, true); break; }
            case "home.pin": ok(reply, id, DayWidget.pin(this, q.optString("kind"))); break;
            case "fm.alarms": if (q.has("list")) FmBell.set(this, q.optJSONArray("list")); ok(reply, id, FmBell.state(this)); break;
            case "live.start": ok(reply, id, Live.start(this, q)); break;
            case "live.stop": Live.stop(this); ok(reply, id, true); break;
            case "news.set": News.set(this, q); ok(reply, id, true); break;
            case "news.state": ok(reply, id, TripNote.allowed(this)); break;
            case "trip.take": ok(reply, id, TripNote.take(this)); break;
            case "trip.allow": if (Build.VERSION.SDK_INT < 33) { ok(reply, id, TripNote.allowed(this)); break; } need(r -> ok(reply, id, TripNote.allowed(this)), Manifest.permission.POST_NOTIFICATIONS); break;
            case "track.start": need(r -> { if (!TrackService.allowed(this)) { no(reply, id, "लोकेसन अनुमति छैन।", "NotAllowedError"); return; } try { TrackService.start(this, q); ok(reply, id, TrackService.state(this)); } catch (IllegalStateException e) { no(reply, id, "track", "Error"); } }, TrackService.allowed(this) ? new String[0] : new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}); break;
            case "track.always": if (Build.VERSION.SDK_INT < 29 || AutoPlace.always(this)) { ok(reply, id, true); break; } need(r -> { if (!TrackService.allowed(this)) { ok(reply, id, false); return; } need(q2 -> ok(reply, id, AutoPlace.always(this)), Manifest.permission.ACCESS_BACKGROUND_LOCATION); }, Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION); break;
            case "track.stop": TrackService.stop(this); ok(reply, id, TrackService.state(this)); break;
            case "track.status": ok(reply, id, TrackService.state(this)); break;
            case "track.points": work.execute(() -> { try { ok(reply, id, TrackService.points(this, q.optLong("since"))); } catch (Exception e) { no(reply, id, "track", "Error"); } }); break;
            case "track.arrive": TrackService.box(this).edit().putString("arrive", String.valueOf(q.optJSONArray("list") == null ? new JSONArray() : q.optJSONArray("list"))).apply(); ok(reply, id, true); break;
            case "phone.pressure": Phone.pressure(this, v -> ok(reply, id, v)); break;
            case "phone.all": Phone.all(this, v -> ok(reply, id, v)); break;
            case "steps.state": ok(reply, id, stepState()); break;
            case "steps.allow": need(r -> { if (Steps.allowed(this)) { Steps.want(this); steps.stop(); steps.listen(); } ok(reply, id, stepState()); }, Build.VERSION.SDK_INT >= 29 ? new String[]{Manifest.permission.ACTIVITY_RECOGNITION} : new String[0]); break;
            case "update.look": new Thread(() -> { try { ok(reply, id, Fresh.look()); } catch (Exception e) { no(reply, id, "net", "NetworkError"); } }).start(); break;
            case "update.get": new Thread(() -> { try { String r = Fresh.bring(this, p -> runOnUiThread(() -> { if (web != null) web.evaluateJavascript("dispatchEvent(new CustomEvent('mero:update',{detail:" + p + "}))", null); }));
                runOnUiThread(() -> { try { if ("ready".equals(r)) startActivity(Fresh.install(this)); if ("ask".equals(r)) startActivity(Fresh.allow(this)); ok(reply, id, r); } catch (ActivityNotFoundException e) { no(reply, id, "install", "NotSupportedError"); } }); } catch (Exception e) { no(reply, id, "net", "NetworkError"); } }).start(); break;
            case "wipe": ok(reply, id, true); web.postDelayed(() -> getSystemService(android.app.ActivityManager.class).clearApplicationUserData(), 400); break;   // the person asked, twice, for everything to go
            case "icon.state": ok(reply, id, Face.state(this)); break;
            case "icon.set": ok(reply, id, Face.want(this, q.optString("name"))); break;
            case "icon.pin": ok(reply, id, Face.pin(this, q.optString("png"), q.optString("label"))); break;
            case "home.set": DayWidget.set(this, q); ok(reply, id, true); break;
            case "home.take": ok(reply, id, DayWidget.take(this)); break;
            case "voice":   // the phone's own listener; the diary gets only the words
                if (spoken != null) { no(reply, id, "voice", "AbortError"); break; } spoken = t -> ok(reply, id, t); String lang = "en-US".equals(q.optString("lang")) ? "en-US" : "ne-NP";
                try { hearer.launch(new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM).putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang).putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, lang)); } catch (ActivityNotFoundException e) { spoken = null; no(reply, id, "voice", "NotSupportedError"); } break;
            case "bio.state": { JSONObject o = new JSONObject(); try { o.put("has", bio()); } catch (JSONException ignored) { } ok(reply, id, o); break; }
            case "veil": owned = q.optBoolean("on", true); back = PenCover.colour(q.optString("b"), back); main = PenCover.colour(q.optString("c"), main); letter = q.optJSONObject("p"); if (Build.VERSION.SDK_INT >= 33) setRecentsScreenshotEnabled(!owned); root.removeCallbacks(bare); long rest = cover != null && slow ? cover.left() : 0; if (rest > 0) root.postDelayed(bare, rest); else bare.run(); ok(reply, id, true); break;
            case "bio.ask": finger(q, id, reply); break;
            case "settings": startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getPackageName(), null))); ok(reply, id, true); break;
            case "file.part": work.execute(() -> part(q, id, reply)); break;
            case "text.take": { String t = given; given = ""; ok(reply, id, t); break; }
            case "file.save": save(q, id, reply); break;
            case "file.down": work.execute(() -> down(q, id, reply)); break;
            case "clip": getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("Mero Diary", q.optString("text"))); ok(reply, id, true); break;
            case "share": share(q, id, reply); break;
            case "print": print(q, id, reply); break;
            case "open": outside(Uri.parse(q.optString("url"))); ok(reply, id, true); break;
            case "exit": ok(reply, id, true); finish(); break;
            default: no(reply, id, "?", "NotSupportedError");
        }
    }
    // ── fingerprint or face: the phone asks and answers yes or no, the print itself never reaches the diary ──
    private boolean bio() {
        if (Build.VERSION.SDK_INT < 28) return false;
        if (Build.VERSION.SDK_INT >= 30) return getSystemService(android.hardware.biometrics.BiometricManager.class).canAuthenticate(android.hardware.biometrics.BiometricManager.Authenticators.BIOMETRIC_STRONG) == android.hardware.biometrics.BiometricManager.BIOMETRIC_SUCCESS;
        if (Build.VERSION.SDK_INT == 29) return getSystemService(android.hardware.biometrics.BiometricManager.class).canAuthenticate() == android.hardware.biometrics.BiometricManager.BIOMETRIC_SUCCESS;
        android.hardware.fingerprint.FingerprintManager f = getSystemService(android.hardware.fingerprint.FingerprintManager.class); return f != null && f.isHardwareDetected() && f.hasEnrolledFingerprints();
    }
    private void finger(JSONObject q, int id, JavaScriptReplyProxy reply) {
        if (Build.VERSION.SDK_INT < 28 || !bio()) { no(reply, id, "bio", "NotSupportedError"); return; }
        runOnUiThread(() -> {
            android.hardware.biometrics.BiometricPrompt.Builder b = new android.hardware.biometrics.BiometricPrompt.Builder(this).setTitle(q.optString("title", "Mero Diary")).setNegativeButton(q.optString("cancel", "रद्द"), getMainExecutor(), (d, w) -> no(reply, id, "bio", "NotAllowedError"));
            if (Build.VERSION.SDK_INT >= 30) b.setAllowedAuthenticators(android.hardware.biometrics.BiometricManager.Authenticators.BIOMETRIC_STRONG);
            b.build().authenticate(new android.os.CancellationSignal(), getMainExecutor(), new android.hardware.biometrics.BiometricPrompt.AuthenticationCallback() {
                @Override public void onAuthenticationSucceeded(android.hardware.biometrics.BiometricPrompt.AuthenticationResult r) { ok(reply, id, true); }
                @Override public void onAuthenticationError(int code, CharSequence why) { no(reply, id, "bio", "NotAllowedError"); }
            });
        });
    }
    // ── the lamp of the camera; from Android 13 some phones let its strength be chosen ──
    private boolean lit;
    private String lampId() { try { android.hardware.camera2.CameraManager m = getSystemService(android.hardware.camera2.CameraManager.class); for (String c : m.getCameraIdList()) { android.hardware.camera2.CameraCharacteristics k = m.getCameraCharacteristics(c); Integer side = k.get(android.hardware.camera2.CameraCharacteristics.LENS_FACING); if (Boolean.TRUE.equals(k.get(android.hardware.camera2.CameraCharacteristics.FLASH_INFO_AVAILABLE)) && side != null && side == android.hardware.camera2.CameraCharacteristics.LENS_FACING_BACK) return c; } } catch (android.hardware.camera2.CameraAccessException | RuntimeException ignored) { } return null; }
    private int lampLevels(String c) { if (Build.VERSION.SDK_INT < 33 || c == null) return 1; try { Integer n = getSystemService(android.hardware.camera2.CameraManager.class).getCameraCharacteristics(c).get(android.hardware.camera2.CameraCharacteristics.FLASH_INFO_STRENGTH_MAXIMUM_LEVEL); return n == null ? 1 : Math.max(1, n); } catch (android.hardware.camera2.CameraAccessException | RuntimeException e) { return 1; } }
    private JSONObject lampState() { String c = lampId(); try { return new JSONObject().put("has", c != null).put("levels", lampLevels(c)); } catch (JSONException e) { throw new IllegalStateException(e); } }
    private boolean lamp(boolean on, double v) {
        String c = lampId(); if (c == null) return false; android.hardware.camera2.CameraManager m = getSystemService(android.hardware.camera2.CameraManager.class); int n = lampLevels(c);
        try { if (!on) { if (lit) m.setTorchMode(c, false); } else if (Build.VERSION.SDK_INT >= 33 && n > 1) m.turnOnTorchWithStrengthLevel(c, Math.max(1, Math.min(n, (int) Math.round(v * n)))); else m.setTorchMode(c, true); lit = on; return true; } catch (android.hardware.camera2.CameraAccessException | RuntimeException e) { return false; }
    }
    // ── a hum whose strength rises and falls with the breath ──
    private boolean wave(JSONObject q) {
        android.os.Vibrator v = getSystemService(android.os.Vibrator.class); JSONArray t = q.optJSONArray("t"), a = q.optJSONArray("a"); if (v == null || !v.hasVibrator() || !v.hasAmplitudeControl() || t == null || a == null || t.length() == 0 || t.length() != a.length() || t.length() > 800) return false;
        long[] time = new long[t.length()]; int[] force = new int[t.length()]; for (int i = 0; i < time.length; i++) { time[i] = Math.max(10, Math.min(2000, t.optLong(i))); force[i] = Math.max(0, Math.min(255, a.optInt(i))); }
        try { v.cancel(); v.vibrate(android.os.VibrationEffect.createWaveform(time, force, -1)); return true; } catch (RuntimeException e) { return false; }
    }
    // ── a picture of the person's own site, for bringing its posts: pictures only, over https, never an address inside a house or office ──
    private void picture(JSONObject q, int id, JavaScriptReplyProxy reply) {
        java.net.HttpURLConnection h = null; try {
            java.net.URL u = new java.net.URL(q.optString("url")); for (int hop = 0; ; hop++) {
                if (hop > 3 || !"https".equals(u.getProtocol())) throw new IOException("address"); for (java.net.InetAddress a : java.net.InetAddress.getAllByName(u.getHost())) if (a.isAnyLocalAddress() || a.isLoopbackAddress() || a.isLinkLocalAddress() || a.isSiteLocalAddress()) throw new IOException("address");
                h = (java.net.HttpURLConnection) u.openConnection(); h.setInstanceFollowRedirects(false); h.setConnectTimeout(15000); h.setReadTimeout(20000); int c = h.getResponseCode(); if (c >= 300 && c < 400 && h.getHeaderField("Location") != null) { u = new java.net.URL(u, h.getHeaderField("Location")); h.disconnect(); continue; } if (c != 200) throw new IOException("code"); break; }
            String t = h.getContentType() == null ? "" : h.getContentType().split(";")[0].trim().toLowerCase(java.util.Locale.US); if (!t.matches("image/(jpeg|png|webp|gif)")) throw new IOException("kind");
            ByteArrayOutputStream o = new ByteArrayOutputStream(); try (InputStream in = h.getInputStream()) { byte[] b = new byte[32768]; for (int r; (r = in.read(b)) > 0; ) { o.write(b, 0, r); if (o.size() > 12_000_000) throw new IOException("large"); } }
            ok(reply, id, new JSONObject().put("type", t).put("data", Base64.encodeToString(o.toByteArray(), Base64.NO_WRAP)));
        } catch (IOException | JSONException | RuntimeException e) { no(reply, id, "picture", "NetworkError"); } finally { if (h != null) h.disconnect(); }
    }
    // ── a ringtone that is already on the phone: copied, so that it can be played at any hour ──
    private interface Tone { void run(Uri u); } private Tone toned;
    private void tonePick(int id, JavaScriptReplyProxy reply) {
        if (toned != null) { no(reply, id, "busy", "Error"); return; }
        toned = u -> { if (u == null) { ok(reply, id, new JSONObject()); return; } work.execute(() -> { try { InputStream in = getContentResolver().openInputStream(u); if (in == null || !Bell.keep(this, "phone", "1", in)) throw new IOException("none"); android.media.Ringtone r = android.media.RingtoneManager.getRingtone(this, u); String n = r == null ? "" : r.getTitle(this); ok(reply, id, new JSONObject().put("name", n == null || n.isEmpty() ? "रिङटोन" : SmsParser.cut(n, 60))); } catch (IOException | RuntimeException | JSONException e) { no(reply, id, "tone", "NotReadableError"); } }); };
        Intent i = new Intent(android.media.RingtoneManager.ACTION_RINGTONE_PICKER).putExtra(android.media.RingtoneManager.EXTRA_RINGTONE_TYPE, android.media.RingtoneManager.TYPE_ALARM | android.media.RingtoneManager.TYPE_RINGTONE).putExtra(android.media.RingtoneManager.EXTRA_RINGTONE_SHOW_SILENT, false).putExtra(android.media.RingtoneManager.EXTRA_RINGTONE_SHOW_DEFAULT, false);
        runOnUiThread(() -> { try { toner.launch(i); } catch (ActivityNotFoundException e) { toned = null; no(reply, id, "tone", "NotSupportedError"); } });
    }
    private JSONObject stepState() { try { return new JSONObject().put("has", Steps.has(this)).put("allowed", Steps.wanted(this)).put("today", Steps.today(this)); } catch (JSONException e) { throw new IllegalStateException(e); } }
    private JSONObject smsState() { try { return new JSONObject().put("built", SmsInbox.built(this)).put("allowed", SmsInbox.allowed(this)); } catch (JSONException e) { throw new IllegalStateException(e); } }
    @SuppressLint("RequiresFeature") private void send(JavaScriptReplyProxy r, JSONObject o) { runOnUiThread(() -> { if (web != null) r.postMessage(o.toString()); }); }
    private void ok(JavaScriptReplyProxy r, int id, Object v) { try { send(r, new JSONObject().put("id", id).put("ok", true).put("value", v)); } catch (JSONException ignored) { } }
    private void no(JavaScriptReplyProxy r, int id, String why, String name) { try { send(r, new JSONObject().put("id", id).put("ok", false).put("error", why).put("name", name)); } catch (JSONException ignored) { } }

    // ── files on their way out ──
    private File fresh(String name) throws IOException { File d = new File(getCacheDir(), "out/" + java.util.UUID.randomUUID()); if (!d.mkdirs()) throw new IOException("mkdirs"); return new File(d, name); }
    private void part(JSONObject q, int id, JavaScriptReplyProxy reply) {
        try {
            String key = q.getString("file"); File f; synchronized (files) { f = files.get(key); if (q.optBoolean("first")) { String n = q.optString("name").replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_").replaceFirst("^\\.+", ""); f = fresh(n.isEmpty() ? "mero-diary" : SmsParser.cut(n, 80)); files.put(key, f); } }
            if (f == null) throw new IOException("part"); try (OutputStream o = new FileOutputStream(f, true)) { o.write(Base64.decode(q.getString("data"), Base64.DEFAULT)); } ok(reply, id, true);
        } catch (Exception e) { no(reply, id, "file", "Error"); }
    }
    private File taken(String key) { synchronized (files) { return files.remove(key); } }
    private void save(JSONObject q, int id, JavaScriptReplyProxy reply) {
        File f = taken(q.optString("file")); if (f == null || saved != null) { no(reply, id, "file", "Error"); return; }
        saved = to -> { if (to == null) { ok(reply, id, false); return; } work.execute(() -> { try (InputStream in = new FileInputStream(f); OutputStream o = getContentResolver().openOutputStream(to, "wt")) { copy(in, o); ok(reply, id, true); } catch (Exception e) { no(reply, id, "file", "Error"); } finally { wipe(f.getParentFile()); } }); };
        String t = q.optString("type").split(";")[0]; try { saver.launch(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(t.isEmpty() ? "application/octet-stream" : t).putExtra(Intent.EXTRA_TITLE, f.getName())); } catch (ActivityNotFoundException e) { saved = null; no(reply, id, "file", "Error"); }
    }
    /** Straight into the phone's Downloads, without asking where. Before Android 10 that needs a permission, so there the usual question comes. */
    private void down(JSONObject q, int id, JavaScriptReplyProxy reply) {
        if (Build.VERSION.SDK_INT < 29) { no(reply, id, "old", "NotSupportedError"); return; }
        File f = taken(q.optString("file")); if (f == null) { no(reply, id, "file", "Error"); return; } Uri to = null;
        try {
            android.content.ContentValues v = new android.content.ContentValues(); v.put(MediaStore.MediaColumns.DISPLAY_NAME, f.getName()); v.put(MediaStore.MediaColumns.MIME_TYPE, q.optString("type", "application/octet-stream")); v.put(MediaStore.MediaColumns.RELATIVE_PATH, android.os.Environment.DIRECTORY_DOWNLOADS); v.put(MediaStore.MediaColumns.IS_PENDING, 1);
            to = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v); if (to == null) throw new IOException("insert");
            try (InputStream in = new FileInputStream(f); OutputStream o = getContentResolver().openOutputStream(to)) { copy(in, o); }
            v.clear(); v.put(MediaStore.MediaColumns.IS_PENDING, 0); getContentResolver().update(to, v, null, null); ok(reply, id, true);
        } catch (Exception e) { if (to != null) try { getContentResolver().delete(to, null, null); } catch (Exception ignored) { } no(reply, id, "file", "Error"); }
    }
    private void share(JSONObject q, int id, JavaScriptReplyProxy reply) {
        ArrayList<Uri> us = new ArrayList<>(); String type = null; JSONArray a = q.optJSONArray("files");
        for (int i = 0; a != null && i < a.length(); i++) { JSONObject x = a.optJSONObject(i); File f = x == null ? null : taken(x.optString("file")); if (f == null) continue; us.add(FileProvider.getUriForFile(this, getPackageName() + ".files", f)); String t = x.optString("type", "*/*").split(";")[0]; type = type == null || type.equals(t) ? t : "*/*"; }
        Intent i = new Intent(us.size() > 1 ? Intent.ACTION_SEND_MULTIPLE : Intent.ACTION_SEND).setType(type == null || type.isEmpty() ? "text/plain" : type);
        if (us.size() > 1) i.putParcelableArrayListExtra(Intent.EXTRA_STREAM, us); else if (us.size() == 1) i.putExtra(Intent.EXTRA_STREAM, us.get(0));
        if (!us.isEmpty()) { ClipData c = ClipData.newRawUri("", us.get(0)); for (int k = 1; k < us.size(); k++) c.addItem(new ClipData.Item(us.get(k))); i.setClipData(c); i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION); }
        if (!q.optString("text").isEmpty()) i.putExtra(Intent.EXTRA_TEXT, q.optString("text")); if (!q.optString("title").isEmpty()) i.putExtra(Intent.EXTRA_SUBJECT, q.optString("title"));
        startActivity(Intent.createChooser(i, null)); ok(reply, id, true);
    }
    private void print(JSONObject q, int id, JavaScriptReplyProxy reply) {
        PrintAttributes at = new PrintAttributes.Builder().setMediaSize("A5".equals(q.optString("size")) ? PrintAttributes.MediaSize.ISO_A5 : PrintAttributes.MediaSize.ISO_A4).setMinMargins(PrintAttributes.Margins.NO_MARGINS).build(); String html = q.optString("html");
        if (html.isEmpty()) { sheet(web, at); web.postDelayed(() -> ok(reply, id, true), 1500); return; }   // the page keeps its printed form until the phone has read it
        if (printer != null) { root.removeView(printer); printer.destroy(); } printer = new WebView(this); printer.getSettings().setBlockNetworkLoads(true); printer.getSettings().setAllowFileAccess(false); printer.setVisibility(View.INVISIBLE); root.addView(printer, 0, new FrameLayout.LayoutParams(-1, -1));
        printer.setWebViewClient(new WebViewClient() { boolean once; @Override public void onPageFinished(WebView v, String u) { if (once) return; once = true; v.postDelayed(() -> { sheet(v, at); ok(reply, id, true); }, 400); } });
        printer.loadDataWithBaseURL("about:blank", html, "text/html", "utf-8", null);
    }
    private void sheet(WebView v, PrintAttributes at) { ((PrintManager) getSystemService(PRINT_SERVICE)).print("Mero Diary", v.createPrintDocumentAdapter("Mero Diary"), at); }

    private static void copy(InputStream in, OutputStream out) throws IOException { byte[] b = new byte[65536]; for (int n; (n = in.read(b)) > 0; ) out.write(b, 0, n); }
    private static byte[] all(InputStream in) throws IOException { ByteArrayOutputStream o = new ByteArrayOutputStream(); copy(in, o); return o.toByteArray(); }
    private static void wipe(File f) { File[] l = f.listFiles(); if (l != null) for (File x : l) wipe(x); f.delete(); }
    @Override protected void onDestroy() { TripNote.heard = null; Calm.heard = null; Calm.off(this); if (lit) lamp(false, 0); Bell.heard = null; Bell.rang = null; DayWidget.touched = null; TrackService.fresh = null; work.shutdown(); if (web != null) { root.removeView(web); web.destroy(); web = null; } if (printer != null) printer.destroy(); super.onDestroy(); }
}
