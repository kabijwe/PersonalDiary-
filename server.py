#!/usr/bin/env python3
"""
Mero Diary server — app files + friends/accounts API on PostgreSQL.

No pip packages needed: it speaks the PostgreSQL wire protocol itself (trust, password,
md5 and SCRAM-SHA-256 sign-in), so on Termux you only need:  pkg install postgresql

Run:   python server.py            (port 8080, database "merodiary")
Config: server_config.json next to this file (optional) or environment variables:
  MERO_PORT, MERO_DB_HOST, MERO_DB_PORT, MERO_DB_USER, MERO_DB_PASSWORD, MERO_DB_NAME,
  MERO_SMTP_HOST, MERO_SMTP_PORT, MERO_SMTP_USER, MERO_SMTP_PASS, MERO_MAIL_FROM
Without SMTP settings, password-reset codes are printed in this terminal instead of emailed.
"""
import base64, getpass, hashlib, hmac, json, os, re, secrets, smtplib, socket, struct, sys, threading, time
from email.message import EmailMessage
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs

HERE = os.path.dirname(os.path.abspath(__file__))


def load_config():
    cfg = {}
    path = os.path.join(HERE, "server_config.json")
    if os.path.exists(path):
        with open(path, encoding="utf-8") as f:
            cfg = json.load(f)
    def get(key, default=None):
        return os.environ.get(key, cfg.get(key, default))
    return {
        "port": int(get("MERO_PORT", 8080)),
        "db_host": get("MERO_DB_HOST", "127.0.0.1"),
        "db_port": int(get("MERO_DB_PORT", 5432)),
        "db_user": get("MERO_DB_USER", getpass.getuser()),
        "db_password": get("MERO_DB_PASSWORD", ""),
        "db_name": get("MERO_DB_NAME", "merodiary"),
        "smtp_host": get("MERO_SMTP_HOST", "smtp.gmail.com"),
        "smtp_port": int(get("MERO_SMTP_PORT", 587)),
        "smtp_user": get("MERO_SMTP_USER", ""),
        "smtp_pass": get("MERO_SMTP_PASS", ""),
        "mail_from": get("MERO_MAIL_FROM", ""),
    }

CFG = load_config()


# ───────────────────────── minimal PostgreSQL client ─────────────────────────
class PgError(Exception):
    def __init__(self, fields):
        self.fields = fields
        self.code = fields.get("C", "")
        super().__init__(fields.get("M", "PostgreSQL error"))


class Pg:
    INT_OIDS = {20, 21, 23, 26}

    def __init__(self, host, port, user, password, database):
        self.user, self.password = user, password or ""
        if host.startswith("/"):
            self.sock = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
            self.sock.connect(os.path.join(host, f".s.PGSQL.{port}"))
        else:
            self.sock = socket.create_connection((host, port), timeout=15)
        self.buf = b""
        body = struct.pack("!i", 196608) + b"user\0" + user.encode() + b"\0database\0" + database.encode() + b"\0\0"
        self.sock.sendall(struct.pack("!i", len(body) + 4) + body)
        self._auth()

    # transport
    def _recv(self, n):
        while len(self.buf) < n:
            chunk = self.sock.recv(65536)
            if not chunk:
                raise ConnectionError("PostgreSQL connection closed")
            self.buf += chunk
        out, self.buf = self.buf[:n], self.buf[n:]
        return out

    def _msg(self):
        head = self._recv(5)
        t, ln = head[:1], struct.unpack("!i", head[1:])[0]
        return t, self._recv(ln - 4)

    def _send(self, t, payload=b""):
        self.sock.sendall(t + struct.pack("!i", len(payload) + 4) + payload)

    @staticmethod
    def _err(payload):
        fields = {}
        for part in payload.split(b"\0"):
            if part:
                fields[chr(part[0])] = part[1:].decode("utf-8", "replace")
        return PgError(fields)

    # authentication
    def _auth(self):
        nonce = client_first_bare = None
        salted = None
        while True:
            t, p = self._msg()
            if t == b"E":
                raise self._err(p)
            if t == b"R":
                code = struct.unpack("!i", p[:4])[0]
                if code == 0:
                    continue
                if code == 3:
                    self._send(b"p", self.password.encode() + b"\0")
                elif code == 5:
                    inner = hashlib.md5((self.password + self.user).encode()).hexdigest()
                    outer = "md5" + hashlib.md5(inner.encode() + p[4:8]).hexdigest()
                    self._send(b"p", outer.encode() + b"\0")
                elif code == 10:
                    if b"SCRAM-SHA-256" not in p[4:]:
                        raise ConnectionError("PostgreSQL wants an unsupported sign-in method")
                    nonce = base64.b64encode(secrets.token_bytes(18)).decode()
                    client_first_bare = "n=,r=" + nonce
                    first = ("n,," + client_first_bare).encode()
                    self._send(b"p", b"SCRAM-SHA-256\0" + struct.pack("!i", len(first)) + first)
                elif code == 11:
                    server_first = p[4:].decode()
                    attrs = dict(kv.split("=", 1) for kv in server_first.split(","))
                    if not attrs["r"].startswith(nonce):
                        raise ConnectionError("SCRAM nonce mismatch")
                    salted = hashlib.pbkdf2_hmac("sha256", self.password.encode(), base64.b64decode(attrs["s"]), int(attrs["i"]))
                    client_key = hmac.new(salted, b"Client Key", "sha256").digest()
                    stored = hashlib.sha256(client_key).digest()
                    without_proof = "c=biws,r=" + attrs["r"]
                    auth_msg = ",".join([client_first_bare, server_first, without_proof]).encode()
                    sig = hmac.new(stored, auth_msg, "sha256").digest()
                    proof = bytes(a ^ b for a, b in zip(client_key, sig))
                    self._auth_msg = auth_msg
                    self._send(b"p", (without_proof + ",p=" + base64.b64encode(proof).decode()).encode())
                elif code == 12:
                    server_key = hmac.new(salted, b"Server Key", "sha256").digest()
                    expect = base64.b64encode(hmac.new(server_key, self._auth_msg, "sha256").digest()).decode()
                    if dict(kv.split("=", 1) for kv in p[4:].decode().split(",")).get("v") != expect:
                        raise ConnectionError("SCRAM server signature mismatch")
                else:
                    raise ConnectionError(f"Unsupported PostgreSQL auth method {code}")
            elif t == b"Z":
                return

    # queries: extended protocol, all parameters sent as text (no string building → no SQL injection)
    def query(self, sql, params=()):
        parts = []
        for v in params:
            if v is None:
                parts.append(struct.pack("!i", -1))
            else:
                if isinstance(v, bool):
                    v = "t" if v else "f"
                b = str(v).encode()
                parts.append(struct.pack("!i", len(b)) + b)
        self._send(b"P", b"\0" + sql.encode() + b"\0" + struct.pack("!h", 0))
        self._send(b"B", b"\0\0" + struct.pack("!h", 0) + struct.pack("!h", len(params)) + b"".join(parts) + struct.pack("!h", 0))
        self._send(b"D", b"P\0")
        self._send(b"E", b"\0" + struct.pack("!i", 0))
        self._send(b"S")
        cols, rows, error = [], [], None
        while True:
            t, p = self._msg()
            if t == b"T":
                n = struct.unpack("!h", p[:2])[0]; i = 2
                cols = []
                for _ in range(n):
                    end = p.index(b"\0", i)
                    name = p[i:end].decode(); i = end + 1
                    oid = struct.unpack("!i", p[i + 6:i + 10])[0]
                    cols.append((name, oid)); i += 18
            elif t == b"D":
                n = struct.unpack("!h", p[:2])[0]; i = 2; row = {}
                for k in range(n):
                    ln = struct.unpack("!i", p[i:i + 4])[0]; i += 4
                    name, oid = cols[k]
                    if ln == -1:
                        row[name] = None
                    else:
                        raw = p[i:i + ln].decode(); i += ln
                        row[name] = int(raw) if oid in self.INT_OIDS else (raw == "t") if oid == 16 else raw
                rows.append(row)
            elif t == b"E":
                error = self._err(p)
            elif t == b"Z":
                if error:
                    raise error
                return rows

    def close(self):
        try:
            self._send(b"X"); self.sock.close()
        except OSError:
            pass


_local = threading.local()

def db():
    conn = getattr(_local, "conn", None)
    if conn is None:
        conn = Pg(CFG["db_host"], CFG["db_port"], CFG["db_user"], CFG["db_password"], CFG["db_name"])
        _local.conn = conn
    return conn

def q(sql, *params):
    try:
        return db().query(sql, params)
    except (ConnectionError, OSError):
        _local.conn = None           # reconnect once (e.g. PostgreSQL restarted)
        return db().query(sql, params)

def q1(sql, *params):
    rows = q(sql, *params)
    return rows[0] if rows else None


SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
  id          SERIAL PRIMARY KEY,
  email       TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL,
  friend_code TEXT NOT NULL UNIQUE,
  pass_hash   TEXT NOT NULL,
  pass_salt   TEXT NOT NULL,
  bio         TEXT NOT NULL DEFAULT '',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE TABLE IF NOT EXISTS password_resets (
  user_id    INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  code_hash  TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  tries      INTEGER NOT NULL DEFAULT 0,
  sent_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS friendships (
  id         SERIAL PRIMARY KEY,
  requester  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  addressee  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status     TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (requester, addressee),
  CHECK (requester <> addressee)
);
CREATE TABLE IF NOT EXISTS shared_posts (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  local_id    TEXT NOT NULL,
  title       TEXT NOT NULL DEFAULT '',
  content     TEXT NOT NULL DEFAULT '',
  mood        TEXT NOT NULL DEFAULT '',
  visibility  TEXT NOT NULL CHECK (visibility IN ('friends','public')),
  entry_date  TEXT NOT NULL DEFAULT '',
  place       TEXT NOT NULL DEFAULT '',
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, local_id)
);
CREATE INDEX IF NOT EXISTS shared_posts_user ON shared_posts(user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS users_name_lower ON users(lower(name));
"""

def init_db():
    for stmt in [s.strip() for s in SCHEMA.split(";") if s.strip()]:
        q(stmt)


# ───────────────────────── helpers ─────────────────────────
CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

def hash_password(pw, salt=None):
    salt = salt or secrets.token_hex(16)
    return hashlib.pbkdf2_hmac("sha256", pw.encode(), bytes.fromhex(salt), 200_000).hex(), salt

def sha(s):
    return hashlib.sha256(s.encode()).hexdigest()

def new_friend_code():
    while True:
        code = "KBJ-" + "".join(secrets.choice(CODE_ALPHABET) for _ in range(6))
        if not q1("SELECT 1 AS x FROM users WHERE friend_code=$1", code):
            return code

def norm_code(s):
    s = re.sub(r"[^A-Z0-9]", "", (s or "").upper())
    if s.startswith("KBJ"):
        s = s[3:]
    return "KBJ-" + s if len(s) == 6 else None

def new_session(user_id):
    token = secrets.token_urlsafe(32)
    q("INSERT INTO sessions(token_hash,user_id,expires_at) VALUES($1,$2, now() + interval '60 days')", sha(token), user_id)
    return token

def public_user(u):
    return {"id": u["id"], "name": u["name"], "code": u["friend_code"], "bio": u.get("bio", "")}

def me_payload(u):
    d = public_user(u); d["email"] = u["email"]; return d

def relation(me_id, other_id):
    r = q1("SELECT id,requester,status FROM friendships WHERE (requester=$1 AND addressee=$2) OR (requester=$2 AND addressee=$1)", me_id, other_id)
    if not r:
        return "none", None
    if r["status"] == "accepted":
        return "friends", r["id"]
    return ("outgoing" if r["requester"] == me_id else "incoming"), r["id"]

def send_reset_mail(to, name, code):
    body = (f"नमस्ते {name},\n\nMero Diary को पासवर्ड बदल्ने कोड: {code}\n\n"
            "यो कोड १५ मिनेटसम्म मात्र चल्छ। तपाईंले माग्नुभएको होइन भने यो इमेल बेवास्ता गर्नुहोस्।\n\n— Mero Diary")
    if not (CFG["smtp_user"] and CFG["smtp_pass"]):
        print(f"\n[reset] SMTP सेट छैन — {to} को कोड: {code}\n", flush=True)
        return
    def worker():
        try:
            msg = EmailMessage()
            msg["Subject"] = "Mero Diary · पासवर्ड रिसेट कोड"
            msg["From"] = CFG["mail_from"] or CFG["smtp_user"]
            msg["To"] = to
            msg.set_content(body)
            with smtplib.SMTP(CFG["smtp_host"], CFG["smtp_port"], timeout=20) as s:
                s.starttls(); s.login(CFG["smtp_user"], CFG["smtp_pass"]); s.send_message(msg)
            print(f"[reset] कोड इमेल पठाइयो: {to}", flush=True)
        except Exception as e:
            print(f"[reset] इमेल पठाउन सकिएन ({e}); कोड: {code}", flush=True)
    threading.Thread(target=worker, daemon=True).start()


class ApiError(Exception):
    def __init__(self, status, message):
        super().__init__(message); self.status = status; self.message = message


# ───────────────────────── API ─────────────────────────
def api_signup(body, user):
    email = (body.get("email") or "").strip().lower()
    name = (body.get("name") or "").strip()[:60]
    pw = body.get("password") or ""
    if not EMAIL_RE.match(email): raise ApiError(400, "इमेल ठेगाना मिलेन।")
    if len(name) < 2: raise ApiError(400, "नाम कम्तीमा २ अक्षरको हुनुपर्छ।")
    if len(pw) < 6: raise ApiError(400, "पासवर्ड कम्तीमा ६ अक्षरको हुनुपर्छ।")
    if q1("SELECT 1 AS x FROM users WHERE email=$1", email): raise ApiError(409, "यो इमेलमा खाता पहिल्यै छ। लगइन गर्नुहोस्।")
    h, salt = hash_password(pw)
    u = q1("INSERT INTO users(email,name,friend_code,pass_hash,pass_salt) VALUES($1,$2,$3,$4,$5) RETURNING *", email, name, new_friend_code(), h, salt)
    return {"token": new_session(u["id"]), "user": me_payload(u)}

_fails = {}
def api_login(body, user):
    email = (body.get("email") or "").strip().lower()
    pw = body.get("password") or ""
    n, until = _fails.get(email, (0, 0))
    if until > time.time(): raise ApiError(429, f"धेरै पटक गलत भयो। {int(until - time.time()) + 1} सेकेन्डपछि प्रयास गर्नुहोस्।")
    u = q1("SELECT * FROM users WHERE email=$1", email)
    if not u or not hmac.compare_digest(hash_password(pw, u["pass_salt"])[0], u["pass_hash"]):
        n += 1; _fails[email] = (n, time.time() + 30 if n >= 5 else 0)
        raise ApiError(401, "इमेल वा पासवर्ड मिलेन।")
    _fails.pop(email, None)
    return {"token": new_session(u["id"]), "user": me_payload(u)}

def api_logout(body, user, token=None):
    if token: q("DELETE FROM sessions WHERE token_hash=$1", sha(token))
    return {"ok": True}

def api_me(body, user):
    return {"user": me_payload(user)}

def api_profile(body, user):
    name = (body.get("name") or user["name"]).strip()[:60]
    bio = (body.get("bio") or "").strip()[:200]
    if len(name) < 2: raise ApiError(400, "नाम कम्तीमा २ अक्षरको हुनुपर्छ।")
    u = q1("UPDATE users SET name=$1, bio=$2 WHERE id=$3 RETURNING *", name, bio, user["id"])
    return {"user": me_payload(u)}

def api_change_password(body, user):
    if not hmac.compare_digest(hash_password(body.get("old") or "", user["pass_salt"])[0], user["pass_hash"]):
        raise ApiError(401, "हालको पासवर्ड मिलेन।")
    new = body.get("new") or ""
    if len(new) < 6: raise ApiError(400, "नयाँ पासवर्ड कम्तीमा ६ अक्षरको हुनुपर्छ।")
    h, salt = hash_password(new)
    q("UPDATE users SET pass_hash=$1, pass_salt=$2 WHERE id=$3", h, salt, user["id"])
    return {"ok": True}

def api_reset_request(body, user):
    email = (body.get("email") or "").strip().lower()
    u = q1("SELECT * FROM users WHERE email=$1", email)
    if u:
        recent = q1("SELECT 1 AS x FROM password_resets WHERE user_id=$1 AND sent_at > now() - interval '60 seconds'", u["id"])
        if recent: raise ApiError(429, "भर्खरै कोड पठाइयो। एक मिनेटपछि फेरि माग्नुहोस्।")
        code = f"{secrets.randbelow(10**6):06d}"
        q("""INSERT INTO password_resets(user_id,code_hash,expires_at,tries,sent_at) VALUES($1,$2, now() + interval '15 minutes',0,now())
             ON CONFLICT (user_id) DO UPDATE SET code_hash=EXCLUDED.code_hash, expires_at=EXCLUDED.expires_at, tries=0, sent_at=now()""",
          u["id"], sha(code))
        send_reset_mail(email, u["name"], code)
    # same answer whether or not the email exists, so accounts can't be discovered this way
    return {"ok": True, "message": "यो इमेलमा खाता भए ६ अङ्कको कोड पठाइयो।"}

def api_reset_confirm(body, user):
    email = (body.get("email") or "").strip().lower()
    code = re.sub(r"\D", "", body.get("code") or "")
    new = body.get("password") or ""
    if len(new) < 6: raise ApiError(400, "नयाँ पासवर्ड कम्तीमा ६ अक्षरको हुनुपर्छ।")
    u = q1("SELECT * FROM users WHERE email=$1", email)
    r = u and q1("SELECT * FROM password_resets WHERE user_id=$1 AND expires_at > now()", u["id"])
    if not r: raise ApiError(400, "कोड मिलेन वा म्याद सकियो। नयाँ कोड माग्नुहोस्।")
    if r["tries"] >= 5:
        q("DELETE FROM password_resets WHERE user_id=$1", u["id"])
        raise ApiError(429, "धेरै पटक गलत कोड। नयाँ कोड माग्नुहोस्।")
    if not hmac.compare_digest(sha(code), r["code_hash"]):
        q("UPDATE password_resets SET tries=tries+1 WHERE user_id=$1", u["id"])
        raise ApiError(400, "कोड मिलेन।")
    h, salt = hash_password(new)
    q("UPDATE users SET pass_hash=$1, pass_salt=$2 WHERE id=$3", h, salt, u["id"])
    q("DELETE FROM password_resets WHERE user_id=$1", u["id"])
    q("DELETE FROM sessions WHERE user_id=$1", u["id"])
    return {"token": new_session(u["id"]), "user": me_payload(u)}

def api_search(body, user, qs=None):
    term = ((qs or {}).get("q", [""])[0]).strip()
    if len(term) < 2: return {"results": []}
    code = norm_code(term)
    rows = []
    if code:
        rows = q("SELECT * FROM users WHERE friend_code=$1 AND id<>$2", code, user["id"])
    if not rows and EMAIL_RE.match(term.lower()):
        rows = q("SELECT * FROM users WHERE email=$1 AND id<>$2", term.lower(), user["id"])
    if not rows:
        like = "%" + term.lower().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%"
        rows = q("SELECT * FROM users WHERE lower(name) LIKE $1 AND id<>$2 ORDER BY name LIMIT 20", like, user["id"])
    out = []
    for u in rows:
        d = public_user(u); d["relation"], d["friendship_id"] = relation(user["id"], u["id"]); out.append(d)
    return {"results": out}

def api_friend_request(body, user):
    target = None
    if body.get("code"):
        code = norm_code(body["code"])
        target = code and q1("SELECT * FROM users WHERE friend_code=$1", code)
    elif body.get("user_id"):
        target = q1("SELECT * FROM users WHERE id=$1", int(body["user_id"]))
    if not target: raise ApiError(404, "यो कोड भएको प्रयोगकर्ता भेटिएन।")
    if target["id"] == user["id"]: raise ApiError(400, "यो तपाईंकै कोड हो।")
    rel, fid = relation(user["id"], target["id"])
    if rel == "friends": return {"status": "friends", "message": f"{target['name']} पहिल्यै साथी हुनुहुन्छ।"}
    if rel == "outgoing": return {"status": "outgoing", "message": "अनुरोध पहिल्यै पठाइसकिएको छ।"}
    if rel == "incoming":
        q("UPDATE friendships SET status='accepted' WHERE id=$1", fid)
        return {"status": "friends", "message": f"{target['name']} अब तपाईंको साथी।"}
    q("INSERT INTO friendships(requester,addressee) VALUES($1,$2)", user["id"], target["id"])
    return {"status": "outgoing", "message": f"{target['name']} लाई साथी अनुरोध पठाइयो।"}

def api_friend_respond(body, user):
    fid = int(body.get("id") or 0)
    r = q1("SELECT * FROM friendships WHERE id=$1 AND addressee=$2 AND status='pending'", fid, user["id"])
    if not r: raise ApiError(404, "अनुरोध भेटिएन।")
    if body.get("accept"):
        q("UPDATE friendships SET status='accepted' WHERE id=$1", fid)
        return {"status": "friends"}
    q("DELETE FROM friendships WHERE id=$1", fid)
    return {"status": "none"}

def api_friend_remove(body, user):
    fid = int(body.get("id") or 0)
    q("DELETE FROM friendships WHERE id=$1 AND (requester=$2 OR addressee=$2)", fid, user["id"])
    return {"ok": True}

def api_friends(body, user):
    rows = q("""SELECT f.id AS fid, f.status, f.requester, u.* FROM friendships f
                JOIN users u ON u.id = CASE WHEN f.requester=$1 THEN f.addressee ELSE f.requester END
                WHERE f.requester=$1 OR f.addressee=$1 ORDER BY f.created_at DESC""", user["id"])
    out = {"friends": [], "incoming": [], "outgoing": []}
    for r in rows:
        d = public_user(r); d["friendship_id"] = r["fid"]
        key = "friends" if r["status"] == "accepted" else ("outgoing" if r["requester"] == user["id"] else "incoming")
        out[key].append(d)
    return out

def api_post_sync(body, user):
    local_id = str(body.get("local_id") or "")[:80]
    vis = body.get("visibility")
    if not local_id: raise ApiError(400, "local_id चाहिन्छ।")
    if vis not in ("friends", "public", "selected"):
        q("DELETE FROM shared_posts WHERE user_id=$1 AND local_id=$2", user["id"], local_id)
        return {"shared": False}
    vis = "friends" if vis == "selected" else vis
    q("""INSERT INTO shared_posts(user_id,local_id,title,content,mood,visibility,entry_date,place,updated_at)
         VALUES($1,$2,$3,$4,$5,$6,$7,$8,now())
         ON CONFLICT (user_id,local_id) DO UPDATE SET title=EXCLUDED.title, content=EXCLUDED.content, mood=EXCLUDED.mood,
           visibility=EXCLUDED.visibility, entry_date=EXCLUDED.entry_date, place=EXCLUDED.place, updated_at=now()""",
      user["id"], local_id, str(body.get("title") or "")[:200], str(body.get("content") or "")[:20000],
      str(body.get("mood") or "")[:20], vis, str(body.get("date") or "")[:10], str(body.get("place") or "")[:120])
    return {"shared": True}

def api_post_delete(body, user):
    q("DELETE FROM shared_posts WHERE user_id=$1 AND local_id=$2", user["id"], str(body.get("local_id") or ""))
    return {"ok": True}

def api_feed(body, user):
    rows = q("""SELECT p.*, u.name, u.friend_code FROM shared_posts p JOIN users u ON u.id=p.user_id
                WHERE p.user_id <> $1 AND (p.visibility='public' OR EXISTS (
                  SELECT 1 FROM friendships f WHERE f.status='accepted' AND
                  ((f.requester=$1 AND f.addressee=p.user_id) OR (f.addressee=$1 AND f.requester=p.user_id))))
                ORDER BY p.updated_at DESC LIMIT 60""", user["id"])
    return {"posts": [{"id": r["id"], "author": r["name"], "code": r["friend_code"], "title": r["title"], "content": r["content"],
                       "mood": r["mood"], "visibility": r["visibility"], "date": r["entry_date"], "place": r["place"],
                       "updated": r["updated_at"]} for r in rows]}

ROUTES = {
    ("POST", "/api/signup"): (api_signup, False),
    ("POST", "/api/login"): (api_login, False),
    ("POST", "/api/logout"): (api_logout, True),
    ("GET", "/api/me"): (api_me, True),
    ("POST", "/api/profile"): (api_profile, True),
    ("POST", "/api/password"): (api_change_password, True),
    ("POST", "/api/reset/request"): (api_reset_request, False),
    ("POST", "/api/reset/confirm"): (api_reset_confirm, False),
    ("GET", "/api/users/search"): (api_search, True),
    ("GET", "/api/friends"): (api_friends, True),
    ("POST", "/api/friends/request"): (api_friend_request, True),
    ("POST", "/api/friends/respond"): (api_friend_respond, True),
    ("POST", "/api/friends/remove"): (api_friend_remove, True),
    ("POST", "/api/posts/sync"): (api_post_sync, True),
    ("POST", "/api/posts/delete"): (api_post_delete, True),
    ("GET", "/api/feed"): (api_feed, True),
}


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=HERE, **kw)

    def log_message(self, fmt, *args):
        if self.path.startswith("/api/"):
            sys.stderr.write("%s %s\n" % (self.log_date_time_string(), fmt % args))

    def end_headers(self):
        if self.path.startswith("/api/"):
            self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def _json(self, status, data):
        raw = json.dumps(data, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def _api(self, method):
        url = urlparse(self.path)
        route = ROUTES.get((method, url.path))
        if not route:
            return self._json(404, {"error": "API भेटिएन।"})
        fn, needs_auth = route
        try:
            body = {}
            if method == "POST":
                ln = int(self.headers.get("Content-Length") or 0)
                if ln > 200_000: raise ApiError(413, "डाटा धेरै ठूलो भयो।")
                body = json.loads(self.rfile.read(ln) or b"{}")
            user, token = None, None
            auth = self.headers.get("Authorization", "")
            if auth.startswith("Bearer "):
                token = auth[7:].strip()
                user = q1("""SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id
                             WHERE s.token_hash=$1 AND s.expires_at > now()""", sha(token))
            if needs_auth and not user:
                raise ApiError(401, "फेरि लगइन गर्नुहोस्।")
            if fn is api_search:
                result = fn(body, user, parse_qs(url.query))
            elif fn is api_logout:
                result = fn(body, user, token)
            else:
                result = fn(body, user)
            self._json(200, result)
        except ApiError as e:
            self._json(e.status, {"error": e.message})
        except PgError as e:
            print("[db]", e, flush=True)
            self._json(500, {"error": "डाटाबेसमा समस्या आयो।"})
        except (ConnectionError, OSError) as e:
            print("[db] connection:", e, flush=True)
            self._json(503, {"error": "PostgreSQL चलेको छैन।"})
        except (ValueError, json.JSONDecodeError):
            self._json(400, {"error": "अनुरोध मिलेन।"})

    def do_GET(self):
        if self.path.startswith("/api/"):
            return self._api("GET")
        return super().do_GET()

    def do_POST(self):
        if self.path.startswith("/api/"):
            return self._api("POST")
        self._json(405, {"error": "Method not allowed"})


def main():
    try:
        init_db()
    except PgError as e:
        if e.code == "3D000":
            print(f"\nडाटाबेस '{CFG['db_name']}' छैन। पहिले चलाउनुहोस्:  createdb {CFG['db_name']}\n"); sys.exit(1)
        raise
    except (ConnectionError, OSError) as e:
        print(f"\nPostgreSQL सँग जोडिन सकिएन ({CFG['db_host']}:{CFG['db_port']}): {e}")
        print("Termux मा सुरु गर्न:  pg_ctl -D $PREFIX/var/lib/postgresql start\n"); sys.exit(1)
    httpd = ThreadingHTTPServer(("0.0.0.0", CFG["port"]), Handler)
    lan = "?"
    for target in ("8.8.8.8", "192.168.1.1", "10.255.255.255"):
        try:
            probe = socket.socket(socket.AF_INET, socket.SOCK_DGRAM); probe.connect((target, 80))
            ip = probe.getsockname()[0]; probe.close()
            if ip and not ip.startswith("127.") and ip != "0.0.0.0":
                lan = ip; break
        except OSError:
            pass
    print(f"Mero Diary चल्यो → http://localhost:{CFG['port']}  (WiFi: http://{lan}:{CFG['port']})")
    print(f"PostgreSQL: {CFG['db_user']}@{CFG['db_host']}:{CFG['db_port']}/{CFG['db_name']}")
    print("SMTP: " + ("सेट छ — रिसेट कोड इमेलमा जान्छ" if CFG["smtp_user"] else "सेट छैन — रिसेट कोड यहीँ देखिन्छ"))
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nबन्द भयो।")


if __name__ == "__main__":
    main()
