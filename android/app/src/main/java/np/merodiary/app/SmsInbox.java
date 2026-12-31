package np.merodiary.app;

import android.Manifest;
import android.content.Context;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.provider.Telephony;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Calendar;
import java.util.Date;
import java.util.List;
import java.util.Locale;

/** Reads the inbox on this phone, only after the user allowed it. Nothing is written down or sent from here. */
final class SmsInbox {
    static final int MOST = 20000;
    /** false in the "plain" edition, which does not hold the permission */
    static boolean built(Context c) {
        try { PackageInfo p = c.getPackageManager().getPackageInfo(c.getPackageName(), PackageManager.GET_PERMISSIONS); return p.requestedPermissions != null && Arrays.asList(p.requestedPermissions).contains(Manifest.permission.READ_SMS); }
        catch (PackageManager.NameNotFoundException e) { return false; }
    }
    static boolean allowed(Context c) { return built(c) && c.checkSelfPermission(Manifest.permission.READ_SMS) == PackageManager.PERMISSION_GRANTED; }

    static List<SmsParser.Msg> read(Context c, int days) {
        long from = 0; if (days > 0) { Calendar k = Calendar.getInstance(); k.add(Calendar.DAY_OF_YEAR, -days); k.set(Calendar.HOUR_OF_DAY, 0); k.set(Calendar.MINUTE, 0); k.set(Calendar.SECOND, 0); k.set(Calendar.MILLISECOND, 0); from = k.getTimeInMillis(); }
        List<SmsParser.Msg> out = new ArrayList<>(); SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.US);   // written as Termux writes it, so ids agree with the server's
        try (Cursor q = c.getContentResolver().query(Telephony.Sms.Inbox.CONTENT_URI, new String[]{Telephony.Sms.ADDRESS, Telephony.Sms.DATE, Telephony.Sms.BODY}, Telephony.Sms.DATE + ">=?", new String[]{String.valueOf(from)}, Telephony.Sms.DATE + " DESC")) {
            while (q != null && q.moveToNext() && out.size() < MOST) { String b = q.getString(2); if (b != null && !b.isEmpty()) out.add(new SmsParser.Msg(q.getString(0), f.format(new Date(q.getLong(1))), b)); }
        }
        return out;
    }
    private SmsInbox() {}
}
