"""Mero Diary · admin: the machine itself (how hard it works), the Gmail that carries reset codes, and an encrypted copy of everything to the keeper's own Google Drive.

Secrets given on the admin page (the Gmail app password, the Google client and its token, the key of the copies) lie in one file only the server can read,
never in the database, so they are in no copy. Google is reached with the keeper's own OAuth client and only the scope drive.file: files made here, nothing else in the Drive."""
import base64, collections, glob, hashlib, json, os, platform, re, secrets, shutil, smtplib, ssl, subprocess, tarfile, threading, time, urllib.error, urllib.parse, urllib.request
from email.message import EmailMessage

S = A = None
FILE = os.environ.get("MERO_SECRETS") or os.path.join((os.environ.get("STATE_DIRECTORY") or os.path.expanduser("~")).split(":")[0], ".merodiary-secrets.json")
LOCK = threading.RLock()

def init(server, admin):
    global S, A
    S, A = server, admin; m = box().get("mail")
    if m: _mail(m)
    threading.Thread(target=_watch, daemon=True).start(); threading.Thread(target=_night, daemon=True).start(); threading.Thread(target=_letters, daemon=True).start()

def box():
    with LOCK:
        try:
            with open(FILE, encoding="utf-8") as f: return json.load(f)
        except (OSError, ValueError): return {}
def keep(**k):
    with LOCK:
        d = box(); [d.pop(n, None) if v is None else d.__setitem__(n, v) for n, v in k.items()]; tmp = FILE + ".new"
        try:
            with os.fdopen(os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w", encoding="utf-8") as f: json.dump(d, f)
            os.replace(tmp, FILE)
        except OSError: raise S.ApiError(500, "सर्भरले आफ्नो ठाउँमा लेख्न सकेन: " + os.path.dirname(FILE))

# ── how the machine is doing ──
LINE = collections.deque(maxlen=180)      # one point in ten seconds, half an hour
def _read(p, n=4000):
    try:
        with open(p, encoding="utf-8", errors="replace") as f: return f.read(n)
    except OSError: return ""
def _cpu():
    v = [int(x) for x in _read("/proc/stat", 400).split("\n")[0].split()[1:9]]
    return (sum(v), v[3] + v[4]) if len(v) >= 5 else None
def _mem(): return {l.split(":")[0]: int(l.split()[1]) * 1024 for l in _read("/proc/meminfo").splitlines() if ":" in l and l.split()[1].isdigit()}
def _net():
    r = t = 0
    for l in _read("/proc/net/dev", 20000).splitlines()[2:]:
        n, _, v = l.partition(":"); v = v.split()
        if len(v) > 8 and not re.match(r"lo|tailscale|docker|veth|br-|virbr", n.strip()): r += int(v[0]); t += int(v[8])
    return r, t
def _heat():
    best = None
    for d in glob.glob("/sys/class/hwmon/hwmon*"):
        name = _read(d + "/name").strip()
        if name in ("coretemp", "k10temp", "zenpower", "cpu_thermal"):
            v = [int(x) for x in (_read(f).strip() for f in glob.glob(d + "/temp*_input")) if x.isdigit()]
            if v: best = max(v) / 1000
    if best is None:
        v = [int(x) for x in (_read(f).strip() for f in glob.glob("/sys/class/thermal/thermal_zone*/temp")) if x.isdigit() and 5000 < int(x) < 120000]
        if v: best = max(v) / 1000
    return round(best) if best else None
def _watch():
    a, n, at = _cpu(), _net(), time.time()
    while True:
        time.sleep(10)
        try:
            b, m, k, now = _cpu(), _mem(), _net(), time.time(); w = b[0] - a[0] if a and b else 0; s = max(1, now - at)
            LINE.append((int(now), round(100 * (1 - (b[1] - a[1]) / w)) if w else 0, round(100 * (1 - m.get("MemAvailable", 0) / m["MemTotal"])) if m.get("MemTotal") else 0, max(0, int((k[0] - n[0]) / s)), max(0, int((k[1] - n[1]) / s)))); a, n, at = b, k, now
        except Exception: time.sleep(20)
def machine(qs=None):
    m = _mem(); du = shutil.disk_usage(S.HERE); cpu = re.search(r"model name\s*:\s*(.+)", _read("/proc/cpuinfo", 8000)); osn = re.search(r'PRETTY_NAME="?([^"\n]+)', _read("/etc/os-release")); bat = None
    for d in glob.glob("/sys/class/power_supply/BAT*"): c = _read(d + "/capacity").strip(); bat = {"pct": int(c), "state": _read(d + "/status").strip()} if c.isdigit() else None
    try: load = [round(x, 2) for x in os.getloadavg()]
    except OSError: load = None
    me = re.search(r"VmRSS:\s*(\d+)", _read("/proc/self/status")); up = _read("/proc/uptime").split(); n = os.cpu_count() or 1; last = LINE[-1] if LINE else None
    db = S.q1("SELECT count(*)::int AS n, current_setting('max_connections')::int AS most FROM pg_stat_activity WHERE datname=current_database()")
    try: git = int(os.path.getmtime(os.path.join(S.HERE, ".git", "FETCH_HEAD")))
    except OSError: git = None
    return {"line": list(LINE), "cpu": last[1] if last else None, "model": cpu.group(1).strip() if cpu else platform.machine(), "cores": n, "load": load, "mem": {"all": m.get("MemTotal", 0), "free": m.get("MemAvailable", 0)}, "swap": {"all": m.get("SwapTotal", 0), "free": m.get("SwapFree", 0)},
            "disk": {"all": du.total, "free": du.free}, "heat": _heat(), "battery": bat, "net": last[3:] if last else None, "os": osn.group(1) if osn else platform.system(), "kernel": platform.release(), "name": platform.node(), "up": int(float(up[0])) if up else None,
            "own": int(me.group(1)) * 1024 if me else None, "db": db, "checked": git}

# ── what is done and what is not: looked up where the machine can know it, ticked by the keeper where it cannot ──
HAND = ("sms", "away", "invite", "dev", "video", "testers")
def _unit(*a):
    try: return subprocess.run(["systemctl", *a], capture_output=True, text=True, timeout=4).stdout.strip()
    except (OSError, subprocess.SubprocessError): return ""
_units = [0.0, {}]
def todo(qs=None):
    b = box(); d = b.get("drive") or {}; a = A.address(); now = time.time(); L = d.get("last"); du = shutil.disk_usage(S.HERE)
    if now - _units[0] > 60: _units[:] = [now, {"sleep": _unit("is-enabled", "sleep.target"), "boot": _unit("is-enabled", "merodiary")}]
    q = S.q1("SELECT count(*)::int AS n, (count(*) FILTER (WHERE app LIKE 'android%'))::int AS android FROM users WHERE email<>$1", S.DEMO_EMAIL); B = A.backups()
    night = max([x["t"] for x in B["list"]] + ([B["night"]["t"]] if B["night"] else []) + [0])
    r = a.get("release"); tag = re.sub(r"\D", "", (r or {}).get("tag", "")); own = A._version(); u = _units[1]
    yes = lambda x: 1 if x else 0
    auto = {"link": 0 if not a["url"] else 2 if a.get("works") is None else yes(a["works"]), "app": 2 if a.get("app") is None else yes(a["url"] and a["app"] == a["url"]), "boot": yes(u.get("boot") == "enabled") if u.get("boot") else 2, "sleep": yes(u.get("sleep") == "masked") if u.get("sleep") else 2,
            "mail": yes(S.CFG["smtp_user"] and S.CFG["smtp_pass"]), "alerts": yes(b.get("alerts")), "drive": yes(d.get("refresh")), "first": yes(L and now - L["t"] < 2 * 86400) if d.get("refresh") else 0, "key": yes(b.get("kept")), "night": yes(night and now - night < 2 * 86400), "disk": yes(du.free > 5e9),
            "new": 2 if not tag or not own else yes(int(own) >= int(tag)), "one": yes(q["n"] >= 1), "five": yes(q["n"] >= 5), "report": yes(not A.mero_people.waiting())}
    hand = json.loads((S.q1("SELECT value FROM app_settings WHERE key='_todo'") or {"value": "{}"})["value"])
    return {"auto": auto, "hand": {k: hand.get(k) for k in HAND}, "n": q["n"], "alerts": bool(b.get("alerts")), "weekly": bool(b.get("weekly")), "to": S.CFG["smtp_user"]}
def tick(body):
    k = str(body.get("id"))
    if k in HAND:
        h = json.loads((S.q1("SELECT value FROM app_settings WHERE key='_todo'") or {"value": "{}"})["value"]); h[k] = int(time.time()) if body.get("on") else None; A.put("_todo", json.dumps(h))
    elif k in ("alerts", "weekly"):
        if body.get("on") and not S.CFG["smtp_user"]: raise S.ApiError(409, "पहिले सेटिङमा Gmail राख्नुहोस्।")
        keep(**{k: bool(body.get("on")) or None}); A.note({"alerts": "समस्याको इमेल", "weekly": "साप्ताहिक इमेल"}[k] + (" चालू" if body.get("on") else " बन्द"))
    else: raise S.ApiError(400, "अनुरोध मिलेन।")
    return todo()

# ── a letter to the keeper: when something is wrong (once a day at most for each thing), and the week in numbers ──
def wrong():
    out = []; du = shutil.disk_usage(S.HERE); m = _mem(); h = _heat(); d = box().get("drive") or {}; now = time.time(); L = d.get("last"); a = A.address()
    if du.free < 5e9: out.append(("disk", f"Computer मा {du.free / 1e9:.1f} GB मात्र खाली छ।"))
    if h and h > 90: out.append(("heat", f"Computer {h}°C सम्म तातिएको छ।"))
    if len(LINE) > 60 and min(x[2] for x in list(LINE)[-60:]) > 94: out.append(("mem", "दस मिनेटदेखि memory भरिएको छ।"))
    if d.get("refresh") and d.get("night") and (not L or now - L["t"] > 2 * 86400): out.append(("drive", "दुई दिनदेखि Google Drive मा ब्याकअप गएको छैन। " + (DO["error"] or "")))
    if a["url"] and a.get("works") is False: out.append(("link", "बाहिरको लिङ्क खुलेको छैन: " + a["url"]))
    n = A.mero_people.waiting()
    if n: out.append(("report", f"{n} वटा रिपोर्ट हेर्न बाँकी छ।"))
    b = A.server()["bad"]
    if b >= 20: out.append(("bad", f"एक घण्टामा {b} वटा अनुरोध बिग्रिए।"))
    return out
def week():
    u = A.overview(); x = u["users"]; du = shutil.disk_usage(S.HERE); L = (box().get("drive") or {}).get("last")
    return f"जम्मा प्रयोगकर्ता: {x['all']}\nयो हप्ता नयाँ: {x['new7']}\nयो हप्ता चलाए: {x['act7']}\nडाटाबेस: {u['db'] / 1e6:.0f} MB\nखाली ठाउँ: {du.free / 1e9:.0f} GB\nपछिल्लो Drive ब्याकअप: {time.strftime('%Y-%m-%d', time.gmtime(L['t'] + 20700)) if L else 'छैन'}"
def tell(now=None):
    now = now or time.time(); b = box(); m = b.get("mail"); told = b.get("told") or {}; sent = []
    if not m: return sent
    if b.get("alerts"):
        bad = [(k, t) for k, t in wrong() if now - told.get(k, 0) > 86400]
        if bad: _send(m["user"], m["pass"], m["user"], "Mero Diary · ध्यान दिनुहोस्", "\n".join("• " + t for _, t in bad) + "\n\nAdmin मा हेर्नुहोस्: http://localhost:%s/admin" % S.CFG["port"]); told.update({k: now for k, _ in bad}); sent += [k for k, _ in bad]
    t = time.gmtime(now + 20700)
    if b.get("weekly") and t.tm_wday == 5 and t.tm_hour >= 8 and now - told.get("_week", 0) > 3 * 86400: _send(m["user"], m["pass"], m["user"], "Mero Diary · यो हप्ता", week()); told["_week"] = now; sent.append("_week")
    if sent: keep(told=told)
    return sent
def _letters():
    while True:
        time.sleep(600)
        try: tell()
        except Exception as e: print("[alert]", e, flush=True)

# ── Gmail, for the codes of forgotten passwords ──
def _mail(m): S.CFG.update(smtp_host="smtp.gmail.com", smtp_port=587, smtp_user=m["user"], smtp_pass=m["pass"], mail_from=m["user"])
def _send(user, pw, to, subject, text):
    msg = EmailMessage(); msg["Subject"], msg["From"], msg["To"] = subject, user, to; msg.set_content(text)
    with smtplib.SMTP("smtp.gmail.com", 587, timeout=25) as s: s.starttls(context=ssl.create_default_context()); s.login(user, pw); s.send_message(msg)
def mail(body):
    if body.get("off"): keep(mail=None); S.CFG.update(smtp_user="", smtp_pass="", mail_from=""); A.note("Gmail हटाइयो"); return {"ok": True}
    user, pw = str(body.get("user") or "").strip().lower(), re.sub(r"\s", "", str(body.get("pass") or ""))
    if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", user): raise S.ApiError(400, "Gmail ठेगाना मिलेन।")
    if not re.match(r"^[a-z]{16}$", pw): raise S.ApiError(400, "App password १६ अक्षरको हुन्छ। Gmail को साधारण पासवर्ड चल्दैन।")
    try: _send(user, pw, user, "Mero Diary · जाँच", "यो इमेल आयो भने Mero Diary ले पासवर्डको कोड पठाउन सक्छ।")
    except smtplib.SMTPAuthenticationError: raise S.ApiError(400, "Google ले स्वीकारेन। 2-Step Verification खुला छ र app password सही छ कि हेर्नुहोस्।")
    except (OSError, smtplib.SMTPException) as e: raise S.ApiError(502, "Gmail मा पुगिएन: " + str(e)[:120])
    keep(mail={"user": user, "pass": pw}); _mail({"user": user, "pass": pw}); A.note("Gmail राखियो", user); return {"ok": True}

# ── Google Drive ──
SCOPE, FOLDER, WAIT, DO = "https://www.googleapis.com/auth/drive.file", "Mero Diary backup", {}, {"on": False, "step": "", "error": "", "pct": 0}
AUTH, TOKEN, API, UP = "https://accounts.google.com/o/oauth2/v2/auth", os.environ.get("MERO_G_TOKEN") or "https://oauth2.googleapis.com/token", os.environ.get("MERO_G_API") or "https://www.googleapis.com/drive/v3", os.environ.get("MERO_G_UP") or "https://www.googleapis.com/upload/drive/v3"
class Gone(Exception): pass
def _call(method, url, data=None, head=None, timeout=60):
    with urllib.request.urlopen(urllib.request.Request(url, data=data, method=method, headers=head or {}), timeout=timeout) as r: return r.status, dict(r.headers), r.read()
def _why(e):
    try: j = json.loads(e.read()); x = j.get("error"); return (x.get("message") if isinstance(x, dict) else j.get("error_description") or x) or str(e)
    except Exception: return str(e)
def _token():
    d = box().get("drive") or {}
    if not d.get("refresh"): raise Gone("Google सँग जोडिएको छैन।")
    if d.get("until", 0) > time.time() + 90: return d["access"]
    try: j = json.loads(_call("POST", TOKEN, urllib.parse.urlencode({"client_id": d["id"], "client_secret": d["secret"], "refresh_token": d["refresh"], "grant_type": "refresh_token"}).encode())[2])
    except urllib.error.HTTPError as e:
        if e.code in (400, 401): raise Gone("Google ले पुरानो अनुमति मानेन, फेरि जोड्नुहोस्। (" + str(_why(e))[:80] + ")")
        raise
    d.update(access=j["access_token"], until=time.time() + int(j.get("expires_in", 3600))); keep(drive=d); return d["access"]
def _g(method, path, data=None): return json.loads(_call(method, API + path, json.dumps(data).encode() if data is not None else None, {"Authorization": "Bearer " + _token(), "Content-Type": "application/json"})[2] or b"{}")
def _back(): return f"http://127.0.0.1:{S.CFG['port']}/admin/drive"
def connect(body):
    """The address of Google's own page where the keeper says yes. The answer comes back to this machine only."""
    d = box().get("drive") or {}; i = str(body.get("id") or "").strip() or d.get("id", ""); x = str(body.get("secret") or "").strip() or d.get("secret", "")
    if not re.match(r"^[\w-]+\.apps\.googleusercontent\.com$", i): raise S.ApiError(400, "Client ID मिलेन। त्यो “.apps.googleusercontent.com” मा सकिन्छ।")
    if len(x) < 10: raise S.ApiError(400, "Client secret पनि चाहिन्छ।")
    st, v = secrets.token_urlsafe(24), secrets.token_urlsafe(48); WAIT.clear(); WAIT[st] = (time.time() + 900, i, x, v)
    return {"url": AUTH + "?" + urllib.parse.urlencode({"client_id": i, "redirect_uri": _back(), "response_type": "code", "scope": SCOPE, "access_type": "offline", "prompt": "consent", "state": st, "code_challenge": base64.urlsafe_b64encode(hashlib.sha256(v.encode()).digest()).rstrip(b"=").decode(), "code_challenge_method": "S256"})}
def back(qs):
    g = lambda k: (qs.get(k) or [""])[0]; w = WAIT.pop(g("state"), None)
    if not w or w[0] < time.time(): return "समय सकियो। Admin मा फर्केर फेरि “Google सँग जोड्ने” थिच्नुहोस्।", False
    if not g("code"): return "अनुमति दिइएन।", False
    try: j = json.loads(_call("POST", TOKEN, urllib.parse.urlencode({"client_id": w[1], "client_secret": w[2], "code": g("code"), "code_verifier": w[3], "grant_type": "authorization_code", "redirect_uri": _back()}).encode())[2])
    except urllib.error.HTTPError as e: return "Google ले मानेन: " + str(_why(e))[:160], False
    except OSError as e: return "Google मा पुगिएन: " + str(e)[:120], False
    if not j.get("refresh_token") or SCOPE not in j.get("scope", SCOPE): return "Google ले पूरा अनुमति दिएन। Drive को अनुमतिमा tick लगाएर फेरि जोड्नुहोस्।", False
    d = box(); keep(drive={"id": w[1], "secret": w[2], "refresh": j["refresh_token"], "access": j["access_token"], "until": time.time() + int(j.get("expires_in", 3600)), "night": True, "last": (d.get("drive") or {}).get("last")}, key=d.get("key") or "-".join(secrets.token_hex(3) for _ in range(6)))
    A.note("Google Drive जोडियो"); return "Google Drive जोडियो। यो पाना बन्द गरेर admin मा फर्कनुहोस्।", True
def drive(qs=None):
    b = box(); d = b.get("drive") or {}
    return {"set": bool(d.get("refresh")), "client": d.get("id", ""), "night": bool(d.get("night")), "last": d.get("last"), "kept": bool(b.get("kept")), "tool": bool(shutil.which("openssl")), **DO, "mail": (b.get("mail") or {}).get("user", "") or S.CFG["smtp_user"], "folder": d.get("folder", "")}
def change(body):
    b = box(); d = b.get("drive") or {}
    if "night" in body and d: d["night"] = bool(body["night"]); keep(drive=d); A.note("रातको Drive ब्याकअप: " + ("चालू" if d["night"] else "बन्द"))
    if body.get("kept"): keep(kept=True)
    if body.get("off"):
        try: _call("POST", "https://oauth2.googleapis.com/revoke", urllib.parse.urlencode({"token": d.get("refresh", "")}).encode())
        except Exception: pass
        keep(drive=None); A.note("Google Drive हटाइयो")      # the key stays: older copies still need it
    return drive()
def key(body):
    """The key of the copies, shown to the keeper after the admin password once more: without it nobody opens them, Google or us."""
    A.again(body.get("password")); k = box().get("key")
    if not k: raise S.ApiError(404, "पहिले Google Drive जोड्नुहोस्।")
    return {"key": k}

def pack(path):
    """The database and the photos in one file, locked with the key (openssl, so it opens on any computer: kali/restore.sh)."""
    d = os.path.join(A.DUMPS(), ".drive"); shutil.rmtree(d, ignore_errors=True); os.makedirs(d, mode=0o700); C = S.CFG
    try:
        env = dict(os.environ, PGPASSWORD=C["db_password"] or "", PGSSLMODE="require" if C["db_ssl"] else "prefer"); f = os.path.join(d, "database.dump")
        r = subprocess.run([A._tool(), "-w", "-Fc", "-h", C["db_host"], "-p", str(C["db_port"]), "-U", C["db_user"], "-f", f, C["db_name"]], env=env, capture_output=True, text=True, timeout=7200)
        if r.returncode: raise RuntimeError(r.stderr.strip()[-200:])
        DO["step"] = "फोटोसहित बाँध्दै"; ks = os.path.join(d, "key")
        with os.fdopen(os.open(ks, os.O_WRONLY | os.O_CREAT, 0o600), "w") as k: k.write(box()["key"])
        with open(path, "wb") as out:
            os.chmod(path, 0o600); p = subprocess.Popen(["openssl", "enc", "-aes-256-cbc", "-pbkdf2", "-iter", "200000", "-salt", "-pass", "file:" + ks], stdin=subprocess.PIPE, stdout=out, stderr=subprocess.PIPE)
            with tarfile.open(fileobj=p.stdin, mode="w|") as t: 
                t.add(f, "database.dump")
                for r0, _, names in os.walk(S.UPLOADS):
                    for x in names:
                        p0 = os.path.join(r0, x)
                        try: t.add(p0, "uploads/" + os.path.relpath(p0, S.UPLOADS), recursive=False)
                        except FileNotFoundError: pass      # taken away by its owner just now
            p.stdin.close(); e = p.stderr.read()
            if p.wait(): raise RuntimeError(e.decode("utf-8", "replace")[-200:])
    finally: shutil.rmtree(d, ignore_errors=True)

def _folder():
    d = box()["drive"]
    if d.get("folder"):
        try:
            if not _g("GET", f"/files/{d['folder']}?fields=id,trashed").get("trashed"): return d["folder"]
        except urllib.error.HTTPError as e:
            if e.code != 404: raise
    i = _g("POST", "/files?fields=id", {"name": FOLDER, "mimeType": "application/vnd.google-apps.folder"})["id"]; d = box()["drive"]; d["folder"] = i; keep(drive=d); return i
def _send_file(path, name, folder):
    n = os.path.getsize(path); h = {"Authorization": "Bearer " + _token(), "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": "application/octet-stream", "X-Upload-Content-Length": str(n)}
    to = {k.lower(): v for k, v in _call("POST", UP + "/files?uploadType=resumable&fields=id,size,md5Checksum", json.dumps({"name": name, "parents": [folder]}).encode(), h)[1].items()}["location"]; at, STEP, md, bad = 0, 8 << 20, hashlib.md5(), 0
    with open(path, "rb") as f:
        while True:
            f.seek(at); part = f.read(STEP)
            try: s, _, body = _call("PUT", to, part, {"Content-Range": f"bytes {at}-{at + len(part) - 1}/{n}"}, 300)
            except urllib.error.HTTPError as e:
                s, body = e.code, b""
                if s != 308:
                    bad += 1
                    if s < 500 or bad > 5: raise
                    time.sleep(2 ** bad)
                    try: _call("PUT", to, b"", {"Content-Range": f"bytes */{n}"}); raise RuntimeError("अधुरो")
                    except urllib.error.HTTPError as q:
                        if q.code != 308: raise
                        got = re.search(r"-(\d+)$", q.headers.get("Range") or ""); at = int(got.group(1)) + 1 if got else 0; md = hashlib.md5(); f.seek(0); md.update(f.read(at)); continue
                got = re.search(r"-(\d+)$", e.headers.get("Range") or "") if s == 308 else None      # Google says how much of the piece it kept
                if got: part = part[:max(0, int(got.group(1)) + 1 - at)]
            md.update(part); at += len(part); DO["pct"] = round(100 * at / n)
            if at >= n: r = json.loads(body or b"{}"); break
    if r.get("md5Checksum") and r["md5Checksum"] != md.hexdigest(): raise RuntimeError("Drive मा पुगेको file मिलेन।")
    return n
MOST = 14
def upload(body=None):
    if not box().get("drive"): raise S.ApiError(409, "पहिले Google Drive जोड्नुहोस्।")
    if not shutil.which("openssl") or not A._tool(): raise S.ApiError(500, "openssl वा pg_dump भेटिएन।")
    with LOCK:
        if DO["on"]: return drive()
        DO.update(on=True, step="डाटाबेसको प्रति बनाउँदै", error="", pct=0)
    def work():
        path = os.path.join(A.DUMPS(), ".drive.enc")
        try:
            os.makedirs(A.DUMPS(), mode=0o700, exist_ok=True); need = A.folder(S.UPLOADS) + int(S.q1("SELECT pg_database_size(current_database())::text AS b")["b"])
            if shutil.disk_usage(A.DUMPS()).free < need * 1.3 + 200e6: raise RuntimeError("Computer मा ठाउँ पुगेन।")
            _token(); pack(path); DO["step"] = "Drive मा पठाउँदै"; fo = _folder(); n = _send_file(path, time.strftime("mero-diary-%Y%m%d-%H%M%S.enc"), fo)
            q = urllib.parse.quote(f"'{fo}' in parents and trashed=false and name contains 'mero-diary-'"); old = _g("GET", f"/files?q={q}&orderBy=createdTime%20desc&pageSize=100&fields=files(id,name)").get("files", [])
            for x in old[MOST:]: _g("DELETE", "/files/" + x["id"])
            d = box()["drive"]; d["last"] = {"t": int(time.time()), "size": n, "n": min(MOST, len(old))}; keep(drive=d); A.note("Google Drive मा ब्याकअप राखियो")
        except urllib.error.HTTPError as e: DO["error"] = "Google: " + str(_why(e))[:200]
        except Exception as e: DO["error"] = str(e)[:220] or type(e).__name__
        finally:
            DO.update(on=False, step=""); os.path.exists(path) and os.remove(path)
            if DO["error"]: A.note("Google Drive ब्याकअप भएन", DO["error"][:80])
    A.note("Google Drive ब्याकअप सुरु"); threading.Thread(target=work, daemon=True).start(); return drive()
def _night():
    done = ""
    while True:
        time.sleep(300)
        try:
            t = time.gmtime(time.time() + 20700); day = time.strftime("%Y-%m-%d", t); d = box().get("drive") or {}
            if d.get("night") and d.get("refresh") and t.tm_hour >= 3 and done != day and time.time() - ((d.get("last") or {}).get("t") or 0) > 20 * 3600: done = day; upload()
        except Exception as e: print("[drive]", e, flush=True)
