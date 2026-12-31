package np.merodiary.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;

import java.nio.file.Files;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/** The answers in sms.json are written by server.py (tests/sms_cases.py), so the app and the server can never drift apart. */
public class SmsParserTest {
    @Test public void doubtfulOnesAreMarked() throws Exception {
        assertTrue(SmsParser.parse(new SmsParser.Msg("NIC", "2026-12-20 10:00:00", "Get cash back up to Rs 500 on every payment of bills")).optBoolean("ask"));
        assertTrue(SmsParser.parse(new SmsParser.Msg("NIC", "2026-12-20 10:00:00", "Your payment of NPR 900 failed")).optBoolean("ask"));
        assertTrue(!SmsParser.parse(new SmsParser.Msg("NIC", "2026-12-20 10:00:00", "Your A/C is debited by NPR 900 for tea. Bal NPR 10")).has("ask"));
    }
    @Test public void sameAsServer() throws Exception {
        JSONObject f = new JSONObject(new String(Files.readAllBytes(Paths.get("src/test/sms.json")), "UTF-8")); JSONArray in = f.getJSONArray("messages"), out = f.getJSONArray("answers"); List<SmsParser.Msg> all = new ArrayList<>(); int found = 0;
        for (int i = 0; i < in.length(); i++) {
            JSONObject m = in.getJSONObject(i); SmsParser.Msg x = new SmsParser.Msg(m.getString("number"), m.getString("received"), m.getString("body")); all.add(x); JSONObject t = SmsParser.parse(x);
            if (out.isNull(i)) { assertEquals(x.body, null, t); continue; } found++;
            assertTrue(x.body + "\n" + t + "\n" + out.get(i), t != null);
            JSONObject o = out.getJSONObject(i); for (String k : new String[]{"id", "sender", "received", "type", "note", "cat", "pay"}) assertEquals(k + " of " + x.body, o.getString(k), t.getString(k));
            assertEquals(x.body, o.getDouble("amount"), t.getDouble("amount"), 0); assertEquals(x.body, o.optDouble("balance", -1), t.optDouble("balance", -1), 0);
        }
        assertTrue(found > 20);
        String s = SmsParser.senders(all).toString(), scan = SmsParser.scan(all, Arrays.asList("NIC_ASIA", "eSewa")).toString();
        assertTrue("friends are not listed", !s.contains("9800000001")); assertTrue("codes never come out", !scan.contains("482913") && !s.contains("482913")); assertTrue("other senders are left alone", !scan.contains("\"sender\":\"Khalti\""));
    }
}
