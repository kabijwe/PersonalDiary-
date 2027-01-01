"""Mero Diary · which pages come first in the feed.

Each page gets one number: how new it is, how near its writer is to the reader (feelings, comments and messages between the two), how much it is talked about, and
whether the reader has already had it before his eyes. Then no writer may fill the top alone. The order is made once for a visit, so nothing jumps while scrolling.
Nothing is learned about what a page says, and there is nothing in it that one could pay for."""
import math, secrets, threading, time
import mero_people

S = None
KEPT, LOCK, LIFE, MOST = {}, threading.Lock(), 1800, 600

def init(server):
    global S
    S = server

VISIBLE = """(p.user_id = $1 OR p.visibility='public' OR (p.visibility='friends' AND EXISTS (SELECT 1 FROM friendships f WHERE f.status='accepted' AND
    ((f.requester=$1 AND f.addressee=p.user_id) OR (f.addressee=$1 AND f.requester=p.user_id)))))"""

def score(r, near, pal, me):
    """r: one page as a dict of age (hours), reacts, comments, pics, saw (0/1), talk (comments since it was seen)."""
    s = (1 + r["age"] / 30) ** -1.3 * (1 + .25 * math.log1p(r["reacts"] + 2 * r["comments"])) * (1.12 if r["pics"] else 1)
    if r["user_id"] == me: return s * (.9 if r["age"] < 24 else .3)
    s *= 1 + .5 * math.log1p(near) if pal else .45
    return s * (1 if not r["saw"] else .6 if r["talk"] else .15)

def mix(l):
    """l: [(score, writer, id)] → ids; a writer who has just been shown waits a little."""
    l = sorted(l, reverse=True); out, last = [], []
    while l:
        best = max(range(min(len(l), 40)), key=lambda i: l[i][0] * .66 ** last[-3:].count(l[i][1]))
        s, w, i = l.pop(best); out.append(i); last.append(w)
    return out

def order(me):
    rows = S.q(f"""SELECT p.id, p.user_id, greatest(0, extract(epoch FROM now()-p.first_at)/3600)::int AS age,
            (SELECT count(*) FROM reactions r WHERE r.post_id=p.id)::int AS reacts, (SELECT count(*) FROM comments c WHERE c.post_id=p.id)::int AS comments, (SELECT count(*) FROM post_media m WHERE m.post_id=p.id)::int AS pics,
            (v.user_id IS NOT NULL)::int AS saw, (CASE WHEN v.user_id IS NULL THEN 0 ELSE (SELECT count(*) FROM comments c WHERE c.post_id=p.id AND c.user_id<>$1 AND c.created_at>v.at) END)::int AS talk
        FROM shared_posts p LEFT JOIN post_views v ON v.post_id=p.id AND v.user_id=$1 WHERE {VISIBLE} AND {mero_people.free('$1', 'p.user_id')} ORDER BY p.first_at DESC, p.id DESC LIMIT {MOST}""", me)
    pals = {r["i"] for r in S.q("SELECT CASE WHEN requester=$1 THEN addressee ELSE requester END AS i FROM friendships WHERE status='accepted' AND (requester=$1 OR addressee=$1)", me)}
    near = {}
    for sql, w in (("SELECT p.user_id AS i, count(*)::int AS n FROM reactions r JOIN shared_posts p ON p.id=r.post_id WHERE r.user_id=$1 AND r.created_at>now()-interval '60 days' GROUP BY 1", 1),
                   ("SELECT p.user_id AS i, count(*)::int AS n FROM comments c JOIN shared_posts p ON p.id=c.post_id WHERE c.user_id=$1 AND c.created_at>now()-interval '60 days' GROUP BY 1", 2),
                   ("SELECT CASE WHEN sender=$1 THEN receiver ELSE sender END AS i, count(*)::int AS n FROM messages WHERE (sender=$1 OR receiver=$1) AND created_at>now()-interval '14 days' GROUP BY 1", .3)):
        for r in S.q(sql, me): near[r["i"]] = near.get(r["i"], 0) + r["n"] * w
    return mix([(score(r, near.get(r["user_id"], 0), r["user_id"] in pals, me), r["user_id"], r["id"]) for r in rows])

def page(me, cursor, n):
    """The next n ids and the cursor after them; the order is kept for half an hour."""
    now = time.time(); key, at = "", 0
    if cursor: key, at = cursor[0], cursor[1]
    with LOCK:
        for k in [k for k, v in KEPT.items() if now - v[0] > LIFE]: KEPT.pop(k, None)
        kept = KEPT.get((me, key)) if key else None
    if not kept:
        if not key: key = secrets.token_hex(4)
        kept = (now, order(me))
        with LOCK:
            if len(KEPT) > 3000: KEPT.clear()
            KEPT[(me, key)] = kept
    ids = kept[1]; return ids[at:at + n], f"r|{key}|{at + n}" if at + n < len(ids) else None
