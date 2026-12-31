"""Mero Diary · the daily copy of each person's diary. It is locked on the phone before it leaves: what lies here is unreadable without the person's password or recovery code, also for the keeper.

The words go to `backups` (server.py). Photos, voices and videos are kept here one by one, so each travels only once:
uploads/backup/<user>/<k>/<name>, where k belongs to the key they were locked with and name says nothing about the photo."""
import base64, os, re, shutil, time

S = None
FILE_LIMIT, QUOTA, SPARE, REST = 60 << 20, int(os.environ.get("MERO_BACKUP_MB", "2048")) << 20, 5 << 30, 30 * 86400
def init(server):
    global S
    S = server
def _dir(uid, k=""):
    if k and not re.fullmatch(r"[0-9a-f]{12}", k): raise S.ApiError(400, "अनुरोध मिलेन।")
    return os.path.join(S.UPLOADS, "backup", str(int(uid)), k) if k else os.path.join(S.UPLOADS, "backup", str(int(uid)))
def _name(v):
    if not re.fullmatch(r"[0-9a-f]{32}|recovery", str(v or "")): raise S.ApiError(400, "अनुरोध मिलेन।")
    return str(v)
def _list(d):
    try: return [(x.name, x.stat()) for x in os.scandir(d) if x.is_file() and not x.name.endswith(".part")]
    except OSError: return []
def used(uid):
    n = b = 0
    try: ks = [x.name for x in os.scandir(_dir(uid)) if x.is_dir()]
    except OSError: return 0, 0
    for k in ks:
        for _, s in _list(os.path.join(_dir(uid), k)): n += 1; b += s.st_size
    return n, b
def drop(uid): shutil.rmtree(_dir(uid), ignore_errors=True)

def api_files(body, user, qs=None):
    d = _dir(user["id"], (qs or {}).get("k", ["-"])[0]); return {"names": [n for n, _ in _list(d)], "bytes": used(user["id"])[1], "most": QUOTA, "one": FILE_LIMIT}
def api_file(body, user, qs=None):
    qs = qs or {}; p = os.path.join(_dir(user["id"], qs.get("k", ["-"])[0]), _name(qs.get("name", [""])[0]))
    try:
        with open(p, "rb") as f: return {"data": base64.b64encode(f.read()).decode()}
    except OSError: raise S.ApiError(404, "यो फाइल सर्भरमा छैन।")
def api_put(raw, user, qs, headers):
    d, name = _dir(user["id"], qs.get("k", ["-"])[0]), _name(qs.get("name", [""])[0])
    if not raw.startswith(b"MDF1"): raise S.ApiError(400, "backup मिलेन।")      # only what was locked on the phone
    if used(user["id"])[1] + len(raw) > QUOTA: raise S.ApiError(413, "ब्याकअपको ठाउँ भरियो।")
    os.makedirs(d, mode=0o700, exist_ok=True)
    if shutil.disk_usage(d).free < SPARE + len(raw): raise S.ApiError(507, "सर्भरमा ठाउँ कम भयो।")
    p = os.path.join(d, name)
    with open(p + ".part", "wb") as f: f.write(raw)
    os.replace(p + ".part", p); return {"ok": True}
def api_tidy(body, user):
    """After a complete copy: photos no longer in the diary, and those of an older key, go once they have rested a month (older copies of the words may still name them)."""
    k = str(body.get("k") or "-"); _dir(user["id"], k); gone = {str(x) for x in (body.get("gone") or [])[:4000]}; now = time.time(); n = 0
    try: ks = [x.name for x in os.scandir(_dir(user["id"])) if x.is_dir()]
    except OSError: ks = []
    for j in ks:
        d = os.path.join(_dir(user["id"]), j)
        for name, s in _list(d):
            if name == "recovery" and j == k: continue
            if j == k and name in gone and not name.startswith("recovery") or j != k:
                if now - s.st_mtime > REST: os.remove(os.path.join(d, name)); n += 1
        if j != k and not os.listdir(d): os.rmdir(d)
    return {"ok": True, "gone": n}

def state():
    """For the keeper: how many diaries are safe, and since when; never a word of them."""
    r = S.q1("""SELECT count(*)::int AS all, (count(*) FILTER (WHERE b.updated_at>now()-interval '26 hours'))::int AS day, (count(*) FILTER (WHERE b.updated_at>now()-interval '7 days'))::int AS week,
        (SELECT coalesce(sum(size),0)::bigint::text FROM backup_versions) AS b, (SELECT count(*)::int FROM users WHERE email<>$1) AS people FROM backups b JOIN users u ON u.id=b.user_id WHERE u.email<>$1""", S.DEMO_EMAIL)
    f = 0
    for d, _, names in os.walk(os.path.join(S.UPLOADS, "backup")):
        for x in names:
            try: f += os.path.getsize(os.path.join(d, x))
            except OSError: pass
    return {**r, "b": int(r["b"]), "files_b": f}
