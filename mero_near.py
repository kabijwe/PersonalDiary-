"""Mero Diary · closer friends: photos, voices and feelings in talks, one person's own page, and showing friends where one is, for a while."""
import os, secrets, time
import mero_people

S = None
MEDIA = 20 << 20
KINDS = {"image/jpeg": ("photo", "jpg"), "image/png": ("photo", "png"), "image/webp": ("photo", "webp"), "audio/webm": ("voice", "weba"), "audio/mp4": ("voice", "m4a"), "audio/ogg": ("voice", "ogg"), "audio/mpeg": ("voice", "mp3"), "audio/aac": ("voice", "aac")}
FEEL = ("love", "clap", "laugh", "wow", "bow", "sad")
SCHEMA = [
    "ALTER TABLE messages ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT ''", "ALTER TABLE messages ADD COLUMN IF NOT EXISTS path TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE messages ADD COLUMN IF NOT EXISTS mime TEXT NOT NULL DEFAULT ''", "ALTER TABLE messages ADD COLUMN IF NOT EXISTS secs INTEGER NOT NULL DEFAULT 0",
    "CREATE TABLE IF NOT EXISTS message_feels (message_id INTEGER NOT NULL REFERENCES messages(id) ON DELETE CASCADE, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, kind TEXT NOT NULL, PRIMARY KEY (message_id, user_id))",
    # only the last place, and only until the time the person has set
    "CREATE TABLE IF NOT EXISTS live_places (user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, began TIMESTAMPTZ NOT NULL DEFAULT now(), until TIMESTAMPTZ NOT NULL, lat DOUBLE PRECISION, lon DOUBLE PRECISION, acc INTEGER, at TIMESTAMPTZ)",
    "CREATE TABLE IF NOT EXISTS live_to (user_id INTEGER NOT NULL REFERENCES live_places(user_id) ON DELETE CASCADE, viewer INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, PRIMARY KEY (user_id, viewer))",
    "CREATE INDEX IF NOT EXISTS live_to_viewer ON live_to(viewer)",
]
def init(server):
    global S
    S = server
    for x in SCHEMA: S.q(x)

# ── talks ──
def dress(rows, me):
    """Adds the feelings to the messages of one talk."""
    ids = [r["id"] for r in rows]; f = {}
    if ids:
        for x in S.q("SELECT message_id, user_id, kind FROM message_feels WHERE message_id=ANY($1::int[])", "{" + ",".join(map(str, ids)) + "}"): f.setdefault(x["message_id"], {})["mine" if x["user_id"] == me else "other"] = x["kind"]
    return f
def api_media(raw, user, qs, headers):
    to = int((qs.get("to") or ["0"])[0] or 0); mime = (headers.get("Content-Type") or "").split(";")[0].strip().lower()
    if not S.are_friends(user["id"], to) or mero_people.apart(user["id"], to): raise S.ApiError(403, "साथीसँग मात्र सन्देश।")
    if mime not in KINDS or not raw: raise S.ApiError(415, "यो फाइल पठाउन मिल्दैन।")
    if S.q1("SELECT count(*)::int AS n FROM messages WHERE sender=$1 AND kind<>'' AND created_at>now()-interval '1 minute'", user["id"])["n"] >= 15: raise S.ApiError(429, "अलि बिस्तारै। एक मिनेटपछि पठाउनुहोस्।")
    kind, ext = KINDS[mime]; folder = os.path.join(S.UPLOADS, "talk", str(user["id"])); os.makedirs(folder, mode=0o700, exist_ok=True); name = f"talk/{user['id']}/{secrets.token_hex(12)}.{ext}"
    with open(os.path.join(S.UPLOADS, name), "wb") as f: f.write(raw)
    secs = min(600, max(0, int((qs.get("secs") or ["0"])[0] or 0)))
    S.q("INSERT INTO messages(sender,receiver,body,kind,path,mime,secs) VALUES($1,$2,'',$3,$4,$5,$6)", user["id"], to, kind, name, mime, secs); return S.api_messages({}, user, {"with": [str(to)]})
def _mine(body, user, own=False):
    m = S.q1("SELECT * FROM messages WHERE id=$1 AND (sender=$2 OR receiver=$2)", int(body.get("id") or 0), user["id"])
    if not m or own and m["sender"] != user["id"]: raise S.ApiError(404, "सन्देश भेटिएन।")
    o = m["receiver"] if m["sender"] == user["id"] else m["sender"]; return m, o
def api_feel(body, user):
    m, o = _mine(body, user); k = body.get("kind") or ""
    if k and k not in FEEL: raise S.ApiError(400, "अनुरोध मिलेन।")
    if not S.are_friends(user["id"], o): raise S.ApiError(403, "साथीसँग मात्र सन्देश।")
    if k: S.q("INSERT INTO message_feels(message_id,user_id,kind) VALUES($1,$2,$3) ON CONFLICT (message_id,user_id) DO UPDATE SET kind=EXCLUDED.kind", m["id"], user["id"], k)
    else: S.q("DELETE FROM message_feels WHERE message_id=$1 AND user_id=$2", m["id"], user["id"])
    return S.api_messages({}, user, {"with": [str(o)]})
def api_unsend(body, user):
    """Taken back for both."""
    m, o = _mine(body, user, True); S.q("DELETE FROM messages WHERE id=$1", m["id"])
    if m["path"]: S.drop_media_files([m])
    return S.api_messages({}, user, {"with": [str(o)]}) if S.are_friends(user["id"], o) else {"messages": []}
def media(mid, user):
    m = S.q1("SELECT * FROM messages WHERE id=$1 AND path<>'' AND (sender=$2 OR receiver=$2)", int(mid), user["id"])
    return m if m and not mero_people.apart(m["sender"], m["receiver"]) else None
def files(uid): return S.q("SELECT path FROM messages WHERE path<>'' AND (sender=$1 OR receiver=$1)", uid)      # for the end of an account: talks go with either of the two

# ── one person ──
def api_person(body, user, qs=None):
    me, i = user["id"], int((qs or {}).get("id", ["0"])[0] or 0); u = S.q1("SELECT * FROM users WHERE id=$1 AND blocked_at IS NULL", i)
    if not u or mero_people.apart(me, i): raise S.ApiError(404, "मान्छे भेटिएन।")
    rel, fid = ("self", None) if i == me else S.relation(me, i)
    can = "(p.visibility='public' OR p.user_id=$1" + (" OR p.visibility='friends'" if rel == "friends" else "") + ")"; posts = S.q1(f"SELECT count(*)::int AS n FROM shared_posts p WHERE p.user_id=$2 AND {can}", me, i)["n"]
    if rel == "none" and not u["listed"] and not posts and u["email"] != S.DEMO_EMAIL: raise S.ApiError(404, "मान्छे भेटिएन।")
    both = S.q("""SELECT x.id, x.name, x.avatar FROM users x WHERE x.id<>$1 AND x.id<>$2 AND
        EXISTS (SELECT 1 FROM friendships f WHERE f.status='accepted' AND ((f.requester=$1 AND f.addressee=x.id) OR (f.addressee=$1 AND f.requester=x.id))) AND
        EXISTS (SELECT 1 FROM friendships f WHERE f.status='accepted' AND ((f.requester=$2 AND f.addressee=x.id) OR (f.addressee=$2 AND f.requester=x.id))) ORDER BY x.name LIMIT 60""", me, i) if rel != "self" else []
    n = S.q1("SELECT count(*)::int AS n FROM friendships WHERE status='accepted' AND (requester=$1 OR addressee=$1)", i)["n"] if rel in ("friends", "self") else None
    return {"id": i, "name": u["name"], "code": u["friend_code"], "bio": u.get("bio") or "", "avatar": u.get("avatar") or "", "cover": (u.get("cover") or "") if rel in ("friends", "self") else "", "birthday": (u.get("birthday") or "") if rel in ("friends", "self") else "",
            "relation": rel, "friendship_id": fid, "posts": posts, "friends": n, "since": str(u["created_at"])[:10], "both": [{"id": x["id"], "name": x["name"], "avatar": (x["avatar"] or "") if k < 5 else ""} for k, x in enumerate(both)]}

# ── where one is, for a while ──
def _tidy(): S.q("DELETE FROM live_places WHERE until<=now()")
def _own(me):
    r = S.q1("SELECT extract(epoch FROM until)::bigint::int AS until, extract(epoch FROM at)::bigint::int AS t FROM live_places WHERE user_id=$1", me)
    return {**r, "to": S.q("SELECT u.id, u.name FROM live_to l JOIN users u ON u.id=l.viewer WHERE l.user_id=$1 ORDER BY u.name", me)} if r else None
def api_live(body, user):
    _tidy(); me = user["id"]
    rows = S.q(f"""SELECT u.id, u.name, u.avatar, p.lat, p.lon, p.acc, extract(epoch FROM p.at)::bigint::int AS t, extract(epoch FROM p.until)::bigint::int AS until FROM live_to l JOIN live_places p ON p.user_id=l.user_id JOIN users u ON u.id=p.user_id
        WHERE l.viewer=$1 AND {mero_people.free('$1', 'u.id')} AND EXISTS (SELECT 1 FROM friendships f WHERE f.status='accepted' AND ((f.requester=$1 AND f.addressee=u.id) OR (f.addressee=$1 AND f.requester=u.id))) ORDER BY u.name""", me)
    return {"now": int(time.time()), "mine": _own(me), "others": [{**r, "lat": float(r["lat"]) if r["lat"] is not None else None, "lon": float(r["lon"]) if r["lon"] is not None else None} for r in rows]}
def api_live_start(body, user):
    me = user["id"]; mins = int(body.get("minutes") or 0); to = [int(x) for x in (body.get("to") or [])[:100] if str(x).isdigit()]
    if mins not in (15, 60, 480): raise S.ApiError(400, "समय छान्नुहोस्।")
    to = [i for i in dict.fromkeys(to) if i != me and S.are_friends(me, i)]
    if not to: raise S.ApiError(400, "कम्तीमा एक जना साथी छान्नुहोस्।")
    S.q("DELETE FROM live_places WHERE user_id=$1", me); S.q("INSERT INTO live_places(user_id,until) VALUES($1,now()+make_interval(mins=>$2::int))", me, mins)
    for i in to: S.q("INSERT INTO live_to(user_id,viewer) VALUES($1,$2)", me, i)
    return api_live({}, user)
def api_live_at(body, user):
    """A new place; it takes the seat of the one before. Answers whether the showing still goes on."""
    _tidy()
    try: lat, lon, acc = float(body.get("lat")), float(body.get("lon")), min(100000, max(0, int(float(body.get("acc") or 0))))
    except (TypeError, ValueError): raise S.ApiError(400, "अनुरोध मिलेन।")
    if not (-90 <= lat <= 90 and -180 <= lon <= 180): raise S.ApiError(400, "अनुरोध मिलेन।")
    r = S.q1("UPDATE live_places SET lat=$2::float8, lon=$3::float8, acc=$4::int, at=now() WHERE user_id=$1 RETURNING extract(epoch FROM until)::bigint::int AS until", user["id"], lat, lon, acc)
    return {"on": bool(r), "until": r["until"] if r else 0}
def api_live_stop(body, user): S.q("DELETE FROM live_places WHERE user_id=$1", user["id"]); return {"ok": True}
def api_live_leave(body, user): S.q("DELETE FROM live_to WHERE viewer=$1 AND user_id=$2", user["id"], int(body.get("id") or 0)); return {"ok": True}      # does not want to see it
