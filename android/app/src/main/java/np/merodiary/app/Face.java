package np.merodiary.app;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageManager;
import android.content.pm.ShortcutInfo;
import android.content.pm.ShortcutManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.drawable.Icon;
import android.util.Base64;

import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/** The app's face on the home screen: the first letter of the owner's name, a ready picture (each an alias in the manifest), or a picture of one's own as a pinned icon.
 *  A new face is only noted at first and put on when the diary is left: some phones close an app whose icon changes under it. */
final class Face {
    private static final String OWN = "own-icon", PK = "np.merodiary.app.", FIRST = "MainActivity";

    private static ComponentName name(Context c, String n) { return new ComponentName(c, PK + n); }
    private static SharedPreferences box(Context c) { return c.getSharedPreferences("face", Context.MODE_PRIVATE); }
    /** Every face that is switched on: the phone lists only those, so the hundreds of others need not be asked one by one. */
    private static List<String> on(Context c) {
        List<String> l = new ArrayList<>();
        try { ActivityInfo[] all = c.getPackageManager().getPackageInfo(c.getPackageName(), PackageManager.GET_ACTIVITIES).activities; if (all != null) for (ActivityInfo a : all) if ((PK + "DiaryActivity").equals(a.targetActivity)) l.add(a.name.substring(PK.length())); } catch (PackageManager.NameNotFoundException ignored) { }
        return l;
    }
    private static boolean known(Context c, String n) {
        if (!n.matches("\\w{1,40}")) return false;
        try { return (PK + "DiaryActivity").equals(c.getPackageManager().getActivityInfo(name(c, n), PackageManager.MATCH_DISABLED_COMPONENTS).targetActivity); } catch (PackageManager.NameNotFoundException e) { return false; }
    }
    static String now(Context c) { List<String> l = on(c); return l.isEmpty() ? FIRST : l.get(0); }
    static JSONObject state(Context c) {
        ShortcutManager m = c.getSystemService(ShortcutManager.class); JSONObject o = new JSONObject(); String w = box(c).getString("want", "");
        try { o.put("now", w.isEmpty() ? now(c) : w).put("pin", m != null && m.isRequestPinShortcutSupported()).put("pinned", pinned(m)); } catch (JSONException ignored) { }
        return o;
    }
    /** False when there is no such face; the page then asks for a simpler letter. */
    static boolean want(Context c, String n) { if (!known(c, n)) return false; box(c).edit().putString("want", n.equals(now(c)) ? "" : n).apply(); return true; }
    /** The new one is switched on before the old one goes, so there is never a moment without an icon. */
    static void wear(Context c) {
        String w = box(c).getString("want", ""); if (w.isEmpty()) return; box(c).edit().remove("want").apply(); if (!known(c, w)) return;
        PackageManager p = c.getPackageManager(); p.setComponentEnabledSetting(name(c, w), PackageManager.COMPONENT_ENABLED_STATE_ENABLED, PackageManager.DONT_KILL_APP);
        for (String n : on(c)) if (!n.equals(w)) p.setComponentEnabledSetting(name(c, n), PackageManager.COMPONENT_ENABLED_STATE_DISABLED, PackageManager.DONT_KILL_APP);
    }
    private static boolean pinned(ShortcutManager m) { if (m != null) for (ShortcutInfo s : m.getPinnedShortcuts()) if (OWN.equals(s.getId()) && s.isEnabled()) return true; return false; }
    /** "changed" when the icon was already there, "asked" when the phone now asks where to put it, "no" when it cannot. */
    static String pin(Context c, String png, String label) {
        ShortcutManager m = c.getSystemService(ShortcutManager.class); if (m == null || png.length() > 3_000_000) return "no";
        byte[] b; try { b = Base64.decode(png, Base64.DEFAULT); } catch (IllegalArgumentException e) { return "no"; }
        Bitmap pic = BitmapFactory.decodeByteArray(b, 0, b.length); if (pic == null || pic.getWidth() != pic.getHeight() || pic.getWidth() > 1024) return "no";
        String l = label.trim().isEmpty() ? c.getString(R.string.app_name) : label.trim();
        ShortcutInfo s = new ShortcutInfo.Builder(c, OWN).setShortLabel(l).setIcon(Icon.createWithAdaptiveBitmap(pic)).setActivity(name(c, now(c)))
            .setIntent(new Intent(c, DiaryActivity.class).setAction(Intent.ACTION_MAIN).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)).build();
        if (pinned(m)) return m.updateShortcuts(Collections.singletonList(s)) ? "changed" : "no";
        return m.isRequestPinShortcutSupported() && m.requestPinShortcut(s, null) ? "asked" : "no";
    }
}
