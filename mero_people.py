"""Mero Diary · people among themselves: who wants to be found, whom one does not want to meet, and what should be looked at by the keeper.

A report is the only case where the keeper reads something a person wrote, and only the piece that was reported; the one who reports is told so."""
import time

S = None
SCHEMA = [
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS listed BOOLEAN NOT NULL DEFAULT false",
    "CREATE TABLE IF NOT EXISTS blocks (blocker INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, blocked INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY (blocker, blocked))",
    "CREATE INDEX IF NOT EXISTS blocks_other ON blocks(blocked)",
    """CREATE TABLE IF NOT EXISTS reports (id SERIAL PRIMARY KEY, at TIMESTAMPTZ NOT NULL DEFAULT now(), reporter INTEGER REFERENCES users(id) ON DELETE SET NULL, target INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
       kind TEXT NOT NULL, ref INTEGER, reason TEXT NOT NULL DEFAULT '', words TEXT NOT NULL DEFAULT '', extra TEXT NOT NULL DEFAULT '', done_at TIMESTAMPTZ, done TEXT NOT NULL DEFAULT '')""",
]
def init(server):
    global S
    S = server
    for x in SCHEMA: S.q(x)

def apart(a, b):
    """True when either of the two has blocked the other."""
    return bool(S.q1("SELECT 1 AS x FROM blocks WHERE (blocker=$1 AND blocked=$2) OR (blocker=$2 AND blocked=$1)", a, b))
def free(me, col):   # for a WHERE: nobody from whom one of the two has turned away
    return f"NOT EXISTS (SELECT 1 FROM blocks b WHERE (b.blocker={me} AND b.blocked={col}) OR (b.blocker={col} AND b.blocked={me}))"

def _other(body, me):
    code = S.norm_code(str(body.get("code") or "")); u = S.q1("SELECT * FROM users WHERE friend_code=$1", code) if code else S.q1("SELECT * FROM users WHERE id=$1", int(body.get("id") or 0))
    if not u or u["id"] == me: raise S.ApiError(404, "मान्छे भेटिएन।")
    return u
def api_block(body, user):
    o = _other(body, user["id"])
    S.q("INSERT INTO blocks(blocker,blocked) VALUES($1,$2) ON CONFLICT DO NOTHING", user["id"], o["id"])
    S.q("DELETE FROM friendships WHERE (requester=$1 AND addressee=$2) OR (requester=$2 AND addressee=$1)", user["id"], o["id"])
    return {"ok": True, "message": f"{o['name']} लाई ब्लक गरियो।"}
def api_unblock(body, user): S.q("DELETE FROM blocks WHERE blocker=$1 AND blocked=$2", user["id"], int(body.get("id") or 0)); return {"ok": True}
def api_blocked(body, user, qs=None): return {"users": S.q("SELECT u.id, u.name FROM blocks b JOIN users u ON u.id=b.blocked WHERE b.blocker=$1 ORDER BY b.at DESC", user["id"])}
def api_listed(body, user): S.q("UPDATE users SET listed=$1 WHERE id=$2", bool(body.get("on")), user["id"]); return {"listed": bool(body.get("on"))}

WHY = {"abuse": "गाली वा धम्की", "sexual": "अश्लील", "child": "बालबालिकामाथि हानि", "fake": "नक्कली मान्छे वा ठगी", "spam": "अनावश्यक प्रचार", "other": "अरू"}
def api_report(body, user):
    kind, reason = body.get("kind"), body.get("reason")
    if kind not in ("post", "comment", "user") or reason not in WHY: raise S.ApiError(400, "कारण छान्नुहोस्।")
    if S.q1("SELECT count(*)::int AS n FROM reports WHERE reporter=$1 AND at>now()-interval '1 day'", user["id"])["n"] >= 20: raise S.ApiError(429, "आज धेरै रिपोर्ट भयो। भोलि प्रयास गर्नुहोस्।")
    ref, words = None, ""
    if kind == "post": p = S.visible_post(body.get("ref"), user); target, ref, words = p["user_id"], p["id"], (p["title"] + "\n" + p["content"]).strip()
    elif kind == "comment":
        c = S.q1("SELECT * FROM comments WHERE id=$1", int(body.get("ref") or 0))
        if not c: raise S.ApiError(404, "कमेन्ट भेटिएन।")
        S.visible_post(c["post_id"], user); target, ref, words = c["user_id"], c["id"], c["body"]
    else: target = _other(body, user["id"])["id"]
    if target == user["id"]: raise S.ApiError(400, "आफ्नै कुरा रिपोर्ट गर्न मिल्दैन।")
    if not S.q1("SELECT 1 AS x FROM reports WHERE reporter=$1 AND target=$2 AND kind=$3 AND ref IS NOT DISTINCT FROM $4::int AND done_at IS NULL", user["id"], target, kind, ref):
        S.q("INSERT INTO reports(reporter,target,kind,ref,reason,words,extra) VALUES($1,$2,$3,$4,$5,$6,$7)", user["id"], target, kind, ref, reason, words[:600], str(body.get("note") or "").strip()[:300])
    return {"ok": True, "message": "रिपोर्ट पुग्यो। सर्भर चलाउनेले हेर्छन्।"}

# ── for the keeper ──
def waiting(): return S.q1("SELECT count(*)::int AS n FROM reports WHERE done_at IS NULL")["n"]
def reports(qs=None):
    rows = S.q("""SELECT r.id, extract(epoch FROM r.at)::bigint::int AS t, r.kind, r.reason, r.words, r.extra, r.done, r.target, u.name AS who, (u.blocked_at IS NOT NULL)::int AS blocked, coalesce(v.name,'—') AS by,
        (SELECT count(DISTINCT x.reporter)::int FROM reports x WHERE x.target=r.target) AS many FROM reports r JOIN users u ON u.id=r.target LEFT JOIN users v ON v.id=r.reporter ORDER BY (r.done_at IS NOT NULL), r.at DESC LIMIT 60""")
    for r in rows: r["reason"] = WHY.get(r["reason"], "")
    return {"rows": rows, "n": waiting()}
def settle(body, admin):
    r = S.q1("SELECT * FROM reports WHERE id=$1", int(body.get("id") or 0)); a = body.get("act")
    if not r: raise S.ApiError(404, "रिपोर्ट भेटिएन।")
    u = S.q1("SELECT name, friend_code FROM users WHERE id=$1", r["target"]); who = f"{u['name']} · {u['friend_code']}"
    if a == "remove":
        if r["kind"] == "post": S.drop_media_files(S.q("SELECT path FROM post_media WHERE post_id=$1", r["ref"])); S.q("DELETE FROM shared_posts WHERE id=$1", r["ref"])
        elif r["kind"] == "comment": S.q("DELETE FROM comments WHERE id=$1", r["ref"])
        else: raise S.ApiError(400, "हटाउने कुरा छैन।")
        done = "हटाइयो"
    elif a == "block": admin.act({"id": r["target"], "act": "block", "why": "रिपोर्ट"}); done = "खाता रोकियो"
    elif a == "keep": done = "ठिकै छ"
    else: raise S.ApiError(400, "अनुरोध मिलेन।")
    S.q("UPDATE reports SET done_at=now(), done=$2 WHERE done_at IS NULL AND (id=$1 OR (target=$3 AND kind=$4 AND ref IS NOT DISTINCT FROM $5::int))", r["id"], done, r["target"], r["kind"], r["ref"]); admin.note("रिपोर्ट: " + done, who)
    return reports()
