package np.merodiary.app;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ShortcutInfo;
import android.content.pm.ShortcutManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.drawable.Icon;
import android.util.Base64;

import org.json.JSONException;
import org.json.JSONObject;

import java.util.Collections;

/** The app's face on the home screen: one of the ready icons (each an alias in the manifest), or a picture of one's own as a pinned icon.
 *  Never take a name out of ALL or out of the manifest: whoever chose it would lose the app's icon with the next version. */
final class Face {
    static final String[] ALL = {"MainActivity", "IconLal", "IconSeto", "IconKitab", "IconKalam", "IconHimal", "IconJun", "IconGurans"};
    private static final String OWN = "own-icon";

    private static ComponentName name(Context c, String n) { return new ComponentName(c, "np.merodiary.app." + n); }
    static String now(Context c) {
        PackageManager p = c.getPackageManager();
        for (String n : ALL) { int s = p.getComponentEnabledSetting(name(c, n)); if (s == PackageManager.COMPONENT_ENABLED_STATE_ENABLED || s == PackageManager.COMPONENT_ENABLED_STATE_DEFAULT && n.equals(ALL[0])) return n; }
        return ALL[0];
    }
    static JSONObject state(Context c) {
        ShortcutManager m = c.getSystemService(ShortcutManager.class); JSONObject o = new JSONObject();
        try { o.put("now", now(c)).put("pin", m != null && m.isRequestPinShortcutSupported()).put("pinned", pinned(m)); } catch (JSONException ignored) { }
        return o;
    }
    /** The new one is switched on before the old one goes, so there is never a moment without an icon. */
    static boolean set(Context c, String want) {
        boolean known = false; for (String n : ALL) known |= n.equals(want); if (!known) return false;
        PackageManager p = c.getPackageManager(); p.setComponentEnabledSetting(name(c, want), PackageManager.COMPONENT_ENABLED_STATE_ENABLED, PackageManager.DONT_KILL_APP);
        for (String n : ALL) if (!n.equals(want)) p.setComponentEnabledSetting(name(c, n), PackageManager.COMPONENT_ENABLED_STATE_DISABLED, PackageManager.DONT_KILL_APP);
        return true;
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
