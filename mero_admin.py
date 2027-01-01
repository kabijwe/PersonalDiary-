"""Mero Diary · admin: the keeper's own page, at http://localhost:8080/admin on the machine the server runs on.

It answers only a browser on that very machine (a tunnel or another phone gets "not found"), and only after the admin password,
which is set in the terminal:  python server.py admin
What people write is never read here: the page knows how many things a person keeps and how much room they take, not what they say."""
import collections, getpass, glob, hmac, json, os, re, secrets, shutil, subprocess, sys, threading, time, urllib.request
import mero_keep, mero_ops, mero_people

S = None                                   # server.py itself, given at start
STARTED = time.time()
SEEN = collections.deque(maxlen=20000)     # (when, milliseconds, status) of the last requests
TOKENS, FAILS, LOCK = {}, [0, 0.0], threading.Lock()
KEEP = 12 * 3600
SCHEMA = [
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS last_seen TIMESTAMPTZ",
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS blocked_at TIMESTAMPTZ",
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS blocked_why TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS app TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS device TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS perms TEXT NOT NULL DEFAULT ''",
    "CREATE INDEX IF NOT EXISTS users_created ON users(created_at DESC)",
    "CREATE TABLE IF NOT EXISTS daily_active (day DATE NOT NULL, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, PRIMARY KEY (day, user_id))",
    "CREATE TABLE IF NOT EXISTS app_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)",
    "CREATE TABLE IF NOT EXISTS admin_log (id SERIAL PRIMARY KEY, at TIMESTAMPTZ NOT NULL DEFAULT now(), what TEXT NOT NULL, who TEXT NOT NULL DEFAULT '')",
]
TODAY = "(now() AT TIME ZONE 'Asia/Kathmandu')::date"
DEFAULTS = {"signup": "open", "members": "open", "limit": "0", "notice": "", "notice_until": "", "notice_id": ""}


OWNER = "kabijwe@gmail.com"
PERMS = {"wp": "WordPress बाट ल्याउने", "server": "एपमै सर्भरको अवस्था हेर्ने", "ai": "कलम साथीमा AI बाट लेखाउने (सर्भरमा API key चाहिन्छ, खर्च लाग्छ)"}      # what the keeper can open for a person beyond the usual; the page asks for the names here
def perms(u): return [p for p in str(u.get("perms") or "").split(",") if p in PERMS]
def usable(u): return [p for p in perms(u) if p != "ai" or S.CFG.get("ai_key")]      # what the app may offer now: no key on the server, no such button
_ai = collections.defaultdict(list)
def write(body, user):
    """A page written by the AI service, for whoever was given the right. It costs the owner money, so thirty a day for one person."""
    if "ai" not in perms(S.q1("SELECT perms FROM users WHERE id=$1", user["id"]) or {}): raise S.ApiError(404, "API भेटिएन।")
    if not S.CFG.get("ai_key"): raise S.ApiError(409, "सर्भरमा AI को key राखिएको छैन।")
    now = time.time(); L = _ai[user["id"]] = [t for t in _ai[user["id"]] if t > now - 86400]
    if len(L) >= 30: raise S.ApiError(429, "आजको AI लेखाइको सीमा पुग्यो। भोलि फेरि प्रयास गर्नुहोस्।")
    draft, facts = str(body.get("draft") or "")[:6000], str(body.get("facts") or "")[:4000]
    if not (draft.strip() or facts.strip()): raise S.ApiError(400, "पहिले केही शब्द लेख्नुहोस्।")
    L.append(now)
    try: text = S.ai_write("", draft, facts, str(body.get("style") or "")[:80])
    except Exception as e: print("ai:", type(e).__name__, getattr(e, "code", "")); raise S.ApiError(502, "AI ले अहिले जवाफ दिएन। एकछिनपछि फेरि प्रयास गर्नुहोस्।")
    if not text: raise S.ApiError(502, "AI ले अहिले जवाफ दिएन। एकछिनपछि फेरि प्रयास गर्नुहोस्।")
    return {"text": text}


def init(server):
    global S
    S = server
    for s in SCHEMA: S.q(s)
    mero_people.init(server); mero_keep.init(server); S.mero_near.init(server); S.mero_radio.init(server); S.mero_here.init(server); S.mero_rank.init(server); S.mero_talk.init(server)
    S.q("ALTER TABLE shared_posts ADD COLUMN IF NOT EXISTS first_at TIMESTAMPTZ NOT NULL DEFAULT now()"); S.q("ALTER TABLE shared_posts ADD COLUMN IF NOT EXISTS look TEXT NOT NULL DEFAULT ''")
    S.q("CREATE INDEX IF NOT EXISTS post_media_post ON post_media(post_id, position)"); S.q("CREATE INDEX IF NOT EXISTS comments_post ON comments(post_id, created_at)")
    if not S.q1("SELECT 1 AS x FROM app_settings WHERE key='_members2'"): S.q("DELETE FROM app_settings WHERE key='members'"); put("_members2", 1)      # the list now holds only those who said yes themselves
    # the owner's own account, if it is already here, gets its keys once; anybody else is given them in the dashboard
    if not S.q1("SELECT 1 AS x FROM app_settings WHERE key='_perms1'"): S.q("UPDATE users SET perms=$2 WHERE email=$1", OWNER, ",".join(PERMS)); put("_perms1", "1")
    if not getattr(init, "done", 0): init.done = 1; mero_ops.init(server, sys.modules[__name__])

# ── settings ──
_cache = [0.0, {}]
def settings(fresh=False):
    if fresh or time.time() - _cache[0] > 10:
        _cache[1] = {**DEFAULTS, **{r["key"]: r["value"] for r in S.q("SELECT key,value FROM app_settings") if not r["key"].startswith("_")}}; _cache[0] = time.time()
    return _cache[1]
def put(key, value): S.q("INSERT INTO app_settings(key,value) VALUES($1,$2) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value", key, str(value))
def note(what, who=""): S.q("INSERT INTO admin_log(what,who) VALUES($1,$2)", what, who)

def may_join():
    s = settings()
    if s["signup"] != "open": raise S.ApiError(403, "अहिले नयाँ खाता खोल्न बन्द छ।")
    n = int(s["limit"] or 0)
    if n and S.q1("SELECT count(*)::int AS n FROM users WHERE email<>$1", S.DEMO_EMAIL)["n"] >= n: raise S.ApiError(403, "अहिलेलाई खाताको संख्या पुग्यो। पछि प्रयास गर्नुहोस्।")

def members_open(): return settings()["members"] == "open"      # may members leaf through the list of everybody? else only by code, e-mail or phone

def notice():
    s = settings(); u = s["notice_until"]
    return {"id": s["notice_id"], "text": s["notice"]} if s["notice"] and (not u or u >= time.strftime("%Y-%m-%d")) else {"id": "", "text": ""}

# ── who was here: one line a day for each person, and the hour of the last visit ──
_seen = {}
def device(ua):
    """The phone's own name and its Android, as every browser tells: "SM-A155F · Android 14"."""
    m = re.search(r"Android ([\d.]{1,8})(?:; ([^;)]{1,40}?))?(?: Build/[^;)]*)?[;)]", ua)
    if m: return (re.sub(r"[^\w .+\-]", "", m.group(2) or "").strip() + " · " if m.group(2) and m.group(2) not in ("K", "wv") else "") + "Android " + m.group(1)
    m = re.search(r"(iPhone|iPad).*? OS (\d+)", ua)
    return f"{m.group(1)} · iOS {m.group(2)}" if m else next((n for k, n in (("Windows", "Windows"), ("Macintosh", "Mac"), ("Linux", "Linux")) if k in ua), "")
def here(uid, app="", ua=""):
    t = time.time(); app = app if re.match(r"^(android|page) [\d.]{1,12}$", app) else "web"
    if t - _seen.get(uid, (0, ""))[0] < 60 and _seen[uid][1] == app: return
    if len(_seen) > 200000: _seen.clear()
    _seen[uid] = (t, app)
    S.q("UPDATE users SET last_seen=now(), app=$2, device=$3 WHERE id=$1", uid, app, device(ua[:400])); S.q(f"INSERT INTO daily_active(day,user_id) VALUES({TODAY},$1) ON CONFLICT DO NOTHING", uid)

def measured(ms, status): SEEN.append((time.time(), ms, status))

# ── the door ──
def allowed(handler): return S.from_this_phone(handler) or (os.environ.get("MERO_ADMIN_LAN") == "1" and not any(handler.headers.get(k) for k in ("X-Forwarded-For", "Cf-Connecting-Ip", "Forwarded", "Via")))
def _pass():
    r = S.q1("SELECT value FROM app_settings WHERE key='_admin'")
    return json.loads(r["value"]) if r else None
def login(body):
    p = _pass()
    if not p: raise S.ApiError(409, "पासवर्ड राखिएको छैन। Termux मा चलाउनुहोस्: python server.py admin")
    with LOCK:
        if FAILS[1] > time.time(): raise S.ApiError(429, f"धेरै पटक गलत भयो। {int(FAILS[1] - time.time()) + 1} सेकेन्डपछि प्रयास गर्नुहोस्।")
    if not hmac.compare_digest(S.hash_password(str(body.get("password") or ""), p["salt"])[0], p["hash"]):
        with LOCK:
            FAILS[0] += 1
            if FAILS[0] >= 5: FAILS[1] = time.time() + min(3600, 30 * 2 ** (FAILS[0] - 5))
        raise S.ApiError(401, "पासवर्ड मिलेन।")
    FAILS[:] = [0, 0.0]; t = secrets.token_urlsafe(32); now = time.time()
    with LOCK:
        for k in [k for k, v in TOKENS.items() if v < now]: del TOKENS[k]
        TOKENS[S.sha(t)] = now + KEEP
    note("प्रवेश"); return {"token": t}
def _token(handler):
    a = handler.headers.get("Authorization", ""); return a[7:].strip() if a.startswith("Bearer ") else ""

# ── numbers ──
def folder(path):
    n = 0
    for d, _, fs in os.walk(path):
        for f in fs:
            try: n += os.path.getsize(os.path.join(d, f))
            except OSError: pass
    return n
_over = [0.0, None]
def overview():
    if _over[1] and time.time() - _over[0] < 8: return _over[1]
    D = S.DEMO_EMAIL
    u = S.q1(f"""SELECT count(*)::int AS all, (count(*) FILTER (WHERE (created_at AT TIME ZONE 'Asia/Kathmandu')::date={TODAY}))::int AS new1, (count(*) FILTER (WHERE created_at>now()-interval '7 days'))::int AS new7,
        (count(*) FILTER (WHERE last_seen>now()-interval '3 minutes'))::int AS now, (count(*) FILTER (WHERE last_seen>now()-interval '7 days'))::int AS act7, (count(*) FILTER (WHERE last_seen>now()-interval '30 days'))::int AS act30, (count(*) FILTER (WHERE blocked_at IS NOT NULL))::int AS blocked FROM users WHERE email<>$1""", D)
    days = S.q(f"""SELECT to_char(d,'YYYY-MM-DD') AS day, coalesce(j.n,0)::int AS joined, coalesce(a.n,0)::int AS active FROM generate_series({TODAY}-29,{TODAY},interval '1 day') d
        LEFT JOIN (SELECT (created_at AT TIME ZONE 'Asia/Kathmandu')::date AS x, count(*) AS n FROM users WHERE email<>$1 AND created_at>now()-interval '31 days' GROUP BY 1) j ON j.x=d::date
        LEFT JOIN (SELECT day AS x, count(*) AS n FROM daily_active GROUP BY 1) a ON a.x=d::date ORDER BY 1""", D)
    kinds = {r["k"]: r["n"] for r in S.q("SELECT CASE WHEN app LIKE 'android%' THEN 'android' WHEN app LIKE 'page%' THEN 'page' WHEN app='web' THEN 'web' ELSE 'none' END AS k, count(*)::int AS n FROM users WHERE email<>$1 GROUP BY 1", D)}
    vers = S.q("SELECT app, count(*)::int AS n FROM users WHERE email<>$1 AND app ~ '^(android|page) ' AND last_seen>now()-interval '30 days' GROUP BY 1", D)
    c = lambda t: S.q1(f"SELECT count(*)::int AS n FROM {t}")["n"]
    r = {"users": u, "today": days[-1]["active"], "days": days, "kinds": kinds, "vers": vers, "version": _version(), "last": users({"sort": ["new"]})["rows"][:5], "items": S.q1("SELECT count(*)::int AS n FROM diary_items WHERE NOT deleted")["n"], "posts": c("shared_posts"), "messages": c("messages"), "friends": S.q1("SELECT count(*)::int AS n FROM friendships WHERE status='accepted'")["n"],
         "db": int(S.q1("SELECT pg_database_size(current_database())::text AS b")["b"]), "uploads": folder(S.UPLOADS)}
    _over[:] = [time.time(), r]; return r

def insight(qs=None):
    """Whether people come back, which weekdays they write, and what happened lately: names and times, never the words."""
    D = S.DEMO_EMAIL; z = "AT TIME ZONE 'Asia/Kathmandu'"
    weeks = S.q(f"""SELECT to_char(w,'YYYY-MM-DD') AS week, count(u.id)::int AS n, (count(u.id) FILTER (WHERE EXISTS (SELECT 1 FROM daily_active a WHERE a.user_id=u.id AND a.day>=(u.created_at {z})::date+7)))::int AS back, (w::date+13<{TODAY})::int AS whole
        FROM generate_series(date_trunc('week',{TODAY}::timestamp)-interval '5 weeks', date_trunc('week',{TODAY}::timestamp), interval '1 week') w LEFT JOIN users u ON (u.created_at {z})>=w AND (u.created_at {z})<w+interval '1 week' AND u.email<>$1 GROUP BY w ORDER BY w""", D)
    dow = {r["d"]: r["n"] for r in S.q(f"SELECT extract(dow FROM day)::int AS d, count(*)::int AS n FROM daily_active WHERE day>{TODAY}-28 GROUP BY 1")}
    feed = S.q("""SELECT * FROM (SELECT u.id, u.name, 'join' AS k, extract(epoch FROM u.created_at)::bigint::int AS t FROM users u WHERE u.email<>$1 AND u.created_at>now()-interval '7 days'
        UNION ALL SELECT u.id, u.name, 'login', extract(epoch FROM s.created_at)::bigint::int FROM sessions s JOIN users u ON u.id=s.user_id WHERE u.email<>$1 AND s.created_at>now()-interval '7 days' AND s.created_at>u.created_at+interval '1 minute'
        UNION ALL SELECT u.id, u.name, 'post', extract(epoch FROM p.updated_at)::bigint::int FROM shared_posts p JOIN users u ON u.id=p.user_id WHERE u.email<>$1 AND p.updated_at>now()-interval '7 days') x ORDER BY t DESC LIMIT 12""", D)
    return {"weeks": weeks, "dow": [round(dow.get(i, 0) / 4, 1) for i in range(7)], "feed": feed}
def _git():
    try: return subprocess.run(["git", "log", "-1", "--format=%h %cs"], cwd=S.HERE, capture_output=True, text=True, timeout=4).stdout.strip()
    except Exception: return ""
def _version():
    try:
        with open(os.path.join(S.HERE, "index.html"), encoding="utf-8") as f: m = re.search(r'mero-version" content="(\d+)', f.read(4000)); return m.group(1) if m else ""
    except OSError: return ""
def server():
    now = time.time(); last = [x for x in list(SEEN) if x[0] > now - 3600]; ms = sorted(x[1] for x in last); disk = shutil.disk_usage(S.HERE); mem = None
    try:
        with open("/proc/meminfo") as f: m = {l.split(":")[0]: int(l.split()[1]) * 1024 for l in f if ":" in l}; mem = {"all": m["MemTotal"], "free": m.get("MemAvailable", m["MemFree"])}
    except (OSError, KeyError, ValueError, IndexError): pass
    hours = [0] * 24
    for x in list(SEEN):
        h = int((now - x[0]) // 3600)
        if 0 <= h < 24: hours[23 - h] += 1
    place = {"db": S.CFG["db_name"], "db_b": int(S.q1("SELECT pg_database_size(current_database())::text AS b")["b"]), "files": S.UPLOADS, "files_b": folder(S.UPLOADS), "copies": DUMPS(), "copies_b": folder(DUMPS())}
    return {"hours": hours, "whole": now - STARTED > 86400 and len(SEEN) < (SEEN.maxlen or 1e9), "place": place, "up": int(now - STARTED), "version": _version(), "git": _git(), "requests": len(last), "ms": round(ms[len(ms) // 2]) if ms else None, "slow": round(ms[int(len(ms) * .95)]) if ms else None, "bad": sum(x[2] >= 500 for x in last),
            "disk": {"all": disk.total, "free": disk.free}, "mem": mem, "pool": {"max": S._POOL_MAX, "idle": len(S._idle)}, "db_version": S.q1("SHOW server_version")["server_version"], "mail": bool(S.CFG["smtp_user"] and S.CFG["smtp_pass"]), "backups": backups(), "errors": errors()}

def errors():
    out = []
    try:
        with open(S.LOG_PATH, "rb") as f:
            f.seek(0, 2); f.seek(max(0, f.tell() - 200000)); lines = f.read().decode("utf-8", "replace").splitlines()
    except OSError: return out
    seen = collections.OrderedDict()
    for l in lines:
        try: x = json.loads(l)
        except ValueError: continue
        m = str(x.get("msg", ""))[:200]
        if not m or m.startswith("ui-check"): continue
        k = (m, str(x.get("src", ""))[:120]); n = seen.pop(k, {"n": 0}); seen[k] = {"n": n["n"] + 1, "t": x.get("t", "")}
    return [{"msg": k[0], "src": k[1].split("?")[0], **v} for k, v in reversed(seen.items())][:30]

# ── the same numbers in the app of whoever was given them: how the machine is, never who or what ──
_app = [0.0, None]
def for_app(user):
    if "server" not in perms(S.q1("SELECT perms FROM users WHERE id=$1", user["id"]) or {}): raise S.ApiError(404, "API भेटिएन।")
    if _app[1] and time.time() - _app[0] < 6: return _app[1]
    s, o, m, a = server(), overview(), mero_ops.machine(), address(); d = mero_ops.drive(); b = s["backups"]; last = max([x["t"] for x in b["list"]] + ([b["night"]["t"]] if b["night"] else []) + [0])
    r = {"now": int(time.time()), "version": s["version"], "git": s["git"], "up": s["up"], "hours": s["hours"], "requests": s["requests"], "ms": s["ms"], "slow": s["slow"], "bad": s["bad"], "errors": [{"msg": e["msg"].split(":")[0][:70], "n": e["n"], "t": e["t"]} for e in s["errors"][:5]],
         "users": {k: o["users"][k] for k in ("all", "now", "new7", "act7", "act30")}, "today": o["today"], "days": [x["active"] for x in o["days"]][-14:], "db": o["db"], "files": o["uploads"], "copy": last or None, "drive": {"on": d["set"], "t": (d.get("last") or {}).get("t")},
         "cpu": m["cpu"], "cores": m["cores"], "load": m["load"], "mem": m["mem"], "disk": m["disk"], "heat": m["heat"], "battery": m["battery"], "os": m["os"], "machine_up": m["up"], "checked": m["checked"], "line": [x[1] for x in m["line"]][-40:], "pg": m["db"], "reach": a.get("works"), "release": (a.get("release") or {}).get("tag")}
    _app[:] = [time.time(), r]; return r

# ── people ──
def mask(e):
    a, _, b = e.partition("@"); return a[:2] + "•" * max(2, min(6, len(a) - 2)) + "@" + b
SORT = {"new": "u.created_at DESC", "seen": "u.last_seen DESC NULLS LAST", "name": "lower(u.name)"}
PAGE = 25
def users(qs):
    g = lambda k, d="": (qs.get(k) or [d])[0]; text = g("q").strip()[:80]; page = max(0, int(g("page", "0") or 0)); W, P = ["u.email<>$1"], [S.DEMO_EMAIL]
    if text: P.append("%" + re.sub(r"([\\%_])", r"\\\1", text) + "%"); W.append(f"(u.name ILIKE $2 OR u.email ILIKE $2 OR u.friend_code ILIKE $2)")
    if g("only") == "perms": W.append("u.perms<>''")
    if g("only") == "blocked": W.append("u.blocked_at IS NOT NULL")
    if g("only") in ("android", "page", "web"): P.append(g("only") + "%"); W.append(f"u.app LIKE ${len(P)}")
    if g("only") == "now": W.append("u.last_seen>now()-interval '3 minutes'")
    if g("only") == "away": W.append("(u.last_seen IS NULL OR u.last_seen<now()-interval '30 days')")
    w = " AND ".join(W); n = S.q1(f"SELECT count(*)::int AS n FROM users u WHERE {w}", *P)["n"]
    rows = S.q(f"SELECT u.id,u.name,u.email,u.friend_code AS code,to_char(u.created_at AT TIME ZONE 'Asia/Kathmandu','YYYY-MM-DD') AS joined,extract(epoch FROM u.last_seen)::bigint::text AS seen,(u.blocked_at IS NOT NULL)::int AS blocked,u.app,u.device,u.perms FROM users u WHERE {w} ORDER BY {SORT.get(g('sort'), SORT['new'])}, u.id DESC LIMIT {PAGE} OFFSET {page * PAGE}", *P)
    for r in rows: r["email"] = mask(r["email"]); r["seen"] = int(r["seen"]) if r["seen"] else None
    return {"n": n, "page": page, "size": PAGE, "rows": rows}
def _one(uid):
    u = S.q1("SELECT * FROM users WHERE id=$1", int(uid or 0))
    if not u or u["email"] == S.DEMO_EMAIL: raise S.ApiError(404, "प्रयोगकर्ता भेटिएन।")
    return u
def user(qs):
    u = _one((qs.get("id") or ["0"])[0]); i = u["id"]; one = lambda sql: S.q1(sql, i)
    a = one("""SELECT to_char(created_at AT TIME ZONE 'Asia/Kathmandu','YYYY-MM-DD') AS joined, extract(epoch FROM last_seen)::bigint::text AS seen, (blocked_at IS NOT NULL)::int AS blocked, blocked_why AS why, app, device, phone FROM users WHERE id=$1""")
    d = one("SELECT count(*)::int AS n, coalesce(sum(pg_column_size(data)),0)::bigint::text AS b FROM diary_items WHERE user_id=$1 AND NOT deleted"); m = one("SELECT count(*)::int AS n, coalesce(sum(m.size),0)::bigint::text AS b FROM post_media m JOIN shared_posts p ON p.id=m.post_id WHERE p.user_id=$1"); b = one("SELECT coalesce(sum(size),0)::bigint::text AS b FROM backup_versions WHERE user_id=$1")
    return {"id": i, "perms": perms(u), "can": PERMS, "name": u["name"], "email": u["email"], "code": u["friend_code"], **a, "seen": int(a["seen"]) if a["seen"] else None, "items": d["n"], "items_b": int(d["b"]), "files": m["n"], "files_b": int(m["b"]), "backup_b": int(b["b"]) + mero_keep.used(i)[1], "backup_t": (S.q1("SELECT extract(epoch FROM updated_at)::bigint::int AS t FROM backups WHERE user_id=$1", i) or {}).get("t"),
            "phones": one("SELECT count(*)::int AS n FROM sessions WHERE user_id=$1 AND expires_at>now()")["n"], "friends": one("SELECT count(*)::int AS n FROM friendships WHERE status='accepted' AND (requester=$1 OR addressee=$1)")["n"], "logins": [r["t"] for r in S.q("SELECT extract(epoch FROM created_at)::bigint::int AS t FROM sessions WHERE user_id=$1 AND expires_at>now() ORDER BY created_at DESC LIMIT 5", i)], "on": [r["d"] for r in S.q(f"SELECT ({TODAY}-day)::int AS d FROM daily_active WHERE user_id=$1 AND day>{TODAY}-30", i)], "days30": one(f"SELECT count(*)::int AS n FROM daily_active WHERE user_id=$1 AND day>{TODAY}-30")["n"]}
def make(body):
    """An account made by the keeper for someone else; the password is shown once and nowhere kept."""
    email, name = str(body.get("email") or "").strip().lower(), str(body.get("name") or "").strip()[:60]; pw = str(body.get("password") or "") or "".join(secrets.choice("abcdefghjkmnpqrstuvwxyz23456789") for _ in range(10))
    if not S.EMAIL_RE.match(email): raise S.ApiError(400, "इमेल ठेगाना मिलेन।")
    if len(name) < 2: raise S.ApiError(400, "नाम कम्तीमा २ अक्षरको हुनुपर्छ।")
    if len(pw) < 8: raise S.ApiError(400, "पासवर्ड कम्तीमा ८ अक्षरको हुनुपर्छ।")
    if S.q1("SELECT 1 AS x FROM users WHERE email=$1", email): raise S.ApiError(409, "यो इमेलको खाता पहिल्यै छ।")
    h, salt = S.hash_password(pw); u = S.q1("INSERT INTO users(email,name,friend_code,pass_hash,pass_salt) VALUES($1,$2,$3,$4,$5) RETURNING id, friend_code", email, name, S.new_friend_code(), h, salt); _over[1] = None; note("खाता बनाइयो", f"{name} · {u['friend_code']}")
    return {"id": u["id"], "code": u["friend_code"], "name": name, "email": email, "password": pw}
def remove(i):
    files = S.mero_near.files(i) + S.q("SELECT m.path FROM post_media m JOIN shared_posts p ON p.id=m.post_id WHERE p.user_id=$1", i); S.q("DELETE FROM users WHERE id=$1", i); S.drop_media_files(files); mero_keep.drop(i); _seen.pop(i, None); _over[1] = None
def act(body):
    u = _one(body.get("id")); i, a, who = u["id"], body.get("act"), f"{u['name']} · {u['friend_code']}"
    if a == "block":
        why = str(body.get("why") or "").strip()[:200]; S.q("UPDATE users SET blocked_at=now(), blocked_why=$2 WHERE id=$1", i, why); S.q("DELETE FROM sessions WHERE user_id=$1", i); note("रोकियो" + (": " + why if why else ""), who)
    elif a == "unblock": S.q("UPDATE users SET blocked_at=NULL, blocked_why='' WHERE id=$1", i); note("फेरि खुलाइयो", who)
    elif a == "logout": S.q("DELETE FROM sessions WHERE user_id=$1", i); note("सबै फोनबाट निकालियो", who)
    elif a == "reset": S.api_reset_request({"email": u["email"]}, None); note("पासवर्ड कोड पठाइयो", who)
    elif a == "perms":
        new = [p for p in PERMS if p in (body.get("perms") or [])]; S.q("UPDATE users SET perms=$2 WHERE id=$1", i, ",".join(new)); note("अधिकार: " + (", ".join(PERMS[p] for p in new) or "हटाइयो"), who)
    elif a == "delete":
        if str(body.get("confirm") or "").strip().upper() != u["friend_code"]: raise S.ApiError(400, "कोड मिलेन, केही मेटाइएन।")
        remove(i); note("खाता मेटाइयो", who)
    else: raise S.ApiError(400, "अनुरोध मिलेन।")
    _seen.pop(i, None); _over[1] = None; return {"ok": True}

# ── settings page ──
def save(body):
    s = settings(True)
    if "signup" in body: put("signup", "open" if body["signup"] == "open" else "closed"); note("नयाँ खाता: " + ("खुला" if body["signup"] == "open" else "बन्द"))
    if "members" in body: put("members", "open" if body["members"] == "open" else "closed"); note("सदस्यको सूची: " + ("खुला" if body["members"] == "open" else "बन्द"))
    if "limit" in body:
        n = int(body["limit"] or 0)
        if not 0 <= n <= 10_000_000: raise S.ApiError(400, "संख्या मिलेन।")
        if str(n) != s["limit"]: put("limit", n); note(f"खाताको सीमा: {n or 'छैन'}")
    if "notice" in body:
        t, until = str(body["notice"] or "").strip()[:300], str(body.get("notice_until") or "")
        if until and not re.match(r"^\d{4}-\d{2}-\d{2}$", until): raise S.ApiError(400, "मिति मिलेन।")
        if t != s["notice"]: put("notice_id", secrets.token_hex(4) if t else ""); note("सूचना राखियो" if t else "सूचना हटाइयो", t[:80])
        put("notice", t); put("notice_until", until)
    return settings(True)

# ── where others open it, and whether the app knows of it ──
ADDRESS = os.environ.get("MERO_ADDRESS_FILE") or "/etc/merodiary.url"
PAGE_URL = "https://kabijwe.github.io/PersonalDiary-/server.json"; RELEASES = "https://api.github.com/repos/kabijwe/PersonalDiary-/releases?per_page=30"
_addr = {"t": 0.0, "on": False, "r": None}
def _get(url, limit=400_000):
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "MeroDiary-server", "Accept": "application/json"}), timeout=9) as r: return json.loads(r.read(limit))
def address(qs=None):
    """The public link (kali/link.sh writes it down), tried from here every minute; asked in the background, so the page never waits."""
    try:
        with open(ADDRESS, encoding="utf-8") as f: url = f.read(300).strip()
    except OSError: url = ""
    if not re.match(r"^https://[a-z0-9.-]+(:\d+)?$", url): url = ""
    def look():
        r = {"works": None, "why": "", "app": None, "downloads": None, "release": None}
        if url:
            try: _get(url + "/api/notice"); r["works"] = True
            except Exception as e: r["works"] = False; r["why"] = str(getattr(e, "reason", e))[:160]
        try: r["app"] = str(_get(PAGE_URL).get("url") or "")
        except Exception: pass
        try:
            all_ = _get(RELEASES, 3_000_000); r["downloads"] = sum(a.get("download_count", 0) for x in all_ for a in x.get("assets", []) if a.get("name", "").endswith(".apk"))
            new = next((x for x in all_ if not x.get("draft") and not x.get("prerelease") and x.get("assets")), None)
            if new: r["release"] = {"tag": str(new.get("tag_name", ""))[:20], "day": str(new.get("published_at", ""))[:10], "files": [{"name": a["name"], "size": a.get("size", 0), "n": a.get("download_count", 0)} for a in new["assets"] if a.get("name", "").endswith(".apk")]}
        except Exception: pass
        _addr.update(t=time.time(), on=False, r=r, url=url)
    if not _addr["on"] and (time.time() - _addr["t"] > 60 or _addr.get("url") != url): _addr["on"] = True; threading.Thread(target=look, daemon=True).start()
    return {"url": url, "asking": _addr["r"] is None or _addr.get("url") != url, **(_addr["r"] or {}), "apk": "https://github.com/kabijwe/PersonalDiary-/releases/latest/download/MeroDiary.apk", "page": PAGE_URL[:-len("server.json")]}

# ── a copy of the whole database, kept beside the server ──
DUMPS = lambda: os.path.join(S.HERE, "backups")
_dump = {"on": False, "error": ""}
def backups():
    l = []
    for f in sorted(glob.glob(os.path.join(DUMPS(), "mero-*.dump")), reverse=True):
        try: l.append({"name": os.path.basename(f), "size": os.path.getsize(f), "t": int(os.path.getmtime(f))})
        except OSError: pass
    night = []
    for f in glob.glob(os.path.join(DUMPS(), "daily-*.dump")):      # made by kali/update.sh every night
        try: night.append((int(os.path.getmtime(f)), os.path.getsize(f)))
        except OSError: pass
    return {"on": _dump["on"], "error": _dump["error"], "list": l, "night": {"n": len(night), "t": max(night)[0], "size": max(night)[1]} if night else None}
def _tool():
    t = shutil.which("pg_dump"); return t or next(iter(sorted(glob.glob("/usr/lib/postgresql/*/bin/pg_dump"), reverse=True)), None)
def backup():
    with LOCK:
        if _dump["on"]: return backups()
        if not _tool(): raise S.ApiError(500, "pg_dump भेटिएन।")
        _dump.update(on=True, error="")
    def work():
        C = S.CFG; tmp = os.path.join(DUMPS(), ".part")
        try:
            os.makedirs(DUMPS(), mode=0o700, exist_ok=True); env = dict(os.environ, PGPASSWORD=C["db_password"] or "", PGSSLMODE="require" if C["db_ssl"] else "prefer"); os.close(os.open(tmp, os.O_CREAT | os.O_WRONLY | os.O_TRUNC, 0o600))
            r = subprocess.run([_tool(), "-Fc", "-h", C["db_host"], "-p", str(C["db_port"]), "-U", C["db_user"], "-f", tmp, C["db_name"]], env=env, capture_output=True, text=True, timeout=3600)
            if r.returncode: raise RuntimeError(r.stderr.strip()[-200:])
            os.replace(tmp, os.path.join(DUMPS(), time.strftime("mero-%Y%m%d-%H%M%S.dump")))
            for old in backups()["list"][5:]: os.remove(os.path.join(DUMPS(), old["name"]))
        except Exception as e: _dump["error"] = str(e)[:200]
        finally:
            _dump["on"] = False
            if os.path.exists(tmp): os.remove(tmp)
    note("डाटाबेसको प्रति बनाइयो"); threading.Thread(target=work, daemon=True).start(); return backups()

GET = {"keep": lambda qs: mero_keep.state(), "reports": mero_people.reports, "todo": lambda qs: mero_ops.todo(), "insight": insight, "overview": lambda qs: overview(), "server": lambda qs: server(), "users": users, "user": user, "settings": lambda qs: settings(True), "address": address, "machine": lambda qs: mero_ops.machine(), "drive": lambda qs: mero_ops.drive(), "log": lambda qs: {"rows": S.q("SELECT extract(epoch FROM at)::bigint::int AS t, what, who FROM admin_log ORDER BY id DESC LIMIT 60")}}
POST = {"make": make, "report": lambda b: mero_people.settle(b, sys.modules[__name__]), "todo": lambda b: mero_ops.tick(b), "user": act, "settings": save, "backup": lambda b: backup(), "mail": lambda b: mero_ops.mail(b), "drive/connect": lambda b: mero_ops.connect(b), "drive/set": lambda b: mero_ops.change(b), "drive/now": lambda b: mero_ops.upload(b), "drive/key": lambda b: mero_ops.key(b)}
def again(pw):
    """The admin password once more, for what must not be read over a shoulder; wrong tries count as at the door."""
    p = _pass()
    with LOCK:
        if FAILS[1] > time.time(): raise S.ApiError(429, f"धेरै पटक गलत भयो। {int(FAILS[1] - time.time()) + 1} सेकेन्डपछि प्रयास गर्नुहोस्।")
        if p and hmac.compare_digest(S.hash_password(str(pw or ""), p["salt"])[0], p["hash"]): FAILS[:] = [0, 0.0]; return
        FAILS[0] += 1; FAILS[1] = time.time() + min(300, 2 ** (FAILS[0] - 3)) if FAILS[0] >= 4 else 0.0
    raise S.ApiError(403, "Admin पासवर्ड मिलेन।")
def api(handler, method, name, qs, body):
    if not allowed(handler): raise S.ApiError(404, "API भेटिएन।")
    if method == "GET" and name == "state": return {"set": bool(_pass())}
    if method == "POST" and name == "login": return login(body)
    t = S.sha(_token(handler))
    if TOKENS.get(t, 0) < time.time(): raise S.ApiError(401, "फेरि प्रवेश गर्नुहोस्।")
    if method == "POST" and name == "logout": TOKENS.pop(t, None); return {"ok": True}
    f = (GET if method == "GET" else POST).get(name)
    if not f: raise S.ApiError(404, "API भेटिएन।")
    return f(qs if method == "GET" else body)

def set_password():
    print("Mero Diary admin को पासवर्ड (टाइप गर्दा अक्षर देखिँदैन)")
    a = getpass.getpass("नयाँ पासवर्ड (कम्तीमा ८ अक्षर): ")
    if len(a) < 8: print("छोटो भयो, केही फेरिएन।"); sys.exit(1)
    if a != getpass.getpass("फेरि उही: "): print("दुई पासवर्ड मिलेनन्, केही फेरिएन।"); sys.exit(1)
    h, salt = S.hash_password(a); put("_admin", json.dumps({"hash": h, "salt": salt})); note("admin पासवर्ड राखियो")
    print(f"राखियो। server चलाएर यही फोनको browser मा खोल्नुहोस्: http://localhost:{S.CFG['port']}/admin")
