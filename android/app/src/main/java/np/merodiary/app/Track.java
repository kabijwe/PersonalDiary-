package np.merodiary.app;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** What needs no phone to be checked: distances, which points to keep, which reminders ring, how steps add up. */
final class Track {
    private Track() { }
    static double metres(double a, double b, double c, double d) { double x = Math.toRadians(c - a), y = Math.toRadians(d - b), h = Math.pow(Math.sin(x / 2), 2) + Math.cos(Math.toRadians(a)) * Math.cos(Math.toRadians(c)) * Math.pow(Math.sin(y / 2), 2); return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(h))); }

    /** A new point is kept when it is good enough and the asked time has passed; the sensor may be a little early. */
    static boolean keep(long now, long last, long every, float accuracy) { return accuracy <= 150 && now - last >= every * 9 / 10; }

    /** Whether this minute of the day lies in the hours that were set; the same number twice means always, and the hours may go over midnight. */
    static boolean within(int m, int from, int to) { return from == to || (from < to ? m >= from && m < to : m >= from || m < to); }

    /** Reminders reached at this place; "away" must have been true once, so one written on the spot does not ring at once. */
    static JSONArray reached(JSONArray list, double lat, double lon) throws JSONException {
        JSONArray out = new JSONArray(); for (int i = 0; i < list.length(); i++) { JSONObject r = list.getJSONObject(i); if (r.optBoolean("rung")) continue; double d = metres(lat, lon, r.getDouble("lat"), r.getDouble("lon")) / 1000, near = r.optDouble("r", 1);
            if (!r.optBoolean("away")) { if (d > near + .5) r.put("away", true); } else if (d <= near) { r.put("rung", true); out.put(r); } }
        return out;
    }

    /** The step sensor counts from the last start of the phone: only what came since the last look today is added. Returns {day, last, sum}. */
    static long[] steps(long day, long last, long sum, long today, long now) { if (day != today) return new long[]{today, now, 0}; return new long[]{day, now, sum + (last < 0 ? 0 : now >= last ? now - last : now)}; }

    static String digits(String s, boolean nepali) { if (!nepali) return s; StringBuilder b = new StringBuilder(); for (char c : s.toCharArray()) b.append(c >= '0' && c <= '9' ? (char) (c - '0' + 0x966) : c); return b.toString(); }
}
