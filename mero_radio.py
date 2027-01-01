"""Mero Diary · one's own radio for one's friends: a name, a number on the dial, and a voice that is heard now or not at all.

The sound is never written to the disk or the database. The last few seconds lie in memory on their way to those who listen, and go with the end of the talk."""
import base64, binascii, json, re, threading, time
import mero_people

S = None
LOW, HIGH = 1090, 1200          # 109.0–120.0: above the real FM band, so nobody takes it for one
PACK, KEEP, EARS, LONGEST, SILENT = 8100, 32, 60, 2 * 3600, 25
HOLD = 4                        # seconds a listener's question waits for the next piece of the voice
FEEL = ("love", "clap", "laugh", "wow")
SCHEMA = [
    "CREATE TABLE IF NOT EXISTS radios (user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, name TEXT NOT NULL, freq INTEGER NOT NULL, who TEXT NOT NULL DEFAULT 'friends', last_at TIMESTAMPTZ, told_at TIMESTAMPTZ, air BOOLEAN NOT NULL DEFAULT false)",
    "CREATE TABLE IF NOT EXISTS radio_to (user_id INTEGER NOT NULL REFERENCES radios(user_id) ON DELETE CASCADE, viewer INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, PRIMARY KEY (user_id, viewer))",
    "CREATE TABLE IF NOT EXISTS radio_quiet (viewer INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, PRIMARY KEY (viewer, user_id))",
    "UPDATE radios SET air=false WHERE air",        # the voices were in memory: a new start of the server finds nobody speaking
]
AIR, LOCK = {}, threading.Lock()
# which public station somebody listens to now: only the directory's number of the station, in memory, gone ten minutes after the last word of it
NOW, FRESH = {}, 600
# whose radio $1 may hear (r = radios): friends only, those chosen when some were chosen, nobody who is blocked
def allowed(me="$1"): return f"""EXISTS (SELECT 1 FROM friendships f WHERE f.status='accepted' AND ((f.requester={me} AND f.addressee=r.user_id) OR (f.addressee={me} AND f.requester=r.user_id)))
    AND (r.who='friends' OR EXISTS (SELECT 1 FROM radio_to t WHERE t.user_id=r.user_id AND t.viewer={me})) AND {mero_people.free(me, 'r.user_id')}"""

def init(server):
    global S
    S = server
    for x in SCHEMA: S.q(x)
    threading.Thread(target=_watch, daemon=True).start()

class Air:
    def __init__(self, uid): self.uid, self.began, self.beat, self.n, self.packs, self.ears, self.talk, self.t, self.mute, self.more, self.want, self.late = uid, time.time(), time.time(), 0, [], {}, [], 0, False, threading.Condition(LOCK), 1, {}
    def here(self):
        now = time.time()
        for k in [k for k, v in list(self.ears.items()) if now - v["at"] > 12]: self.ears.pop(k, None)
        return self.ears

def _end(uid):
    with LOCK: a = AIR.pop(uid, None)
    if a:
        with LOCK: a.over = True; a.more.notify_all()
        S.q("UPDATE radios SET air=false, last_at=now() WHERE user_id=$1", uid)
def _watch():
    """Ends the radio of a phone that went silent, and one that has spoken for two hours."""
    while True:
        time.sleep(5); now = time.time()
        for uid, a in list(AIR.items()):
            if now - a.beat > SILENT or now - a.began > LONGEST:
                try: _end(uid)
                except Exception as e: print("[radio]", e, flush=True)
                finally: S.give_back()

def _mine(me):
    r = S.q1("SELECT name, freq, who FROM radios WHERE user_id=$1", me)
    return {**r, "live": me in AIR, "to": [x["viewer"] for x in S.q("SELECT viewer FROM radio_to WHERE user_id=$1", me)]} if r else None
def api_radio(body, user):
    me = user["id"]; out = []
    for r in S.q(f"""SELECT r.user_id AS id, u.name, u.avatar, r.name AS radio, r.freq, extract(epoch FROM r.last_at)::bigint::int AS last, (q.viewer IS NOT NULL)::int AS quiet FROM radios r JOIN users u ON u.id=r.user_id AND u.blocked_at IS NULL
            LEFT JOIN radio_quiet q ON q.viewer=$1 AND q.user_id=r.user_id WHERE r.user_id<>$1 AND {allowed()} ORDER BY r.freq""", me):
        a = AIR.get(r["id"]); out.append({**r, "live": bool(a), "began": int(a.began) if a else 0, "ears": len(a.here()) if a else 0})
    return {"now": int(time.time()), "mine": _mine(me), "friends": out, "tuned": _tuned(me)}
def _tuned(me):
    """Friends (and others who chose "everyone") listening to a station now."""
    t = time.time()
    with LOCK:
        for k in [k for k, v in NOW.items() if t - v["at"] > FRESH]: NOW.pop(k, None)
        l = {k: v for k, v in NOW.items() if k != me}
    if not l: return []
    return [{"id": r["id"], "name": r["name"], "avatar": r["avatar"] if r["pal"] else None, "pal": bool(r["pal"]), "st": l[r["id"]]["st"], "since": int(l[r["id"]]["since"])} for r in S.q(f"""SELECT u.id, u.name, u.avatar,
        (EXISTS (SELECT 1 FROM friendships f WHERE f.status='accepted' AND ((f.requester=$1 AND f.addressee=u.id) OR (f.addressee=$1 AND f.requester=u.id))))::int AS pal
        FROM users u WHERE u.id = ANY($2::int[]) AND u.blocked_at IS NULL AND {mero_people.free('$1', 'u.id')} ORDER BY 4 DESC, u.name LIMIT 200""", me, "{" + ",".join(str(k) for k in l) + "}") if r["pal"] or l[r["id"]]["who"] == "all"][:40]
def api_on(body, user):
    """The phone says which station plays, or that none does."""
    me = user["id"]; st = str(body.get("st") or "")
    with LOCK:
        if not st or body.get("who") not in ("friends", "all"): NOW.pop(me, None); return {"ok": True}
        if not re.fullmatch(r"[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}", st): raise S.ApiError(400, "अनुरोध मिलेन।")
        o = NOW.get(me); NOW[me] = {"st": st, "who": body["who"], "at": time.time(), "since": o["since"] if o and o["st"] == st else time.time()}
    return {"ok": True}
def api_save(body, user):
    me = user["id"]; name = " ".join(str(body.get("name") or "").split())[:24]; freq = int(body.get("freq") or 0); who = "some" if body.get("who") == "some" else "friends"
    if len(name) < 2: raise S.ApiError(400, "रेडियोको नाम लेख्नुहोस्।")
    if not LOW <= freq <= HIGH: raise S.ApiError(400, "नम्बर छान्नुहोस्।")
    if S.q1(f"SELECT 1 AS x FROM radios r WHERE r.user_id<>$1 AND r.freq=$2 AND {allowed()}", me, freq): raise S.ApiError(409, "यो नम्बर साथीले लिइसक्नुभयो। अर्को छान्नुहोस्।")
    to = [i for i in dict.fromkeys(int(x) for x in (body.get("to") or [])[:300] if str(x).isdigit()) if i != me and S.are_friends(me, i)] if who == "some" else []
    if who == "some" and not to: raise S.ApiError(400, "कम्तीमा एक जना साथी छान्नुहोस्।")
    S.q("INSERT INTO radios(user_id,name,freq,who) VALUES($1,$2,$3,$4) ON CONFLICT (user_id) DO UPDATE SET name=EXCLUDED.name, freq=EXCLUDED.freq, who=EXCLUDED.who", me, name, freq, who)
    S.q("DELETE FROM radio_to WHERE user_id=$1", me)
    for i in to: S.q("INSERT INTO radio_to(user_id,viewer) VALUES($1,$2)", me, i)
    return api_radio({}, user)

# ── the one who speaks ──
def api_start(body, user):
    me = user["id"]
    if not S.q1("SELECT 1 AS x FROM radios WHERE user_id=$1", me): raise S.ApiError(400, "पहिले आफ्नो रेडियो बनाउनुहोस्।")
    with LOCK: AIR[me] = Air(me)
    # friends are told once in half an hour, however often it is started again
    S.q("UPDATE radios SET air=true, last_at=now(), told_at=CASE WHEN told_at>now()-interval '30 minutes' THEN told_at ELSE now() END WHERE user_id=$1", me); return {"ok": True, "quick": 2}
def api_say(body, user):
    a = AIR.get(user["id"])
    if not a: return {"on": False}
    l = [x for x in (body.get("l") if isinstance(body.get("l"), list) else [body.get("s")]) if x][:16]      # "l": some short pieces at once; "s": one of a whole second (phones before v357)
    for s in l:
        try: n = len(base64.b64decode(s, validate=True))
        except (binascii.Error, ValueError, TypeError): raise S.ApiError(400, "अनुरोध मिलेन।")
        if not 4 < n <= PACK: raise S.ApiError(400, "अनुरोध मिलेन।")
    with LOCK:
        a.beat = time.time(); was, a.mute = a.mute, bool(body.get("mute"))
        seq = int(body.get("q") or 0)      # several pieces are on the way at once: they are put back in their order, and one that stays away is not waited for long
        if seq:
            if seq >= a.want: a.late[seq] = l
            l = []
            while a.late and (a.want in a.late or len(a.late) > 3):
                a.want = a.want if a.want in a.late else min(a.late); l += a.late.pop(a.want); a.want += 1
        for s in l: a.n += 1; a.packs = [*a.packs, (a.n, s)][-KEEP:]
        if l or was != a.mute: a.more.notify_all()
        after = int(body.get("after") or 0); return {"on": True, "op": int(all(v.get("op") for v in a.here().values())), "began": int(a.began), "ears": [{"id": k, "name": v["name"]} for k, v in list(a.here().items())], "talk": [t for t in a.talk if t["t"] > after]}
def api_stop(body, user): _end(user["id"]); return {"ok": True}

# ── those who listen ──
def _ear(a, user):
    """The seat of a listener. Whether one may listen is asked of the database again every ten seconds, so a friend removed or blocked is out at once."""
    me = user["id"]; e = a.ears.get(me); now = time.time()
    if e and now - e["ok"] < 10: e["at"] = now; return e
    if not S.q1(f"SELECT 1 AS x FROM radios r WHERE r.user_id=$2 AND {allowed()}", me, a.uid): a.ears.pop(me, None); raise S.ApiError(404, "यो रेडियो भेटिएन।")
    away = {x["i"] for x in S.q("SELECT blocked AS i FROM blocks WHERE blocker=$1 UNION SELECT blocker FROM blocks WHERE blocked=$1", me)}
    with LOCK:
        if not e and len(a.here()) >= EARS: raise S.ApiError(429, "अहिले धेरै जना सुन्दै हुनुहुन्छ। एकछिनपछि आउनुहोस्।")
        e = a.ears[me] = {"name": user["name"], "at": now, "ok": now, "away": away, "said": (e or {}).get("said", []), "op": (e or {}).get("op", 0)}
    return e
def api_hear(body, user):
    a = AIR.get(int(body.get("id") or 0))
    if not a: return {"on": False}
    e = _ear(a, user); e["op"] = 1 if body.get("op") else 0; after = int(body.get("n") or 0); since = int(body.get("after") or 0); wait = bool(body.get("wait")); S.give_back()      # no database is held while one waits
    with LOCK:
        if wait and after: quiet = a.mute; a.more.wait_for(lambda: a.n > after or a.mute != quiet or getattr(a, "over", False) or any(t["t"] > since for t in a.talk), HOLD)
        if getattr(a, "over", False): return {"on": False}
        size, tail = 0, 0                                     # who comes now begins with the last second or two
        for x in reversed(a.packs):
            if size >= (5000 if wait else 15000): break
            size += len(x[1]) * 3 // 4; tail += 1
        p = [x for x in a.packs if x[0] > after] if after and after <= a.n else a.packs[len(a.packs) - tail:]
        return {"on": True, "w": 1, "n": a.n, "s": [x[1] for x in p if e["op"] or not _opus(x[1])], "mute": a.mute, "began": int(a.began), "ears": len(a.here()), "talk": [t for t in a.talk if t["t"] > since and t["id"] not in e["away"]]}
def _opus(s):
    """A piece in the newer, clearer way of packing says so in its third byte; a phone that cannot read it is not given it."""
    try: return base64.b64decode(s[:4])[2] == 255
    except (binascii.Error, ValueError, IndexError): return False
STAY = 110      # seconds one line of listening stays open; the phone then opens the next and loses nothing
def stream(body, user):
    """The same as api_hear, over and over on one open line: the voice goes on the moment it comes, without being asked for."""
    end = time.time() + STAY; b = {**body, "wait": 1}
    while True:
        r = api_hear(b, user); yield (json.dumps(r, ensure_ascii=False) + "\n").encode()
        if not r["on"] or time.time() > end: return
        b["n"] = r["n"]; b["after"] = max([int(b.get("after") or 0), *[t["t"] for t in r["talk"]]])
        if not r["n"]: time.sleep(.2)
def api_tell(body, user):
    """A feeling or a line to the one who speaks; every listener sees it, and it goes with the end of the talk."""
    me = user["id"]; uid = int(body.get("id") or 0) or me; a = AIR.get(uid)
    if not a: return {"on": False}
    e = _ear(a, user) if uid != me else a.__dict__.setdefault("own", {"said": []}); now = time.time(); e["said"] = [x for x in e["said"] if now - x < 20]
    k = body.get("kind") or ""; w = " ".join(str(body.get("words") or "").split())[:140]
    if k and k not in FEEL or not k and not w: raise S.ApiError(400, "अनुरोध मिलेन।")
    if len(e["said"]) >= 8: raise S.ApiError(429, "अलि बिस्तारै।")
    e["said"].append(now)
    with LOCK: a.t += 1; a.talk = [*a.talk, {"t": a.t, "id": me, "name": user["name"], "kind": k, "words": "" if k else w}][-40:]; a.more.notify_all()
    return {"on": True}
def api_leave(body, user):
    a = AIR.get(int(body.get("id") or 0))
    if a: a.ears.pop(user["id"], None)
    return {"ok": True}
def api_quiet(body, user):
    me, i = user["id"], int(body.get("id") or 0)
    if body.get("on") and S.q1("SELECT 1 AS x FROM users WHERE id=$1", i): S.q("INSERT INTO radio_quiet(viewer,user_id) VALUES($1,$2) ON CONFLICT DO NOTHING", me, i)
    else: S.q("DELETE FROM radio_quiet WHERE viewer=$1 AND user_id=$2", me, i)
    return {"ok": True}
# one line for the news (mero_talk.api_brief): friends who are speaking now
def brief(): return f"UNION ALL SELECT 'radio', r.name, r.told_at, r.user_id, NULL FROM radios r WHERE r.air AND r.told_at IS NOT NULL AND r.user_id<>$1 AND NOT EXISTS (SELECT 1 FROM radio_quiet q WHERE q.viewer=$1 AND q.user_id=r.user_id) AND {allowed()}"
