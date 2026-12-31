package np.merodiary.app;

import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.provider.Settings;

import androidx.core.content.FileProvider;
import androidx.core.content.pm.PackageInfoCompat;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.function.IntConsumer;

/** New versions of the app that is given out on GitHub. The edition for Google Play has none of this: there the shop brings them (BuildConfig.SELF_UPDATE).
 *  The phone itself asks before it installs, and takes nothing that is not signed with the same key as this app. */
final class Fresh {
    private static final String HOME = "https://github.com/kabijwe/PersonalDiary-/releases/";
    private static final long MOST = 120L << 20;

    /** The number of the newest release, read from where "latest" points to; 0 when it cannot be told. */
    static JSONObject look() throws IOException, JSONException {
        JSONObject o = new JSONObject().put("can", BuildConfig.SELF_UPDATE).put("newest", 0); if (!BuildConfig.SELF_UPDATE) return o;
        HttpURLConnection c = (HttpURLConnection) new URL(HOME + "latest").openConnection();
        try { c.setInstanceFollowRedirects(false); c.setConnectTimeout(12000); c.setReadTimeout(12000); return o.put("newest", number(c.getHeaderField("Location"))); } finally { c.disconnect(); }
    }
    static int number(String to) { return to != null && to.matches("https://github\\.com/kabijwe/PersonalDiary-/releases/tag/v\\d{1,6}") ? Integer.parseInt(to.substring(to.lastIndexOf('v') + 1)) : 0; }

    /** Brings the file and looks at it: "ready", "same" when it is no newer, "ask" when the phone must first allow this app to install. */
    static String bring(Context c, IntConsumer far) throws IOException {
        if (!BuildConfig.SELF_UPDATE) return "no"; if (!c.getPackageManager().canRequestPackageInstalls()) return "ask";
        File d = new File(c.getCacheDir(), "out"), part = new File(d, "MeroDiary.part"), f = file(c); if (!d.isDirectory() && !d.mkdirs()) throw new IOException("dir"); long n = 0, all; int told = -1;
        HttpURLConnection h = (HttpURLConnection) new URL(HOME + "latest/download/" + BuildConfig.UPDATE_FILE).openConnection();
        try {
            h.setConnectTimeout(20000); h.setReadTimeout(30000); if (h.getResponseCode() != 200 || !"https".equals(h.getURL().getProtocol())) throw new IOException("" + h.getResponseCode()); all = h.getContentLengthLong();
            try (InputStream in = h.getInputStream(); OutputStream o = new FileOutputStream(part)) { byte[] b = new byte[65536]; for (int r; (r = in.read(b)) > 0; ) { n += r; if (n > MOST) throw new IOException("size"); o.write(b, 0, r); int p = all > 0 ? (int) (n * 100 / all) : 0; if (p != told) { told = p; far.accept(p); } } }
            if (all > 0 && n != all) throw new IOException("short");
        } finally { h.disconnect(); }
        PackageInfo got = c.getPackageManager().getPackageArchiveInfo(part.getPath(), 0), mine; try { mine = c.getPackageManager().getPackageInfo(c.getPackageName(), 0); } catch (android.content.pm.PackageManager.NameNotFoundException e) { throw new IOException(e); }
        if (got == null || !c.getPackageName().equals(got.packageName)) { part.delete(); throw new IOException("package"); }
        if (PackageInfoCompat.getLongVersionCode(got) <= PackageInfoCompat.getLongVersionCode(mine)) { part.delete(); return "same"; }
        f.delete(); if (!part.renameTo(f)) throw new IOException("rename"); return "ready";
    }
    private static File file(Context c) { return new File(new File(c.getCacheDir(), "out"), "MeroDiary-new.apk"); }
    static Intent install(Context c) {
        Uri u = FileProvider.getUriForFile(c, c.getPackageName() + ".files", file(c)); Intent i = new Intent(Intent.ACTION_VIEW).setDataAndType(u, "application/vnd.android.package-archive").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        i.setClipData(ClipData.newRawUri("", u)); return i;
    }
    static Intent allow(Context c) { return new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + c.getPackageName())); }
}
