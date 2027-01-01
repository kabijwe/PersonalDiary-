"""Mero Diary · who is here now: a friend's green dot, and how long ago he was last here.

Only friends see it, and only who shows himself sees others. That one is here lies in memory; when he leaves nothing is written but the time the server already keeps."""
import time
import mero_people

S = None
HERE, FRESH = {}, 100        # user: when the open app last said so (it says so every 45 seconds)
SCHEMA = ["ALTER TABLE users ADD COLUMN IF NOT EXISTS show_here BOOLEAN NOT NULL DEFAULT true"]

def init(server):
    global S
    S = server
    for x in SCHEMA: S.q(x)

def api_here(body, user):
    me, now = user["id"], time.time()
    if isinstance(body.get("show"), bool): S.q("UPDATE users SET show_here=$2 WHERE id=$1", me, "t" if body["show"] else "f")
    show = bool(S.q1("SELECT 1 AS x FROM users WHERE id=$1 AND show_here", me))
    if body.get("off") or not show: HERE.pop(me, None)
    else: HERE[me] = now
    if body.get("off"): return {"ok": True}
    if len(HERE) > 5000:
        for k in [k for k, t in list(HERE.items()) if now - t > FRESH]: HERE.pop(k, None)
    if not show: return {"simple": 1, "show": False, "on": [], "last": {}}
    on, last = [], {}
    for r in S.q(f"""SELECT u.id, extract(epoch FROM now()-u.last_seen)::bigint::int AS ago FROM friendships f JOIN users u ON u.id = CASE WHEN f.requester=$1 THEN f.addressee ELSE f.requester END
            WHERE f.status='accepted' AND (f.requester=$1 OR f.addressee=$1) AND u.show_here AND u.blocked_at IS NULL AND {mero_people.free('$1', 'u.id')}""", me):
        if now - HERE.get(r["id"], 0) < FRESH: on.append(r["id"])
        elif r["ago"] is not None and r["ago"] < 7 * 86400: last[r["id"]] = max(1, r["ago"] // 60)
    return {"simple": 1, "show": True, "on": on, "last": last}
