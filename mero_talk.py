"""Mero Diary · what friends answer to a shared page: six feelings, comments one can correct, and one list of all that happened to one's own pages."""
import time
import mero_people, mero_radio

S = None
KINDS = ("love", "clap", "laugh", "wow", "bow", "sad")
SCHEMA = [
    "ALTER TABLE reactions ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'love'",
    "CREATE INDEX IF NOT EXISTS reactions_at ON reactions(post_id, created_at DESC)",
    "ALTER TABLE comments ADD COLUMN IF NOT EXISTS edited_at TIMESTAMPTZ",
    "ALTER TABLE comments ADD COLUMN IF NOT EXISTS reply_to INTEGER REFERENCES comments(id) ON DELETE SET NULL",
    "ALTER TABLE friendships ADD COLUMN IF NOT EXISTS accepted_at TIMESTAMPTZ",
    "CREATE TABLE IF NOT EXISTS post_views (post_id INTEGER NOT NULL REFERENCES shared_posts(id) ON DELETE CASCADE, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY (post_id, user_id))",
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS news_seen TIMESTAMPTZ NOT NULL DEFAULT now()",
]
def init(server):
    global S
    S = server
    for x in SCHEMA: S.q(x)

def _ids(v): return [int(x) for x in (v if isinstance(v, list) else [])[:40] if str(x).isdigit()]
def tally(ids, me):
    """{post: {likes, kinds, mine, comments}} without those from whom one has turned away."""
    out = {i: {"likes": 0, "kinds": {}, "mine": "", "comments": 0, "views": 0} for i in ids}
    if not ids: return out
    for r in S.q(f"SELECT post_id, kind, count(*)::int AS n, (count(*) FILTER (WHERE user_id=$1))::int AS me FROM reactions WHERE post_id=ANY($2::int[]) AND {mero_people.free('$1', 'user_id')} GROUP BY 1,2", me, "{" + ",".join(map(str, ids)) + "}"):
        o = out[r["post_id"]]; o["likes"] += r["n"]; o["kinds"][r["kind"]] = r["n"]; o["mine"] = r["kind"] if r["me"] else o["mine"]
    for r in S.q(f"SELECT post_id, count(*)::int AS n FROM comments WHERE post_id=ANY($2::int[]) AND {mero_people.free('$1', 'user_id')} GROUP BY 1", me, "{" + ",".join(map(str, ids)) + "}"): out[r["post_id"]]["comments"] = r["n"]
    for r in S.q("SELECT post_id, count(*)::int AS n FROM post_views WHERE post_id=ANY($1::int[]) GROUP BY 1", "{" + ",".join(map(str, ids)) + "}"): out[r["post_id"]]["views"] = r["n"]      # how many, never who
    return out
def lasts(ids, me):
    """The two newest comments of each page, shown under it."""
    if not ids: return {}
    out = {}
    for r in S.q(f"""SELECT * FROM (SELECT c.post_id, c.id, c.body, c.user_id, extract(epoch FROM c.created_at)::bigint::int AS t, u.name, row_number() OVER (PARTITION BY c.post_id ORDER BY c.created_at DESC, c.id DESC) AS n
            FROM comments c JOIN users u ON u.id=c.user_id WHERE c.post_id=ANY($2::int[]) AND {mero_people.free('$1', 'c.user_id')}) x WHERE n<3 ORDER BY post_id, n""", me, "{" + ",".join(map(str, ids)) + "}"):
        one = {"name": r["name"], "body": r["body"][:160], "uid": r["user_id"], "t": r["t"]}
        if r["post_id"] in out: out[r["post_id"]]["prev"] = one      # the one before it: phones of before v359 look only at the newest
        else: out[r["post_id"]] = one
    return out

def api_react(body, user):
    p = S.visible_post(body.get("post_id"), user); k = body.get("kind") or ""
    if k and k not in KINDS: raise S.ApiError(400, "अनुरोध मिलेन।")
    if k: S.q("INSERT INTO reactions(post_id,user_id,kind) VALUES($1,$2,$3) ON CONFLICT (post_id,user_id) DO UPDATE SET kind=EXCLUDED.kind", p["id"], user["id"], k)
    else: S.q("DELETE FROM reactions WHERE post_id=$1 AND user_id=$2", p["id"], user["id"])
    return tally([p["id"]], user["id"])[p["id"]]
def api_reactions(body, user, qs=None):
    p = S.visible_post((qs or {}).get("post_id", ["0"])[0], user)
    return {"people": S.q(f"SELECT u.id, u.name, u.avatar, r.kind FROM reactions r JOIN users u ON u.id=r.user_id WHERE r.post_id=$1 AND {mero_people.free('$2', 'u.id')} ORDER BY r.created_at DESC LIMIT 200", p["id"], user["id"])}

def comments(p, user):
    rows = S.q(f"""SELECT c.id, c.body, c.user_id, c.created_at, (c.edited_at IS NOT NULL)::int AS edited, extract(epoch FROM c.created_at)::bigint::int AS t, u.name, u.avatar, v.name AS to_name, left(d.body, 80) AS to_body
        FROM comments c JOIN users u ON u.id=c.user_id LEFT JOIN comments d ON d.id=c.reply_to AND {mero_people.free('$2', 'd.user_id')} LEFT JOIN users v ON v.id=d.user_id WHERE c.post_id=$1 AND {mero_people.free('$2', 'c.user_id')} ORDER BY c.created_at, c.id LIMIT 500""", p["id"], user["id"])
    me = user["id"]; faces = {str(r["user_id"]): r["avatar"] or "" for r in rows}
    return {"comments": [{"id": r["id"], "body": r["body"], "name": r["name"], "uid": r["user_id"], "mine": r["user_id"] == me, "can_delete": me in (r["user_id"], p["user_id"]), "created": r["created_at"], "t": r["t"], "edited": bool(r["edited"]),
                          **({"to": {"name": r["to_name"], "body": r["to_body"]}} if r["to_name"] else {})} for r in rows], "faces": faces}
def api_add(body, user):
    p = S.visible_post(body.get("post_id"), user); text = str(body.get("body") or "").strip()[:1000]; to = int(body.get("reply_to") or 0) or None
    if not text: raise S.ApiError(400, "कमेन्ट खाली छ।")
    if S.q1("SELECT count(*)::int AS n FROM comments WHERE user_id=$1 AND created_at>now()-interval '1 minute'", user["id"])["n"] >= 15: raise S.ApiError(429, "अलि बिस्तारै। एक मिनेटपछि लेख्नुहोस्।")
    if to and not S.q1("SELECT 1 AS x FROM comments WHERE id=$1 AND post_id=$2", to, p["id"]): to = None
    S.q("INSERT INTO comments(post_id,user_id,body,reply_to) VALUES($1,$2,$3,$4)", p["id"], user["id"], text, to)
    return comments(p, user)
def api_edit(body, user):
    c = S.q1("SELECT * FROM comments WHERE id=$1 AND user_id=$2", int(body.get("id") or 0), user["id"]); text = str(body.get("body") or "").strip()[:1000]
    if not c: raise S.ApiError(404, "कमेन्ट भेटिएन।")
    if not text: raise S.ApiError(400, "कमेन्ट खाली छ।")
    p = S.visible_post(c["post_id"], user)
    if text != c["body"]: S.q("UPDATE comments SET body=$2, edited_at=now() WHERE id=$1", c["id"], text)
    return comments(p, user)

SEEN_BY = """(p.visibility='public' OR (p.visibility='friends' AND EXISTS (SELECT 1 FROM friendships f WHERE f.status='accepted' AND ((f.requester=$1 AND f.addressee=p.user_id) OR (f.addressee=$1 AND f.requester=p.user_id)))))"""
def api_pulse(body, user):
    """What changed while the feed was open: numbers of the pages on the screen, how many new pages, how much news."""
    me, ids = user["id"], _ids(body.get("ids")); mine = [r["id"] for r in S.q("SELECT * FROM shared_posts WHERE id=ANY($1::int[])", "{" + ",".join(map(str, ids)) + "}") if S.can_view(me, r)] if ids else []
    seen = _ids(body.get("seen"))
    if seen:
        for r in S.q("SELECT * FROM shared_posts WHERE id=ANY($1::int[]) AND user_id<>$2", "{" + ",".join(map(str, seen)) + "}", me):
            if S.can_view(me, r): S.q("INSERT INTO post_views(post_id,user_id) VALUES($1,$2) ON CONFLICT DO NOTHING", r["id"], me)
    since = min(max(int(body.get("since") or 0), int(time.time()) - 86400), int(time.time()) + 5) if body.get("since") else 0
    fresh = S.q1(f"SELECT count(*)::int AS n FROM shared_posts p WHERE p.user_id<>$1 AND p.first_at>to_timestamp($2::bigint) AND {SEEN_BY} AND {mero_people.free('$1', 'p.user_id')}", me, since)["n"] if since else 0
    now_, tail = tally(mine, me), lasts(mine, me)
    for i in now_: now_[i]["last"] = tail.get(i)
    return {"posts": now_, "gone": [i for i in ids if i not in mine], "fresh": fresh, "now": int(time.time()), "news": unseen(me)}

NEWS = f"""SELECT * FROM (
    SELECT 'react' AS k, r.kind AS what, r.created_at AS at, r.user_id AS who, p.id AS post, p.title, left(p.content,60) AS line FROM reactions r JOIN shared_posts p ON p.id=r.post_id WHERE p.user_id=$1 AND r.user_id<>$1
    UNION ALL SELECT 'comment', left(c.body,140), c.created_at, c.user_id, p.id, p.title, left(p.content,60) FROM comments c JOIN shared_posts p ON p.id=c.post_id WHERE p.user_id=$1 AND c.user_id<>$1
    UNION ALL SELECT 'reply', left(c.body,140), c.created_at, c.user_id, p.id, p.title, left(p.content,60) FROM comments c JOIN comments d ON d.id=c.reply_to JOIN shared_posts p ON p.id=c.post_id WHERE d.user_id=$1 AND c.user_id<>$1 AND p.user_id<>$1
    UNION ALL SELECT 'friend', '', coalesce(f.accepted_at,f.created_at), f.addressee, NULL, '', '' FROM friendships f WHERE f.requester=$1 AND f.status='accepted' AND f.accepted_at IS NOT NULL) n WHERE {mero_people.free('$1', 'n.who')}"""
def unseen(me): return S.q1(f"SELECT count(*)::int AS n FROM ({NEWS}) x WHERE x.at>(SELECT news_seen FROM users WHERE id=$1)", me)["n"]
def api_news(body, user, qs=None):
    rows = S.q(f"SELECT x.k, x.what, x.who, x.post, x.title, x.line, extract(epoch FROM x.at)::bigint::int AS t, (x.at>m.news_seen)::int AS new, u.name, u.avatar FROM ({NEWS}) x JOIN users u ON u.id=x.who JOIN users m ON m.id=$1 ORDER BY x.at DESC LIMIT 40", user["id"])
    faces = {str(r["who"]): r["avatar"] or "" for r in rows}
    return {"rows": [{k: v for k, v in r.items() if k != "avatar"} for r in rows], "faces": faces, "n": unseen(user["id"])}
def api_news_seen(body, user): S.q("UPDATE users SET news_seen=now() WHERE id=$1", user["id"]); return {"ok": True}
def api_one(body, user, qs=None):
    """One page by itself, opened from the news."""
    p = S.visible_post((qs or {}).get("id", ["0"])[0], user); return S.api_feed({}, user, {"post": [str(p["id"])]})

SIGN = {"love": "❤️", "clap": "👏", "laugh": "😄", "wow": "😮", "bow": "🙏", "sad": "😢"}
SAY = {"ne": {"react": "{0}ले तपाईंको पानामा {1} दिनुभयो", "comment": "{0}ले तपाईंको पानामा कमेन्ट गर्नुभयो", "reply": "{0}ले तपाईंलाई उत्तर दिनुभयो", "friend": "{0} अब तपाईंको साथी", "ask": "{0}ले साथी अनुरोध पठाउनुभयो", "msg": "{0}ले सन्देश पठाउनुभयो", "live": "{0}ले आफ्नो ठाउँ देखाउँदै हुनुहुन्छ", "radio": "{0} रेडियोमा बोल्दै हुनुहुन्छ", "many": "{0} नयाँ सूचना"},
       "en": {"react": "{0} gave {1} to your page", "comment": "{0} commented on your page", "reply": "{0} replied to you", "friend": "{0} is now your friend", "ask": "{0} wants to be your friend", "msg": "{0} sent you a message", "live": "{0} is showing you where they are", "radio": "{0} is speaking on the radio", "many": "{0} new notifications"}}
def api_brief(body, user, qs=None):
    """What is new since a moment, short: for the card inside the app and, with ?say=, ready words for the phone's own notification (who and what kind, never what was written)."""
    qs = qs or {}; me = user["id"]; now = int(time.time()); at = qs.get("since", ["0"])[0]; since = min(max(int(at) if at.isdigit() else 0, now - 7 * 86400), now + 5); say = SAY.get(qs.get("say", [""])[0]); free = mero_people.free
    rows = S.q(f"""SELECT x.k, x.what, x.who, x.post, ceil(extract(epoch FROM x.at))::bigint::int AS t, u.name{"" if say else ", u.avatar"} FROM (
        SELECT * FROM (SELECT k, what, at, who, post FROM ({NEWS}) n1 WHERE at>(SELECT news_seen FROM users WHERE id=$1)) n2
        UNION ALL SELECT 'ask', '', f.created_at, f.requester, NULL FROM friendships f WHERE f.addressee=$1 AND f.status='pending' AND {free('$1', 'f.requester')}
        UNION ALL SELECT 'live', '', p.began, p.user_id, NULL FROM live_to l JOIN live_places p ON p.user_id=l.user_id WHERE l.viewer=$1 AND p.until>now() AND {free('$1', 'p.user_id')}
        {mero_radio.brief()}
        UNION ALL SELECT 'msg', count(*)::text, max(m.created_at), m.sender, NULL FROM messages m WHERE m.receiver=$1 AND m.read_at IS NULL AND {free('$1', 'm.sender')} GROUP BY m.sender) x
        JOIN users u ON u.id=x.who WHERE x.at>to_timestamp($2::bigint) ORDER BY x.at DESC LIMIT 20""", me, since)
    out = {"now": max([now] + [r["t"] for r in rows]), "n": unseen(me), "asks": S.q1(f"SELECT count(*)::int AS n FROM friendships f WHERE f.addressee=$1 AND f.status='pending' AND {free('$1', 'f.requester')}", me)["n"],
           "msgs": S.q1(f"SELECT count(*)::int AS n FROM messages m WHERE m.receiver=$1 AND m.read_at IS NULL AND {free('$1', 'm.sender')}", me)["n"]}
    if say:
        lines = [say[r["k"]].format(r["name"][:40], SIGN.get(r["what"], "")) for r in rows]; n = len(lines); digits = str(n).translate(str.maketrans("0123456789", "०१२३४५६७८९")) if say is SAY["ne"] else str(n)
        return {**out, "title": say["many"].format(digits) if n > 1 else "Mero Diary", "lines": lines[:6]}
    for i, r in enumerate(rows):
        if i: r.pop("avatar", None)      # only the newest is shown with a face
    return {**out, "rows": rows}
