package np.merodiary.app;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Finds money in bank messages: the same rules as sms_parse in server.py, so both give the same transaction the same id.
    Everything that leaves this class is a finished transaction or a masked line; codes (OTP) are dropped first. */
final class SmsParser {
    static final class Msg { final String sender, when, body; Msg(String s, String w, String b) { sender = cut(s == null || s.isEmpty() ? "?" : s, 40); when = w; body = b == null ? "" : b; } }

    private static Pattern p(String s) { return Pattern.compile(s, Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE); }
    private static final Pattern OTP = p("\\b(otp|one[ -]?time|verification|passcode|password|pin\\b|cvv|code\\s*[:is]|कोड|पासवर्ड)"),
        AMT = p("(?:NPR|Rs\\.?|रु\\.?|रू\\.?|Nrs\\.?)\\s*([0-9][0-9,]*(?:\\.[0-9]{1,2})?)|([0-9][0-9,]*(?:\\.[0-9]{1,2})?)\\s*(?:NPR|Rs\\b|रु)"),
        DR = p("debit(?:ed)?|withdra(?:wn|wal)|deducted|\\bpaid\\b|payment\\s+(?:of|to|for)|purchase|spent|sent\\s+to|transferred\\s+to|\\bdr\\b|खर्च|डेबिट|भुक्तानी"),
        CR = p("credit(?:ed)?|deposit(?:ed)?|received|refund|cash\\s*back|\\bcr\\b|जम्मा|क्रेडिट|प्राप्त"),
        BAL = p("(?:avl\\.?|available|avail\\.?|current|total|ledger|a/c)?\\s*bal(?:ance)?\\.?\\s*(?:is|:|of)?\\s*$"),
        REM = p("\\b(?:remarks?|rmks?|narration|desc(?:ription)?|purpose|particulars?)\\b\\s*[:\\-]?\\s*([^.;\\n]{2,40})"),
        KW = p("\\b(?:for|to|at|from)\\b\\s*[:\\-]?\\s*"), TXT = Pattern.compile("[A-Za-z\\u0900-\\u097F][^.;()\\n]{1,40}"),
        BAD = p("^(?:your|you|the|a/c|ac\\b|account|npr|rs\\b|nrs|xx|#|\\d|login|ref)"), ON = p("\\s+(?:on|dated?)\\s+\\d.*$"), LONG = Pattern.compile("\\d{4,}"), LONG6 = Pattern.compile("\\d{6,}"),
        // a promise, a warning or a payment that did not happen: shown to the person, never written down by itself
        ASK = p("\\b(?:offer|win|won|up\\s?to|discount|apply|eligible|failed|declined|unsuccessful|cancell?ed|will\\s+be|due|overdue|requested|request\\s+(?:of|for)|reminder|get|earn|lucky)\\b|\\d\\s*%|असफल|छुट|अफर|उपहार|तिर्न\\s*बाँकी"),
        WALLET = p("esewa|khalti|ime\\s*pay|namaste\\s*pay|prabhu\\s*pay");
    private static final Object[][] OUT = {{"util", p("\\bnea\\b|electric|बिजुली|khanepani|water")}, {"net", p("ntc|ncell|worldlink|vianet|internet|recharge|topup|top-up|data\\s*pack")},
        {"fuel", p("fuel|petrol|diesel|\\bnoc\\b")}, {"food", p("restaurant|cafe|food|foodmandu|bhoj")}, {"health", p("hospital|pharma|clinic|medic")}, {"edu", p("school|college|tuition|fee")},
        {"insurance", p("insurance|बीमा")}, {"tax", p("\\btax\\b|\\btds\\b|कर")}, {"travel", p("bus|airlines|flight|ticket|pathao|indrive|taxi")}},
        IN = {{"salary", p("salary|\\bsal\\b|तलब|payroll")}, {"interest", p("interest|ब्याज")}, {"commission", p("commission|कमिसन")}, {"bonus", p("bonus|बोनस")}};

    static String cut(String s, int n) { return s.codePointCount(0, s.length()) <= n ? s : s.substring(0, s.offsetByCodePoints(0, n)); }
    private static String mask(String s, Pattern p) { Matcher m = p.matcher(s); StringBuffer b = new StringBuffer(); while (m.find()) m.appendReplacement(b, "••" + m.group().substring(m.group().length() - 2)); return m.appendTail(b).toString(); }
    private static double num(String s) { return Double.parseDouble(s.replace(",", "")); }
    static boolean money(String b) { return !OTP.matcher(b).find() && AMT.matcher(b).find() && (DR.matcher(b).find() || CR.matcher(b).find()); }

    static JSONObject parse(Msg m) throws JSONException {
        String b = m.body; if (OTP.matcher(b).find()) return null;
        Matcher d = DR.matcher(b), c = CR.matcher(b); boolean dr = d.find(), cr = c.find(); if (!dr && !cr) return null;
        boolean out = dr && (!cr || d.start() < c.start()); int kw = out ? d.start() : c.start(), at = -1; Double amt = null, bal = null;
        for (Matcher a = AMT.matcher(b); a.find(); ) {
            double v = num(a.group(1) != null ? a.group(1) : a.group(2)); if (v <= 0) continue;
            if (BAL.matcher(b.substring(Math.max(0, a.start() - 28), a.start())).find()) { if (bal == null) bal = v; continue; }
            if (amt == null || Math.abs(a.start() - kw) < Math.abs(at - kw)) { amt = v; at = a.start(); }
        }
        if (amt == null) return null;
        String note = ""; Matcher r = REM.matcher(b);
        if (r.find()) note = r.group(1).trim();
        else for (Matcher k = KW.matcher(b); k.find(); ) { Matcher t = TXT.matcher(b).region(k.end(), b.length()); if (t.lookingAt() && !BAD.matcher(t.group()).find()) { note = t.group().trim(); break; } }
        note = cut(mask(ON.matcher(note).replaceFirst(""), LONG).replaceAll("\\s+", " "), 40).replaceAll("^[ ,:-]+|[ ,:-]+$", "");
        String cat = "other"; for (Object[] x : out ? OUT : IN) if (((Pattern) x[1]).matcher(b).find()) { cat = (String) x[0]; break; }
        JSONObject o = new JSONObject(); if (ASK.matcher(b).find()) o.put("ask", true);
        return o.put("id", id(m)).put("sender", m.sender).put("received", m.when).put("type", out ? "expense" : "income").put("amount", BigDecimal.valueOf(amt).setScale(2, RoundingMode.HALF_EVEN).doubleValue())
            .put("balance", bal == null ? JSONObject.NULL : bal).put("note", note).put("cat", cat).put("pay", WALLET.matcher(m.sender).find() ? "eSewa / Khalti" : "बैंक");
    }
    private static String id(Msg m) {
        try { StringBuilder s = new StringBuilder(); for (byte x : MessageDigest.getInstance("SHA-256").digest((m.sender + "|" + m.when + "|" + m.body).getBytes(StandardCharsets.UTF_8))) s.append(String.format("%02x", x)); return s.substring(0, 16); }
        catch (java.security.NoSuchAlgorithmException e) { throw new IllegalStateException(e); }
    }

    /** Only those who wrote about money, with how often. Nobody else's name leaves the phone's inbox. */
    static JSONObject senders(List<Msg> all) throws JSONException {
        Map<String, int[]> n = new LinkedHashMap<>(); for (Msg m : all) { int[] c = n.computeIfAbsent(m.sender, k -> new int[2]); c[0]++; if (money(m.body)) c[1]++; }
        List<Map.Entry<String, int[]>> l = new ArrayList<>(n.entrySet()); l.removeIf(e -> e.getValue()[1] == 0); l.sort((a, b) -> b.getValue()[1] != a.getValue()[1] ? b.getValue()[1] - a.getValue()[1] : b.getValue()[0] - a.getValue()[0]);
        JSONArray o = new JSONArray(); for (Map.Entry<String, int[]> e : l.subList(0, Math.min(120, l.size()))) o.put(new JSONObject().put("sender", e.getKey()).put("count", e.getValue()[0]).put("money", e.getValue()[1])); return new JSONObject().put("senders", o);
    }
    static JSONObject scan(List<Msg> all, Collection<String> want) throws JSONException {
        JSONArray items = new JSONArray(), miss = new JSONArray(); int total = 0;
        for (Msg m : all) { if (!want.contains(m.sender)) continue; total++; JSONObject t = parse(m); if (t != null) items.put(t); else if (miss.length() < 40 && AMT.matcher(m.body).find() && !OTP.matcher(m.body).find()) miss.put(new JSONObject().put("sender", m.sender).put("received", m.when).put("text", cut(mask(m.body, LONG6), 220))); }
        return new JSONObject().put("items", items).put("unread", miss).put("total", total);
    }
    private SmsParser() {}
}
