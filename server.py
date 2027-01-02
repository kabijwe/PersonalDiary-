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
import base64, getpass, gzip, hashlib, hmac, html, io, json, os, re, secrets, smtplib, socket, ssl, struct, sys, threading, time
from email.message import EmailMessage
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs
import mero_admin
import mero_here, mero_keep, mero_near, mero_people, mero_radio, mero_rank, mero_talk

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
        # 0.0.0.0 = this phone's every address (WiFi, hotspot, localhost) so others on the same network can open it
        "host": get("MERO_HOST", "0.0.0.0"),
        "db_host": get("MERO_DB_HOST", "127.0.0.1"),
        "db_port": int(get("MERO_DB_PORT", 5432)),
        "db_user": get("MERO_DB_USER", getpass.getuser()),
        "db_password": get("MERO_DB_PASSWORD", ""),
        "db_name": get("MERO_DB_NAME", "merodiary"),
        "db_ssl": str(get("MERO_DB_SSL", "")).lower() in ("1", "true", "require", "yes"),
        "smtp_host": get("MERO_SMTP_HOST", "smtp.gmail.com"),
        "smtp_port": int(get("MERO_SMTP_PORT", 587)),
        "smtp_user": get("MERO_SMTP_USER", ""),
        "smtp_pass": get("MERO_SMTP_PASS", ""),
        "mail_from": get("MERO_MAIL_FROM", ""),
        # स्वतः लेख्ने AI (ऐच्छिक): key server_config.json वा ANTHROPIC_API_KEY मा मात्र राख्नुहोस्, git मा होइन
        "ai_key": get("ANTHROPIC_API_KEY", cfg.get("anthropic_api_key", "")),
        # SMS बाट खर्च: WiFi बाट यो इमेलको खाता मात्र (खाली भए पहिलो खाता = फोनको मालिक)
        "owner_email": str(get("MERO_OWNER_EMAIL", "")).strip().lower(),
        "ai_model": get("MERO_AI_MODEL", "claude-haiku-5-5"),
        "ai_url": get("MERO_AI_URL", "https://api.anthropic.com/v1/messages"),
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

    def __init__(self, host, port, user, password, database, use_ssl=False):
        self.user, self.password = user, password or ""
        if host.startswith("/"):
            self.sock = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
            self.sock.connect(os.path.join(host, f".s.PGSQL.{port}"))
        else:
            self.sock = socket.create_connection((host, port), timeout=15)
            self.sock.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)   # small questions leave at once
            if use_ssl:                       # online databases (Supabase, Neon…) need TLS
                self.sock.sendall(struct.pack("!ii", 8, 80877103))
                if self.sock.recv(1) != b"S":
                    raise ConnectionError("यो PostgreSQL ले SSL दिँदैन")
                self.sock = ssl.create_default_context().wrap_socket(self.sock, server_hostname=host)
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
        msg = lambda kind, body=b"": kind + struct.pack("!i", len(body) + 4) + body
        self.sock.sendall(msg(b"P", b"\0" + sql.encode() + b"\0" + struct.pack("!h", 0))      # the five parts of a question in one packet
                          + msg(b"B", b"\0\0" + struct.pack("!h", 0) + struct.pack("!h", len(params)) + b"".join(parts) + struct.pack("!h", 0))
                          + msg(b"D", b"P\0") + msg(b"E", b"\0" + struct.pack("!i", 0)) + msg(b"S"))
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

# A request borrows an open connection and gives it back. Opening a new one for every request was the slowest part of the server,
# and never more than MERO_DB_POOL are open for requests, so a rush waits in line instead of knocking PostgreSQL over.
_POOL_MAX = max(2, int(os.environ.get("MERO_DB_POOL") or 20))
_slots, _idle, _idle_lock = threading.BoundedSemaphore(_POOL_MAX), [], threading.Lock()

def _connect():
    return Pg(CFG["db_host"], CFG["db_port"], CFG["db_user"], CFG["db_password"], CFG["db_name"], CFG["db_ssl"])

def db():
    conn = getattr(_local, "conn", None)
    if conn is None:
        if getattr(_local, "request", False):
            if not getattr(_local, "slot", False):
                if not _slots.acquire(timeout=20): raise ApiError(503, "सर्भर अहिले व्यस्त छ। एकछिनपछि फेरि प्रयास गर्नुहोस्।")
                _local.slot = True
            with _idle_lock: conn = _idle.pop() if _idle else None
        conn = conn or _connect()
        _local.conn = conn
    return conn

def give_back():
    """End of a request: its connection goes to the next one."""
    conn, _local.conn = getattr(_local, "conn", None), None
    if conn is not None:
        with _idle_lock: _idle.append(conn)
    if getattr(_local, "slot", False): _local.slot = False; _slots.release()

def _drop(everything=False):
    conn, _local.conn = getattr(_local, "conn", None), None
    with _idle_lock:
        gone = _idle[:] if everything else []
        if everything: _idle.clear()
    for c in [conn] + gone:
        try: c.sock.close()
        except Exception: pass

def q(sql, *params):
    try:
        return db().query(sql, params)
    except (PgError, ApiError):
        raise
    except (ConnectionError, OSError):
        _drop(True)                  # reconnect once (e.g. PostgreSQL restarted): the waiting ones are dead as well
        return db().query(sql, params)
    except Exception:
        _drop(); raise               # stopped in the middle of an answer: never hand such a connection on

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
ALTER TABLE shared_posts DROP CONSTRAINT IF EXISTS shared_posts_visibility_check;
ALTER TABLE shared_posts ADD CONSTRAINT shared_posts_visibility_check CHECK (visibility IN ('friends','public','selected'));
CREATE TABLE IF NOT EXISTS post_audience (
  post_id INTEGER NOT NULL REFERENCES shared_posts(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (post_id, user_id)
);
CREATE TABLE IF NOT EXISTS post_media (
  id        SERIAL PRIMARY KEY,
  post_id   INTEGER NOT NULL REFERENCES shared_posts(id) ON DELETE CASCADE,
  local_key TEXT NOT NULL,
  kind      TEXT NOT NULL,
  mime      TEXT NOT NULL,
  path      TEXT NOT NULL,
  size      INTEGER NOT NULL,
  position  INTEGER NOT NULL DEFAULT 0,
  UNIQUE (post_id, local_key)
);
CREATE TABLE IF NOT EXISTS reactions (
  post_id    INTEGER NOT NULL REFERENCES shared_posts(id) ON DELETE CASCADE,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, user_id)
);
CREATE TABLE IF NOT EXISTS comments (
  id         SERIAL PRIMARY KEY,
  post_id    INTEGER NOT NULL REFERENCES shared_posts(id) ON DELETE CASCADE,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body       TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS comments_post ON comments(post_id, created_at);
CREATE TABLE IF NOT EXISTS messages (
  id         SERIAL PRIMARY KEY,
  sender     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  receiver   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body       TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  read_at    TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS messages_pair ON messages(sender, receiver, created_at);
ALTER TABLE shared_posts ADD COLUMN IF NOT EXISTS entry_time TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS shared_posts_date ON shared_posts(entry_date DESC, id DESC);
ALTER TABLE users ADD COLUMN IF NOT EXISTS birthday TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS cover TEXT NOT NULL DEFAULT '';
CREATE TABLE IF NOT EXISTS backup_versions (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  data       TEXT NOT NULL,
  size       INTEGER NOT NULL,
  entries    INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS backup_versions_user ON backup_versions(user_id, created_at DESC);
CREATE TABLE IF NOT EXISTS track_points (
  id       SERIAL PRIMARY KEY,
  trip_id  TEXT NOT NULL DEFAULT '',
  t        BIGINT NOT NULL,
  lat      DOUBLE PRECISION NOT NULL,
  lon      DOUBLE PRECISION NOT NULL,
  alt      DOUBLE PRECISION,
  acc      DOUBLE PRECISION,
  speed    DOUBLE PRECISION,
  provider TEXT NOT NULL DEFAULT '',
  weather  TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS track_points_t ON track_points(t);
CREATE SEQUENCE IF NOT EXISTS diary_rev;
CREATE TABLE IF NOT EXISTS diary_items (
  user_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind     TEXT NOT NULL,
  item_id  TEXT NOT NULL,
  data     TEXT NOT NULL DEFAULT '',
  updated  BIGINT NOT NULL DEFAULT 0,
  deleted  BOOLEAN NOT NULL DEFAULT false,
  rev      BIGINT NOT NULL DEFAULT nextval('diary_rev'),
  device   TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (user_id, kind, item_id)
);
CREATE INDEX IF NOT EXISTS diary_items_rev ON diary_items(user_id, rev);
CREATE INDEX IF NOT EXISTS friendships_addressee ON friendships(addressee);
CREATE INDEX IF NOT EXISTS messages_unread ON messages(receiver, sender) WHERE read_at IS NULL;
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS sessions_expires ON sessions(expires_at);
CREATE TABLE IF NOT EXISTS backups (
  user_id    INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  data       TEXT NOT NULL,
  size       INTEGER NOT NULL,
  entries    INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
)
"""

UPLOADS = os.path.join(HERE, "uploads")

def init_db():
    for stmt in [s.strip() for s in SCHEMA.split(";") if s.strip()]:
        q(stmt)
    mero_admin.init(sys.modules[__name__])
    os.makedirs(UPLOADS, exist_ok=True)
    try: ensure_demo()
    except Exception as e: print("demo user:", e)


# ───────────────────────── trip tracker (Termux) ─────────────────────────
# Browsers stop GPS when the app is in the background, so during a trip the server (running in Termux)
# reads the phone's location with Termux:API's `termux-location` every N minutes, adds the weather from
# open-meteo, and keeps the points; the app imports them when it is opened. Only reachable from this phone.
import shutil, subprocess, urllib.request, urllib.error
TRACK = {"on": False, "trip": "", "name": "", "interval": 60, "last": None, "error": "", "count": 0, "started": None}
_track_stop = threading.Event()
_track_thread = None
# ───────────── SMS बाट आम्दानी/खर्च (Termux:API `termux-sms-list`) ─────────────
# Only senders the owner picks are parsed; OTP/code messages are dropped; the full SMS text never leaves this
# server: the app gets amount, debit/credit, date, sender and a short masked note only.
SMS_OTP = re.compile(r"\b(otp|one[ -]?time|verification|passcode|password|pin\b|cvv|code\s*[:is]|कोड|पासवर्ड)", re.I)
SMS_AMT = re.compile(r"(?:NPR|Rs\.?|रु\.?|रू\.?|Nrs\.?)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)|([0-9][0-9,]*(?:\.[0-9]{1,2})?)\s*(?:NPR|Rs\b|रु)", re.I)
SMS_DR = re.compile(r"debit(?:ed)?|withdra(?:wn|wal)|deducted|\bpaid\b|payment\s+(?:of|to|for)|purchase|spent|sent\s+to|transferred\s+to|\bdr\b|खर्च|डेबिट|भुक्तानी", re.I)
SMS_CR = re.compile(r"credit(?:ed)?|deposit(?:ed)?|received|refund|cash\s*back|\bcr\b|जम्मा|क्रेडिट|प्राप्त", re.I)
SMS_BAL = re.compile(r"(?:avl\.?|available|avail\.?|current|total|ledger|a/c)?\s*bal(?:ance)?\.?\s*(?:is|:|of)?\s*$", re.I)
SMS_REM = re.compile(r"\b(?:remarks?|rmks?|narration|desc(?:ription)?|purpose|particulars?)\b\s*[:\-]?\s*([^.;\n]{2,40})", re.I)
SMS_NOTE_KW = re.compile(r"\b(?:for|to|at|from)\b\s*[:\-]?\s*", re.I)
SMS_NOTE_TXT = re.compile(r"[A-Za-z\u0900-\u097F][^.;()\n]{1,40}")
SMS_NOTE_BAD = re.compile(r"^(?:your|you|the|a/c|ac\b|account|npr|rs\b|nrs|xx|#|\d|login|ref)", re.I)
SMS_CAT = [("util", r"\bnea\b|electric|बिजुली|khanepani|water"), ("net", r"ntc|ncell|worldlink|vianet|internet|recharge|topup|top-up|data\s*pack"),
           ("fuel", r"fuel|petrol|diesel|\bnoc\b"), ("food", r"restaurant|cafe|food|foodmandu|bhoj"), ("health", r"hospital|pharma|clinic|medic"),
           ("edu", r"school|college|tuition|fee"), ("insurance", r"insurance|बीमा"), ("tax", r"\btax\b|\btds\b|कर"), ("travel", r"bus|airlines|flight|ticket|pathao|indrive|taxi")]
INC_CAT = [("salary", r"salary|\bsal\b|तलब|payroll"), ("interest", r"interest|ब्याज"), ("commission", r"commission|कमिसन"), ("bonus", r"bonus|बोनस")]

def from_this_phone(handler):
    """True only for a browser on this very phone. A tunnel (Cloudflare, ngrok …) also connects from 127.0.0.1,
    but it adds forwarding headers or keeps the public host name, so its visitors are not taken for the owner."""
    if (handler.client_address[0] or "") not in ("127.0.0.1", "::1", "::ffff:127.0.0.1"): return False
    h = handler.headers
    if any(h.get(k) for k in ("X-Forwarded-For", "X-Forwarded-Host", "X-Real-IP", "Forwarded", "Cf-Connecting-Ip", "Cf-Ray", "Via")): return False
    here = lambda netloc: (urlparse("//" + netloc).hostname or "") in ("127.0.0.1", "localhost", "::1")
    origin = h.get("Origin")
    return here(h.get("Host") or "") and (not origin or here(urlparse(origin).netloc))

# ── what the phone measures (sensors, towers, battery) through Termux:API; only for a browser on this very phone ──
_PHONE_LOCK = threading.Lock()
def _termux(cmd, timeout):
    if not shutil.which(cmd[0]): return None
    try: return json.loads(subprocess.run(cmd, timeout=timeout, capture_output=True, text=True).stdout or "null")
    except (subprocess.TimeoutExpired, ValueError, OSError): return None

def phone_sensors(only=None):
    l = _termux(["termux-sensor", "-l"], 6); names = [str(n) for n in (l or {}).get("sensors", [])] if isinstance(l, dict) else []
    if only: names = [n for n in names if only.search(n)][:1]
    if not names: return []
    got = _termux(["termux-sensor", "-s", ",".join(names), "-n", "1"], 6)
    subprocess.run(["termux-sensor", "-c"], timeout=6, capture_output=True) if got is not None else None
    got = got if isinstance(got, dict) else {}
    return [dict({"name": n}, **({"v": [round(float(x), 5) for x in got[n]["values"][:16]]} if isinstance(got.get(n), dict) and got[n].get("values") else {})) for n in names]

PHONE_BARO = re.compile(r"baro|press", re.I)
def phone_pressure():
    with _PHONE_LOCK:
        for s in phone_sensors(PHONE_BARO):
            if s.get("v") and 200 < s["v"][0] < 1200: return s["v"][0]
    return None

def phone_info():
    pick = lambda d, ks: {k: d[k] for k in ks if isinstance(d, dict) and d.get(k) not in (None, "")}
    with _PHONE_LOCK:                                  # IMEI, number, SIM serial and Wi-Fi address are never read out
        cells = _termux(["termux-telephony-cellinfo"], 8); info = _termux(["termux-telephony-deviceinfo"], 6); wifi = _termux(["termux-wifi-connectioninfo"], 6); bat = _termux(["termux-battery-status"], 6)
        net = pick(info, ("network_operator_name", "network_country_iso", "network_type", "data_state", "data_activity", "sim_state", "network_roaming", "phone_type")); net.update({"wifi_" + k: v for k, v in pick(wifi, ("rssi", "link_speed_mbps", "frequency_mhz", "supplicant_state")).items()})
        return {"sensors": phone_sensors(), "cells": [c for c in cells if isinstance(c, dict)] if isinstance(cells, list) else [], "network": net, "battery": bat if isinstance(bat, dict) and not bat.get("error") else {}}

def sms_owner_ok(handler):
    if from_this_phone(handler): return True
    user = handler._user()[0]
    if not user: return False
    own = CFG.get("owner_email")
    if own: return str(user.get("email", "")).lower() == own
    first = q1("SELECT id FROM users WHERE email<>$1 ORDER BY id LIMIT 1", DEMO_EMAIL)
    return bool(first) and first["id"] == user["id"]

SMS_HELP = ("Termux:API ले उत्तर दिएन। (१) Termux जहाँबाट install गर्नुभयो (F-Droid वा GitHub), Termux:API एप पनि त्यहीँबाट install गर्नुहोस् — "
            "Play Store र F-Droid मिसिए चल्दैन। (२) Android Settings → Apps → Termux:API → Permissions → SMS → Allow। "
            "(३) Termux मा `termux-sms-list -l 1` चलाएर SMS आउँछ कि हेर्नुहोस्।")
_SMS_CACHE = {"t": 0, "limit": 0, "data": None}
_SMS_LOCK = threading.Lock()

def _sms_run(limit, timeout, offset=0):
    cmd = ["termux-sms-list", "-l", str(int(limit)), "-t", "inbox"] + (["-o", str(int(offset))] if offset else [])
    out = subprocess.run(cmd, timeout=timeout, capture_output=True, text=True)
    txt = (out.stdout or "").strip()
    if not txt: raise ApiError(403, "SMS आएन — Termux:API लाई SMS अनुमति छैन। Settings → Apps → Termux:API → ⋮ → Allow restricted settings, अनि Permissions → SMS → Allow।")
    try: data = json.loads(txt)
    except ValueError: raise ApiError(502, "SMS पढ्न सकिएन: " + (out.stderr or txt)[:160])
    if isinstance(data, dict) and data.get("error"): raise ApiError(403, "SMS अनुमति छैन: Settings → Apps → Termux:API → ⋮ → Allow restricted settings, अनि Permissions → SMS → Allow।")
    return [m for m in data if isinstance(m, dict)]

def _sms_day(m): return str(m.get("received") or m.get("date") or "")[:10]

def sms_read(days=90):
    """Inbox, newest first, back to `days` days ago (0 = सबै, बढीमा ५००० SMS)."""
    if not shutil.which("termux-sms-list"):
        raise ApiError(400, "termux-sms-list छैन। Termux मा `pkg install termux-api` चलाउनुहोस् र Termux:API एप पनि install गर्नुहोस्।")
    days = max(0, int(days or 0))
    cutoff = time.strftime("%Y-%m-%d", time.localtime(time.time() - days * 86400)) if days else ""
    with _SMS_LOCK:                                    # एकैपटक एउटा मात्र पढाइ; ९० सेकेन्डसम्म उही नतिजा
        c = _SMS_CACHE
        if c["data"] is not None and time.time() - c["t"] < 90 and (c["limit"] == 0 or (days and c["limit"] >= days)): return c["data"]
        try: _sms_run(1, 12)                           # छिटो जाँच: एप/अनुमति नभए १२ सेकेन्डमै भनिदिन्छ
        except subprocess.TimeoutExpired: raise ApiError(504, SMS_HELP)
        data, off, PAGE = [], 0, 300
        while off < 5000:
            try: page = _sms_run(PAGE, 60, off)
            except subprocess.TimeoutExpired: raise ApiError(504, "SMS धेरै भएकाले समय लाग्यो। छोटो अवधि छानेर फेरि थिच्नुहोस्।")
            data += [m for m in page if m.get("body")]; off += PAGE
            if len(page) < PAGE: break
            if cutoff and min((_sms_day(m) for m in page if _sms_day(m)), default="9999") < cutoff: break
        if cutoff: data = [m for m in data if _sms_day(m) >= cutoff]
        c.update(t=time.time(), limit=days, data=data)
        return data

def sms_mask(t): return re.sub(r"\d{6,}", lambda x: "••" + x.group(0)[-2:], str(t))[:220]

def _sms_num(t): return float(t.replace(",", ""))
def sms_parse(m):
    body = str(m.get("body", "")); low = body.lower()
    if SMS_OTP.search(body): return None
    dr, cr = SMS_DR.search(body), SMS_CR.search(body)
    if not dr and not cr: return None
    typ = "expense" if dr and (not cr or dr.start() < cr.start()) else "income"
    kw = (dr if typ == "expense" else cr).start()
    amt, bal = None, None
    for a in SMS_AMT.finditer(body):
        v = _sms_num(a.group(1) or a.group(2))
        if v <= 0: continue
        if SMS_BAL.search(body[max(0, a.start() - 28):a.start()]): bal = bal if bal is not None else v; continue
        if amt is None or abs(a.start() - kw) < abs(amt[1] - kw): amt = (v, a.start())
    if not amt: return None
    note = ""
    rm = SMS_REM.search(body)
    if rm: note = rm.group(1).strip()
    else:
        for kwm in SMS_NOTE_KW.finditer(body):
            tm = SMS_NOTE_TXT.match(body, kwm.end())
            if tm and not SMS_NOTE_BAD.search(tm.group(0)): note = tm.group(0).strip(); break
    note = re.sub(r"\s+(?:on|dated?)\s+\d.*$", "", note, flags=re.I)
    note = re.sub(r"\d{4,}", lambda x: "••" + x.group(0)[-2:], note)          # खाता/कार्ड नम्बर लुकाउने
    note = re.sub(r"\s+", " ", note)[:40].strip(" ,:-")
    cat = "other"
    for k, rx in (SMS_CAT if typ == "expense" else INC_CAT):
        if re.search(rx, low): cat = k; break
    sender = str(m.get("number") or m.get("address") or "?")[:40]
    when = str(m.get("received") or m.get("date") or "")
    sid = hashlib.sha256((sender + "|" + when + "|" + body).encode()).hexdigest()[:16]
    return {"id": sid, "sender": sender, "received": when, "type": typ, "amount": round(amt[0], 2), "balance": bal, "note": note, "cat": cat,
            "pay": "eSewa / Khalti" if re.search(r"esewa|khalti|ime\s*pay|namaste\s*pay|prabhu\s*pay", sender, re.I) else "बैंक"}

def sms_senders(days=90):
    cnt = {}
    for m in sms_read(days):
        s = str(m.get("number") or m.get("address") or "?")[:40]
        e = cnt.setdefault(s, {"sender": s, "count": 0, "money": 0})
        e["count"] += 1
        if not SMS_OTP.search(m["body"]) and SMS_AMT.search(m["body"]) and (SMS_DR.search(m["body"]) or SMS_CR.search(m["body"])): e["money"] += 1
    return {"senders": sorted(cnt.values(), key=lambda x: (-x["money"], -x["count"]))[:120]}

def sms_scan(body):
    want = {str(x)[:40] for x in (body.get("senders") or [])}
    if not want: raise ApiError(400, "कुन पठाउनेका SMS हेर्ने, पहिले छान्नुहोस्।")
    out, miss, total = [], [], 0
    for m in sms_read(int(body.get("days") if body.get("days") is not None else 90)):
        snd = str(m.get("number") or m.get("address") or "?")[:40]
        if snd not in want: continue
        total += 1
        t = sms_parse(m)
        if t: out.append(t)
        elif SMS_AMT.search(m["body"]) and not SMS_OTP.search(m["body"]) and len(miss) < 40:
            miss.append({"sender": snd, "received": str(m.get("received") or ""), "text": sms_mask(m["body"])})
    return {"items": out, "unread": miss, "total": total}

def track_available(): return bool(shutil.which("termux-location"))
def _termux(cmd, timeout=10):
    try: subprocess.run(cmd, timeout=timeout, capture_output=True)
    except Exception: pass
AI_SYSTEM = (
    "तपाईं एक नेपाली डायरी लेख्ने सहयोगी हुनुहुन्छ। प्रयोगकर्ताको आफ्नै डायरी पाना पहिलो पुरुष (म) मा, सरल र स्वाभाविक नेपाली "
    "(देवनागरी) मा लेख्नुहोस्। लम्बाइ मस्यौदाअनुसार ४० देखि २५० शब्द। छोटा अनुच्छेदमा बाँड्नुहोस्। "
    "नियम: दिइएका तथ्य (मिति, ठाउँ, मौसम, रकम, काम, यात्रा) र प्रयोगकर्ताको मस्यौदा मात्र प्रयोग गर्नुहोस्; नयाँ तथ्य, नाम, अङ्क वा घटना "
    "नबनाउनुहोस्। थाहा नभएको कुरा नलेख्नुहोस्। रकम लेख्दा 'रु', 'Rs' वा 'रुपैयाँ' नलेख्नुहोस्, अङ्क मात्र लेख्नुहोस्। "
    "प्रयोगकर्ताले मागेको ढाँचा (सादा, छोटो, बुँदा वा चिठी) मान्नुहोस्। शीर्षक र #ट्याग नराख्नुहोस्। उत्तरमा पाना मात्र दिनुहोस्, भूमिका वा व्याख्या होइन।")
def ai_write(title, draft, facts, topic):
    parts = []
    if topic: parts.append("विषय: " + topic)
    if title: parts.append("शीर्षक: " + title)
    if facts: parts.append("एपमा भएका आजका तथ्य:\n" + facts)
    parts.append("प्रयोगकर्ताको मस्यौदा:\n" + (draft or "(खाली)"))
    payload = {"model": CFG["ai_model"], "max_tokens": 1500, "system": AI_SYSTEM,
               "messages": [{"role": "user", "content": "\n\n".join(parts) + "\n\nयसबाट पूरा डायरी पाना लेख्नुहोस्।"}]}
    req = urllib.request.Request(CFG["ai_url"], data=json.dumps(payload).encode(), method="POST",
                                 headers={"content-type": "application/json", "x-api-key": CFG["ai_key"], "anthropic-version": "2023-06-01"})
    with urllib.request.urlopen(req, timeout=90) as r:
        d = json.loads(r.read().decode())
    return "".join(c.get("text", "") for c in d.get("content", []) if c.get("type") == "text").strip()

def _track_weather(lat, lon):
    try:
        url = ("https://api.open-meteo.com/v1/forecast?latitude=%.5f&longitude=%.5f&current=temperature_2m,apparent_temperature,"
               "relative_humidity_2m,weather_code,wind_speed_10m,wind_direction_10m,surface_pressure,precipitation,cloud_cover&timezone=Asia%%2FKathmandu") % (lat, lon)
        with urllib.request.urlopen(url, timeout=15) as r: return json.dumps(json.loads(r.read().decode()).get("current") or {})
    except Exception: return ""
def track_capture():
    data = None
    for provider in ("gps", "network"):
        try:
            out = subprocess.run(["termux-location", "-p", provider, "-r", "once"], timeout=90, capture_output=True, text=True)
            d = json.loads(out.stdout or "{}")
            if "latitude" in d: data = d; data["provider"] = provider; break
        except Exception as e: TRACK["error"] = str(e)[:120]
    if not data: TRACK["error"] = TRACK["error"] or "GPS भेटिएन (Termux:API र Location अनुमति हेर्नुहोस्)"; return None
    t = int(time.time() * 1000)
    w = _track_weather(data["latitude"], data["longitude"])
    q("INSERT INTO track_points(trip_id,t,lat,lon,alt,acc,speed,provider,weather) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)",
      TRACK["trip"], t, float(data["latitude"]), float(data["longitude"]), data.get("altitude"), data.get("accuracy"), data.get("speed"), data["provider"], w)
    TRACK["last"] = t; TRACK["count"] += 1; TRACK["error"] = ""
    return t
TRIP_ASK = ((0, "आज कहाँ-कहाँ जाने? बाटो कस्तो छ?"), (10, "अहिले कहाँ पुग्नुभयो? के खानुभयो?"), (15, "आज देखेको राम्रो कुरा के हो?"), (18, "आज कहाँ बस्ने? सम्झिने क्षण कुन हो?"))
def _trip_note(ring=False):
    # stays on the phone's lock screen; a tap opens the diary at the trip's own small box. Everything is passed as separate words, never through a shell
    hour = time.gmtime(time.time() + 20700).tm_hour; ask = [t for h, t in TRIP_ASK if h <= hour][-1]
    _termux(["termux-notification", "--id", "merotrip", "--ongoing", "--alert-once" if not ring else "--sound", "--priority", "high", "--title", (TRACK["name"] or "यात्रा"), "--content", ask,
             "--action", "termux-open-url http://127.0.0.1:%d/?trip=1" % int(CFG["port"])])
def _track_loop():
    while not _track_stop.is_set():
        hour = time.gmtime(time.time() + 20700).tm_hour
        if 7 <= hour <= 20 and time.time() - TRACK.get("asked", 0) >= 3 * 3600: TRACK["asked"] = time.time(); _trip_note(True)
        try: track_capture()
        except Exception as e: TRACK["error"] = str(e)[:120]
        _track_stop.wait(max(5, TRACK["interval"]) * 60)
def track_start(body):
    global _track_thread
    if not track_available(): raise ApiError(400, "यो फोनमा termux-location छैन। Termux:API एप र `pkg install termux-api` चाहिन्छ।")
    TRACK.update(on=True, trip=str(body.get("trip") or "")[:60], name=str(body.get("name") or "")[:80],
                 interval=max(5, min(360, int(body.get("interval") or 60))), error="", count=0, started=int(time.time() * 1000))
    _track_stop.clear()
    _termux(["termux-wake-lock"])
    TRACK["asked"] = time.time(); _trip_note()
    if not (_track_thread and _track_thread.is_alive()):
        _track_thread = threading.Thread(target=_track_loop, daemon=True); _track_thread.start()
    return track_status()
def track_stop():
    if TRACK["on"]:
        try: track_capture()
        except Exception as e: TRACK["error"] = str(e)[:120]
    TRACK["on"] = False; _track_stop.set()
    _termux(["termux-wake-unlock"]); _termux(["termux-notification-remove", "merotrip"])
    return track_status()
def track_status():
    return {k: TRACK[k] for k in ("on", "trip", "name", "interval", "last", "error", "count", "started")} | {"available": track_available()}
def track_points(since):
    rows = q("SELECT * FROM track_points WHERE t > $1 ORDER BY t LIMIT 2000", int(since or 0))
    f = lambda v: None if v is None or v == "" else float(v)
    return {"points": [{"id": int(r["id"]), "trip": r["trip_id"], "t": int(r["t"]), "lat": f(r["lat"]), "lon": f(r["lon"]), "alt": f(r["alt"]), "acc": f(r["acc"]),
                        "speed": f(r["speed"]), "provider": r["provider"], "weather": json.loads(r["weather"]) if r["weather"] else None} for r in rows]}


# ───────────────────────── demo friend ─────────────────────────
# A built-in "डेमो साथी" so a new user can try friend requests, chat and profiles without a second phone.
# It accepts every request and answers messages. Turn off with MERO_DEMO=0.
DEMO_EMAIL = "demo@merodiary.local"
DEMO_CODE = "KBJ-DEMOSA"
DEMO_ON = os.environ.get("MERO_DEMO", "1") != "0"
DEMO_REPLIES = [
    (r"नमस्ते|namaste|hello|hi\b|हेलो", "नमस्ते! म डेमो साथी हुँ। यहाँ च्याट, साथी र प्रोफाइल कसरी चल्छ भनेर परीक्षण गर्न सक्नुहुन्छ।"),
    (r"कस्तो|k cha|kasto|sanchai|सन्चै", "म सन्चै छु, धन्यवाद! तपाईंको आजको दिन कस्तो रह्यो? डायरीमा लेख्नुभयो?"),
    (r"डायरी|diary|पाना|post", "डायरीमा पाना लेख्दा 'साथीहरू' छान्नुभयो भने म तपाईंको फिडमा देख्छु।"),
    (r"धन्यवाद|thank", "तपाईंलाई पनि धन्यवाद!"),
]
def ensure_demo():
    if not DEMO_ON: return
    u = q1("SELECT * FROM users WHERE email=$1", DEMO_EMAIL)
    if not u:
        h, salt = hash_password(secrets.token_hex(16))
        u = q1("INSERT INTO users(email,name,friend_code,pass_hash,pass_salt,bio,birthday) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *",
               DEMO_EMAIL, "डेमो साथी", DEMO_CODE, h, salt, "म परीक्षणका लागि बनाइएको साथी हुँ। अनुरोध पठाउनुहोस्, म तुरुन्तै स्वीकार्छु र च्याटमा जवाफ दिन्छु।", "01-01")
    if not q1("SELECT 1 AS x FROM shared_posts WHERE user_id=$1", u["id"]):
        q("""INSERT INTO shared_posts(user_id,local_id,title,content,mood,visibility,entry_date,place) VALUES($1,'demo-1',$2,$3,'खुसी','friends',$4,'डडेल्धुरा')""",
          u["id"], "डेमो पाना: डडेल्धुराको बिहान", "आज बिहान कुहिरो लागेको थियो, घाम झुल्किँदा पूरै डाँडा सुनौलो भयो। यो डेमो साथीको नमुना पाना हो।", time.strftime("%Y-%m-%d"))
    return u
def is_demo(u): return bool(u) and u.get("email") == DEMO_EMAIL
def demo_reply(text, name):
    for pat, ans in DEMO_REPLIES:
        if re.search(pat, text, re.I): return ans
    return f"{name.split()[0] if name else 'साथी'}, तपाईंको सन्देश पाएँ: “{text[:60]}”। म डेमो साथी भएकाले छोटो जवाफ मात्र दिन्छु।"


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
    return {"id": u["id"], "name": u["name"], "code": u["friend_code"], "bio": u.get("bio", ""), "birthday": u.get("birthday", "") or "",
            "avatar": u.get("avatar", "") or ""}

def me_payload(u):
    d = public_user(u); d["email"] = u["email"]; d["phone"] = u.get("phone", "") or ""; d["cover"] = u.get("cover", "") or ""; d["listed"] = bool(u.get("listed")); d["perms"] = mero_admin.usable(u); return d

PHONE_RE = re.compile(r"^\+?[0-9]{7,15}$")
def norm_phone(p):
    p = re.sub(r"[\s\-()]", "", p or "")
    if p and not PHONE_RE.match(p): raise ApiError(400, "फोन नम्बर मिलेन (७–१५ अङ्क)।")
    return p

def clean_image(v, limit, label):
    v = v or ""
    if not v: return ""
    if not re.match(r"^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$", v): raise ApiError(400, label + " मिलेन।")
    if len(v) > limit: raise ApiError(413, label + " धेरै ठूलो भयो।")
    return v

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
                s.starttls(context=ssl.create_default_context()); s.login(CFG["smtp_user"], CFG["smtp_pass"]); s.send_message(msg)
            print(f"[reset] कोड इमेल पठाइयो: {to}", flush=True)
        except Exception as e:
            print(f"[reset] इमेल पठाउन सकिएन ({e}); कोड: {code}", flush=True)
    threading.Thread(target=worker, daemon=True).start()


class ApiError(Exception):
    def __init__(self, status, message):
        super().__init__(message); self.status = status; self.message = message


# ───────────────────────── API ─────────────────────────
JOINED, _JOIN_LOCK = {}, threading.Lock()
JOIN_MAX = int(os.environ.get("MERO_JOIN_HOUR") or 20)      # new accounts from one address in an hour; many homes share one, so not too few
def join_limit(ip):
    now = time.time()
    with _JOIN_LOCK:
        if len(JOINED) > 5000:
            for k in [k for k, v in JOINED.items() if v[-1] < now - 3600]: del JOINED[k]
        l = [t for t in JOINED.get(ip, []) if t > now - 3600]
        if len(l) >= JOIN_MAX: raise ApiError(429, "यो ठाउँबाट धेरै नयाँ खाता खुले। एक घण्टापछि प्रयास गर्नुहोस्।")
        JOINED[ip] = l + [now]

def came_from(handler):
    """The visitor's address. Behind a tunnel on this machine it is the last one the tunnel itself wrote down."""
    ip = handler.client_address[0] or ""
    if ip in ("127.0.0.1", "::1", "::ffff:127.0.0.1"): ip = (handler.headers.get("Cf-Connecting-Ip") or (handler.headers.get("X-Forwarded-For") or "").split(",")[-1]).strip()[:60] or ip
    return ip

def api_signup(body, user):
    mero_admin.may_join()
    email = (body.get("email") or "").strip().lower()
    name = (body.get("name") or "").strip()[:60]
    pw = body.get("password") or ""
    if not EMAIL_RE.match(email): raise ApiError(400, "इमेल ठेगाना मिलेन।")
    if len(name) < 2: raise ApiError(400, "नाम कम्तीमा २ अक्षरको हुनुपर्छ।")
    if len(pw) < 6: raise ApiError(400, "पासवर्ड कम्तीमा ६ अक्षरको हुनुपर्छ।")
    phone = norm_phone(body.get("phone"))
    bday = body.get("birthday") or ""
    if bday and not re.match(r"^\d{2}-\d{2}$", bday): bday = ""
    if q1("SELECT 1 AS x FROM users WHERE email=$1", email): raise ApiError(409, "यो इमेलमा खाता पहिल्यै छ। लगइन गर्नुहोस्।")
    h, salt = hash_password(pw)
    u = q1("INSERT INTO users(email,name,friend_code,pass_hash,pass_salt,phone,birthday,listed) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *", email, name, new_friend_code(), h, salt, phone, bday, body.get("listed") is True)
    return {"token": new_session(u["id"]), "user": me_payload(u)}

_fails = {}
def api_login(body, user):
    email = (body.get("email") or "").strip().lower()
    pw = body.get("password") or ""
    n, until = _fails.get(email, (0, 0))
    if until > time.time(): raise ApiError(429, f"धेरै पटक गलत भयो। {int(until - time.time()) + 1} सेकेन्डपछि प्रयास गर्नुहोस्।")
    if "@" in email:
        u = q1("SELECT * FROM users WHERE email=$1", email)
    else:
        digits = re.sub(r"[\s\-()]", "", email)
        u = q1("SELECT * FROM users WHERE phone<>'' AND (phone=$1 OR right(phone,10)=right($1,10)) ORDER BY id LIMIT 1", digits) if PHONE_RE.match(digits) else None
    if not u or not hmac.compare_digest(hash_password(pw, u["pass_salt"])[0], u["pass_hash"]):
        n += 1; _fails[email] = (n, time.time() + 30 if n >= 5 else 0)
        raise ApiError(401, "इमेल/फोन वा पासवर्ड मिलेन।")
    _fails.pop(email, None)
    if u.get("blocked_at"): raise ApiError(403, "यो खाता अहिले रोकिएको छ। सर्भर चलाउनेसँग सम्पर्क गर्नुहोस्।")
    return {"token": new_session(u["id"]), "user": me_payload(u)}

def api_logout(body, user, token=None):
    if token: q("DELETE FROM sessions WHERE token_hash=$1", sha(token))
    return {"ok": True}

def api_me(body, user):
    return {"user": me_payload(user)}

def api_profile(body, user):
    name = (body.get("name") or user["name"]).strip()[:60]
    bio = (body.get("bio") if "bio" in body else user.get("bio", "")) or ""
    bio = bio.strip()[:200]
    bday = body.get("birthday", user.get("birthday", "")) or ""
    if bday and not re.match(r"^\d{2}-\d{2}$", bday): raise ApiError(400, "जन्मदिन MM-DD ढाँचामा।")
    if len(name) < 2: raise ApiError(400, "नाम कम्तीमा २ अक्षरको हुनुपर्छ।")
    phone = norm_phone(body["phone"]) if "phone" in body else (user.get("phone") or "")
    avatar = clean_image(body["avatar"], 90_000, "प्रोफाइल तस्बिर") if "avatar" in body else (user.get("avatar") or "")
    cover = clean_image(body["cover"], 190_000, "कभर फोटो") if "cover" in body else (user.get("cover") or "")
    u = q1("UPDATE users SET name=$1, bio=$2, birthday=$3, phone=$4, avatar=$5, cover=$6 WHERE id=$7 RETURNING *", name, bio, bday, phone, avatar, cover, user["id"])
    return {"user": me_payload(u)}

def api_change_password(body, user):
    if not hmac.compare_digest(hash_password(body.get("old") or "", user["pass_salt"])[0], user["pass_hash"]):
        raise ApiError(401, "हालको पासवर्ड मिलेन।")
    new = body.get("new") or ""
    if len(new) < 6: raise ApiError(400, "नयाँ पासवर्ड कम्तीमा ६ अक्षरको हुनुपर्छ।")
    h, salt = hash_password(new)
    q("UPDATE users SET pass_hash=$1, pass_salt=$2 WHERE id=$3", h, salt, user["id"])
    return {"ok": True}

_bye = {}
def api_account_delete(body, user):
    """The person's own wish: the account and everything of it on this server goes, after the password once more."""
    t = [x for x in _bye.get(user["id"], []) if x > time.time() - 900]
    if len(t) >= 5: raise ApiError(429, "धेरै पटक गलत भयो। १५ मिनेटपछि प्रयास गर्नुहोस्।")
    if not hmac.compare_digest(hash_password(str(body.get("password") or ""), user["pass_salt"])[0], user["pass_hash"]):
        _bye[user["id"]] = t + [time.time()]; raise ApiError(403, "पासवर्ड मिलेन।")
    if user["email"] == DEMO_EMAIL: raise ApiError(400, "अनुरोध मिलेन।")
    _bye.pop(user["id"], None); mero_admin.remove(user["id"]); mero_admin.note("प्रयोगकर्ताले आफैँ खाता मेटाए"); return {"ok": True}

_LOCKS, _LOCKS_L = {}, threading.Lock()      # user id → (hash of the code, until, tries, sent): codes that open the lock of the diary on a phone
def need_mail():
    if not (CFG["smtp_user"] and CFG["smtp_pass"]) and os.environ.get("MERO_CODES_IN_LOG") != "1": raise ApiError(503, "सर्भरमा कोड पठाउने इमेल राखिएको छैन। सर्भर चलाउनेलाई भन्नुहोस्।")
def api_lock_code(body, user):
    """The diary's lock lives on the phone; the server only proves that whoever holds the phone also reads the email of the account."""
    need_mail(); now = time.time()
    with _LOCKS_L:
        for k in [k for k, x in _LOCKS.items() if x[1] < now]: del _LOCKS[k]
        if user["id"] in _LOCKS and now - _LOCKS[user["id"]][3] < 60: raise ApiError(429, "भर्खरै कोड पठाइयो। एक मिनेटपछि फेरि माग्नुहोस्।")
        code = f"{secrets.randbelow(10**6):06d}"; _LOCKS[user["id"]] = [sha(code), now + 900, 0, now]
    send_reset_mail(user["email"], user["name"], code); a, _, b = user["email"].partition("@")
    return {"ok": True, "to": a[:2] + "…@" + b}
def api_lock_check(body, user):
    with _LOCKS_L:
        x = _LOCKS.get(user["id"])
        if not x or x[1] < time.time(): raise ApiError(400, "कोडको म्याद सकियो। नयाँ कोड माग्नुहोस्।")
        x[2] += 1
        if x[2] > 5: x[0] = ""; raise ApiError(429, "धेरै पटक गलत कोड। केही बेरमा नयाँ कोड माग्नुहोस्।")
        if not hmac.compare_digest(sha(re.sub(r"\D", "", str(body.get("code") or ""))), x[0]): raise ApiError(400, "कोड मिलेन।")
        del _LOCKS[user["id"]]
    return {"ok": True}
def api_reset_request(body, user):
    need_mail()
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
    if u.get("blocked_at"): raise ApiError(403, "यो खाता अहिले रोकिएको छ। सर्भर चलाउनेसँग सम्पर्क गर्नुहोस्।")
    return {"token": new_session(u["id"]), "user": me_payload(u)}

def api_search(body, user, qs=None):
    term = ((qs or {}).get("q", [""])[0]).strip()
    if len(term) < 2: return {"results": []}
    code = norm_code(term)
    uid = user["id"] if user else 0
    rows = []
    if code:
        rows = q("SELECT * FROM users WHERE friend_code=$1 AND id<>$2", code, uid)
    # exact e-mail / phone lookups only for signed-in users, so strangers cannot probe who has an account
    if not rows and user and EMAIL_RE.match(term.lower()):
        rows = q("SELECT * FROM users WHERE email=$1 AND id<>$2", term.lower(), uid)
    digits = re.sub(r"[\s\-()]", "", term)
    if not rows and user and PHONE_RE.match(digits):
        rows = q("SELECT * FROM users WHERE phone<>'' AND (phone=$1 OR right(phone,10)=right($1,10)) AND id<>$2", digits, uid)
    if not rows and mero_admin.members_open():
        like = "%" + term.lower().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%"
        rows = q("SELECT * FROM users WHERE lower(name) LIKE $1 AND id<>$2 AND listed AND blocked_at IS NULL ORDER BY name LIMIT 20", like, uid)
    out = []
    for u in rows:
        if uid and mero_people.apart(uid, u["id"]): continue
        d = public_user(u)
        d["relation"], d["friendship_id"] = relation(uid, u["id"]) if user else ("none", None)
        out.append(d)
    return {"results": out}

def api_users(body, user, qs=None):
    """Everyone with an account, for the signed-in person's friend list. Never e-mail, phone or birthday."""
    try: offset = max(0, int((qs or {}).get("offset", ["0"])[0]))
    except ValueError: offset = 0
    size = 50
    if not mero_admin.members_open(): return {"users": [], "more": False, "closed": True}
    # who might be known comes first: friends of friends, people met under the same pages, those who write for everyone, the newly come; friends themselves stand last
    rows = q("""WITH mine AS (SELECT CASE WHEN requester=$1 THEN addressee ELSE requester END AS id FROM friendships WHERE (requester=$1 OR addressee=$1) AND status='accepted'),
        mut AS (SELECT CASE WHEN f.requester=m.id THEN f.addressee ELSE f.requester END AS id, count(*)::int AS n FROM friendships f JOIN mine m ON m.id IN (f.requester, f.addressee) WHERE f.status='accepted' GROUP BY 1),
        been AS (SELECT post_id FROM comments WHERE user_id=$1 UNION SELECT post_id FROM reactions WHERE user_id=$1 UNION SELECT id FROM shared_posts WHERE user_id=$1),
        met AS (SELECT id, count(*)::int AS n FROM (SELECT c.user_id AS id, c.post_id FROM comments c JOIN been USING (post_id) UNION SELECT r.user_id, r.post_id FROM reactions r JOIN been USING (post_id)) x GROUP BY 1),
        open AS (SELECT user_id AS id, count(*)::int AS n FROM shared_posts WHERE visibility='public' AND first_at>now()-interval '60 days' GROUP BY 1)
        SELECT u.id, u.name, u.friend_code, u.bio, u.avatar, f.id AS fid, f.status, f.requester, coalesce(mut.n,0) AS mutual, (met.n IS NOT NULL)::int AS met, (open.n IS NOT NULL)::int AS writes, (u.created_at>now()-interval '14 days')::int AS new
        FROM users u LEFT JOIN friendships f ON (f.requester=$1 AND f.addressee=u.id) OR (f.addressee=$1 AND f.requester=u.id) LEFT JOIN mut ON mut.id=u.id LEFT JOIN met ON met.id=u.id LEFT JOIN open ON open.id=u.id
        WHERE u.id<>$1 AND u.blocked_at IS NULL AND (u.listed OR u.email=$2 OR f.id IS NOT NULL) AND """ + mero_people.free("$1", "u.id") + """
        ORDER BY (f.status='accepted') IS TRUE, (u.email=$2), (f.id IS NOT NULL AND f.addressee=$1) DESC, coalesce(mut.n,0)*6 + least(coalesce(met.n,0),3)*4 + (open.n IS NOT NULL)::int*3 + (u.last_seen>now()-interval '7 days' IS TRUE)::int*2 + (u.avatar<>'' IS TRUE)::int + (u.created_at>now()-interval '14 days')::int DESC, u.created_at DESC, u.id DESC LIMIT $3 OFFSET $4""", user["id"], DEMO_EMAIL, size + 1, offset)
    out = []
    for r in rows[:size]:
        rel = "none" if not r["fid"] else "friends" if r["status"] == "accepted" else "outgoing" if r["requester"] == user["id"] else "incoming"
        out.append({"id": r["id"], "name": r["name"], "code": r["friend_code"], "bio": r["bio"] or "", "avatar": r["avatar"] or "", "relation": rel, "friendship_id": r["fid"],
                    "mutual": r["mutual"], "why": "mutual" if r["mutual"] else "met" if r["met"] else "writes" if r["writes"] else "new" if r["new"] else ""})
    return {"users": out, "more": len(rows) > size, "all": q1("SELECT count(*)::int AS n FROM users WHERE id<>$1 AND listed AND blocked_at IS NULL AND email<>$2", user["id"], DEMO_EMAIL)["n"] if not offset else None}

def api_friend_request(body, user):
    target = None
    if body.get("code"):
        code = norm_code(body["code"])
        target = code and q1("SELECT * FROM users WHERE friend_code=$1", code)
    elif body.get("user_id"):
        target = q1("SELECT * FROM users WHERE id=$1", int(body["user_id"]))
    if not target: raise ApiError(404, "यो कोड भएको प्रयोगकर्ता भेटिएन।")
    if target["id"] == user["id"]: raise ApiError(400, "यो तपाईंकै कोड हो।")
    if mero_people.apart(user["id"], target["id"]): raise ApiError(404, "यो कोड भएको प्रयोगकर्ता भेटिएन।")
    rel, fid = relation(user["id"], target["id"])
    if rel == "friends": return {"status": "friends", "message": f"{target['name']} पहिल्यै साथी हुनुहुन्छ।"}
    if rel == "outgoing": return {"status": "outgoing", "message": "अनुरोध पहिल्यै पठाइसकिएको छ।"}
    if rel == "incoming":
        q("UPDATE friendships SET status='accepted', accepted_at=now() WHERE id=$1", fid)
        return {"status": "friends", "message": f"{target['name']} अब तपाईंको साथी।"}
    if is_demo(target):
        q("INSERT INTO friendships(requester,addressee,status) VALUES($1,$2,'accepted')", user["id"], target["id"])
        q("INSERT INTO messages(sender,receiver,body) VALUES($1,$2,$3)", target["id"], user["id"], "नमस्ते! साथी बनाउनुभएकोमा धन्यवाद। मलाई सन्देश पठाएर च्याट परीक्षण गर्नुहोस्।")
        return {"status": "friends", "message": "डेमो साथी अब तपाईंको साथी।"}
    q("INSERT INTO friendships(requester,addressee) VALUES($1,$2)", user["id"], target["id"])
    return {"status": "outgoing", "message": f"{target['name']} लाई साथी अनुरोध पठाइयो।"}

def api_friend_respond(body, user):
    fid = int(body.get("id") or 0)
    r = q1("SELECT * FROM friendships WHERE id=$1 AND addressee=$2 AND status='pending'", fid, user["id"])
    if not r: raise ApiError(404, "अनुरोध भेटिएन।")
    if body.get("accept"):
        q("UPDATE friendships SET status='accepted', accepted_at=now() WHERE id=$1", fid)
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

def are_friends(a, b):
    return bool(q1("""SELECT 1 AS x FROM friendships WHERE status='accepted' AND
                    ((requester=$1 AND addressee=$2) OR (requester=$2 AND addressee=$1))""", a, b))

def can_view(viewer_id, post):
    if post["user_id"] == viewer_id: return True
    if mero_people.apart(viewer_id, post["user_id"]): return False
    if post["visibility"] == "public": return True
    if not are_friends(viewer_id, post["user_id"]):
        return False
    if post["visibility"] == "friends":
        return True
    return bool(q1("SELECT 1 AS x FROM post_audience WHERE post_id=$1 AND user_id=$2", post["id"], viewer_id))

def drop_media_files(rows):
    for m in rows:
        for p in (m["path"], m["path"] + SMALL):
            try: os.remove(os.path.join(UPLOADS, p))
            except OSError: pass

SMALL, _shrink = ".w900.jpg", threading.Semaphore(2)
def smaller(path, mime):
    """The photo as wide as a phone, made once, for lists; opened by itself it comes as it was sent. Without Pillow (python3-pil) the photo itself goes."""
    try:
        if os.path.exists(path + SMALL): return path + SMALL, "image/jpeg"
        if os.path.getsize(path) < 160_000: return path, mime
        from PIL import Image, ImageOps
        with _shrink, Image.open(path) as im:
            im.draft("RGB", (1800, 1800)); im = ImageOps.exif_transpose(im); im.thumbnail((900, 1600)); im = im.convert("RGBA"); flat = Image.new("RGB", im.size, "#fff"); flat.paste(im, mask=im.getchannel("A")); tmp = f"{path}.{threading.get_ident()}.tmp"; flat.save(tmp, "JPEG", quality=78, optimize=True); os.replace(tmp, path + SMALL)
        return path + SMALL, "image/jpeg"
    except Exception: return path, mime

def whole(path, mime):
    """False for a picture that ends in the middle (kept so by an older server when the line broke)."""
    if mime not in ("image/jpeg", "image/png", "image/webp"): return True
    try:
        with open(os.path.join(UPLOADS, path), "rb") as f:
            head = f.read(16); f.seek(0, 2); n = f.tell(); f.seek(max(0, n - 4096)); end = f.read()
    except OSError: return False
    if head[:3] == b"\xff\xd8\xff": return b"\xff\xd9" in end
    if head[:8] == b"\x89PNG\r\n\x1a\n": return b"IEND" in end
    if head[:4] == b"RIFF" and head[8:12] == b"WEBP": return n >= int.from_bytes(head[4:8], "little") + 8
    return True

def letter(v):
    """The paper a page is written on: short plain values only (the phone that draws it checks each one again). No picture, no signature."""
    if not isinstance(v, dict): return ""
    t = {k: x for k, x in (v.get("t") or {}).items() if re.fullmatch(r"[a-z0-9]{1,5}", str(k)) and (isinstance(x, (bool, int, float)) or isinstance(x, str) and len(x) <= 60)} if isinstance(v.get("t"), dict) else {}
    s = json.dumps({"k": str(v.get("k") or "")[:12], "t": t, "n": str(v.get("n") or "")[:40], "p": int(bool(v.get("p")))}, ensure_ascii=False, allow_nan=False)
    return s if len(s) < 4000 else ""
def api_post_looks(body, user):
    """The papers of pages that were shared before papers went along."""
    for i, v in list((body.get("looks") or {}).items())[:300]: q("UPDATE shared_posts SET look=$3 WHERE user_id=$1 AND local_id=$2", user["id"], str(i)[:80], letter(v))
    return {"ok": True}
def api_post_sync(body, user):
    local_id = str(body.get("local_id") or "")[:80]
    vis = body.get("visibility")
    if not local_id: raise ApiError(400, "local_id चाहिन्छ।")
    if vis not in ("friends", "public"):
        old = q1("SELECT id FROM shared_posts WHERE user_id=$1 AND local_id=$2", user["id"], local_id)
        if old:
            drop_media_files(q("SELECT path FROM post_media WHERE post_id=$1", old["id"]))
            q("DELETE FROM shared_posts WHERE id=$1", old["id"])
        return {"shared": False}
    post = q1("""INSERT INTO shared_posts(user_id,local_id,title,content,mood,visibility,entry_date,place,entry_time,updated_at)
         VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,now())
         ON CONFLICT (user_id,local_id) DO UPDATE SET title=EXCLUDED.title, content=EXCLUDED.content, mood=EXCLUDED.mood,
           visibility=EXCLUDED.visibility, entry_date=EXCLUDED.entry_date, place=EXCLUDED.place, entry_time=EXCLUDED.entry_time, updated_at=now()
         RETURNING id""",
      user["id"], local_id, str(body.get("title") or "")[:200], str(body.get("content") or "")[:20000],
      str(body.get("mood") or "")[:20], vis, str(body.get("date") or "")[:10], str(body.get("place") or "")[:120],
      str(body.get("time") or "") if re.fullmatch(r"[0-2]\d:[0-5]\d", str(body.get("time") or "")) else "")
    pid = post["id"]
    if "look" in body: q("UPDATE shared_posts SET look=$2 WHERE id=$1", pid, letter(body["look"]))
    q("DELETE FROM post_audience WHERE post_id=$1", pid)
    if vis == "selected":
        for uid in {int(x) for x in (body.get("audience") or []) if str(x).isdigit()}:
            if are_friends(user["id"], uid):
                q("INSERT INTO post_audience(post_id,user_id) VALUES($1,$2) ON CONFLICT DO NOTHING", pid, uid)
    keys = [str(k)[:80] for k in (body.get("media_keys") or [])][:12]
    gone = [m for m in q("SELECT id, local_key, path FROM post_media WHERE post_id=$1", pid) if m["local_key"] not in keys]
    drop_media_files(gone)
    for m in gone: q("DELETE FROM post_media WHERE id=$1", m["id"])
    have = [m["local_key"] for m in q("SELECT local_key, path, mime FROM post_media WHERE post_id=$1", pid) if whole(m["path"], m["mime"])]
    return {"shared": True, "post_id": pid, "have": have}

MEDIA_LIMIT = 40 * 1024 * 1024
EXT = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "image/heic": "heic",
       "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov", "video/3gpp": "3gp",
       "audio/mpeg": "mp3", "audio/mp4": "m4a", "audio/aac": "aac", "audio/ogg": "ogg", "audio/webm": "weba", "audio/wav": "wav"}

def api_media_upload(raw, user, qs, headers):
    local_id = (qs.get("local_id") or [""])[0][:80]
    key = (qs.get("key") or [""])[0][:80]
    pos = int((qs.get("pos") or ["0"])[0] or 0)
    mime = (headers.get("Content-Type") or "").split(";")[0].strip().lower()
    if mime not in EXT: raise ApiError(415, "यो फाइलको प्रकार सेयर गर्न मिल्दैन।")
    post = q1("SELECT id FROM shared_posts WHERE user_id=$1 AND local_id=$2", user["id"], local_id)
    if not post or not key: raise ApiError(404, "पोस्ट भेटिएन।")
    folder = os.path.join(UPLOADS, str(user["id"]))
    os.makedirs(folder, exist_ok=True)
    name = f"{user['id']}/{secrets.token_hex(12)}.{EXT[mime]}"
    with open(os.path.join(UPLOADS, name), "wb") as f:
        f.write(raw)
    kind = mime.split("/")[0]
    old = q1("SELECT path FROM post_media WHERE post_id=$1 AND local_key=$2", post["id"], key)
    if old: drop_media_files([old])
    q("""INSERT INTO post_media(post_id,local_key,kind,mime,path,size,position) VALUES($1,$2,$3,$4,$5,$6,$7)
         ON CONFLICT (post_id,local_key) DO UPDATE SET kind=EXCLUDED.kind, mime=EXCLUDED.mime, path=EXCLUDED.path, size=EXCLUDED.size, position=EXCLUDED.position""",
      post["id"], key, kind, mime, name, len(raw), pos)
    return {"ok": True}

def media_for_viewer(media_id, user):
    m = q1("SELECT m.*, p.user_id, p.visibility FROM post_media m JOIN shared_posts p ON p.id=m.post_id WHERE m.id=$1", media_id)
    if not m or not can_view(user["id"], {"id": m["post_id"], "user_id": m["user_id"], "visibility": m["visibility"]}):
        return None
    return m

def visible_post(post_id, user):
    p = q1("SELECT * FROM shared_posts WHERE id=$1", int(post_id or 0))
    if not p or not can_view(user["id"], p): raise ApiError(404, "पोस्ट भेटिएन।")
    return p

def api_like(body, user):
    p = visible_post(body.get("post_id"), user)
    if q1("SELECT 1 AS x FROM reactions WHERE post_id=$1 AND user_id=$2", p["id"], user["id"]):
        q("DELETE FROM reactions WHERE post_id=$1 AND user_id=$2", p["id"], user["id"]); liked = False
    else:
        q("INSERT INTO reactions(post_id,user_id) VALUES($1,$2)", p["id"], user["id"]); liked = True
    n = q1("SELECT count(*)::int AS n FROM reactions WHERE post_id=$1", p["id"])["n"]
    return {"liked": liked, "likes": n}

def api_comments(body, user, qs=None): return mero_talk.comments(visible_post((qs or {}).get("post_id", ["0"])[0], user), user)

def api_comment_delete(body, user):
    c = q1("SELECT c.id, c.post_id, c.user_id, p.user_id AS owner FROM comments c JOIN shared_posts p ON p.id=c.post_id WHERE c.id=$1", int(body.get("id") or 0))
    if not c or user["id"] not in (c["user_id"], c["owner"]): raise ApiError(404, "कमेन्ट भेटिएन।")
    q("DELETE FROM comments WHERE id=$1", c["id"])
    return {"ok": True}

def api_messages(body, user, qs=None):
    other = int((qs or {}).get("with", ["0"])[0] or 0)
    if not are_friends(user["id"], other): raise ApiError(403, "साथीसँग मात्र सन्देश।")
    rows = q("""SELECT id, sender, body, kind, secs, created_at, extract(epoch FROM created_at)::bigint::int AS t, (read_at IS NOT NULL)::int AS seen FROM messages WHERE (sender=$1 AND receiver=$2) OR (sender=$2 AND receiver=$1)
                ORDER BY created_at DESC LIMIT 150""", user["id"], other)
    q("UPDATE messages SET read_at=now() WHERE receiver=$1 AND sender=$2 AND read_at IS NULL", user["id"], other)
    f = mero_near.dress(rows, user["id"])
    return {"messages": [{"id": r["id"], **({"kind": r["kind"], "secs": r["secs"]} if r["kind"] else {}), **({"feel": f[r["id"]]} if r["id"] in f else {}), "mine": r["sender"] == user["id"], "body": r["body"], "created": r["created_at"], "t": r["t"], "seen": bool(r["seen"])} for r in reversed(rows)]}

def api_message_send(body, user):
    to = int(body.get("to") or 0); text = str(body.get("body") or "").strip()[:2000]
    if not text: raise ApiError(400, "सन्देश खाली छ।")
    if not are_friends(user["id"], to): raise ApiError(403, "साथीसँग मात्र सन्देश।")
    q("INSERT INTO messages(sender,receiver,body) VALUES($1,$2,$3)", user["id"], to, text)
    other = q1("SELECT * FROM users WHERE id=$1", to)
    if is_demo(other): q("INSERT INTO messages(sender,receiver,body) VALUES($1,$2,$3)", to, user["id"], demo_reply(text, user.get("name", "")))
    return api_messages({}, user, {"with": [str(to)]})

def api_chats(body, user):
    """One line for each friend: the last message, newest first; friends without one follow by name."""
    rows = q("""SELECT u.id, u.name, u.avatar, m.body, m.kind, m.sender, extract(epoch FROM m.created_at)::bigint::int AS t, (SELECT count(*)::int FROM messages n WHERE n.sender=u.id AND n.receiver=$1 AND n.read_at IS NULL) AS unread
        FROM friendships f JOIN users u ON u.id=CASE WHEN f.requester=$1 THEN f.addressee ELSE f.requester END
        LEFT JOIN LATERAL (SELECT * FROM messages x WHERE (x.sender=$1 AND x.receiver=u.id) OR (x.sender=u.id AND x.receiver=$1) ORDER BY x.created_at DESC, x.id DESC LIMIT 1) m ON true
        WHERE (f.requester=$1 OR f.addressee=$1) AND f.status='accepted' AND """ + mero_people.free("$1", "u.id") + """ ORDER BY m.created_at DESC NULLS LAST, lower(u.name) LIMIT 300""", user["id"])
    return {"chats": [{"id": r["id"], "name": r["name"], "avatar": r["avatar"] or "", "last": (r["body"] or "")[:120], "kind": r["kind"] or "", "mine": r["sender"] == user["id"], "t": r["t"], "unread": r["unread"]} for r in rows]}

def api_unread(body, user):
    rows = q("SELECT sender, count(*)::int AS n FROM messages WHERE receiver=$1 AND read_at IS NULL GROUP BY sender", user["id"])
    return {"unread": {str(r["sender"]): r["n"] for r in rows}, "total": sum(r["n"] for r in rows)}

def api_stats(body, user):
    if user["id"] != q1("SELECT min(id) AS m FROM users WHERE email<>$1", DEMO_EMAIL)["m"]: raise ApiError(403, "पहिलो (मालिक) खाताले मात्र हेर्न मिल्छ।")
    c = lambda t: q1(f"SELECT count(*)::int AS n FROM {t}")["n"]
    size = 0
    for root_dir, _, files in os.walk(UPLOADS):
        for f in files:
            try: size += os.path.getsize(os.path.join(root_dir, f))
            except OSError: pass
    db = q1("SELECT pg_database_size(current_database())::bigint AS b")["b"]
    return {"users": c("users"), "friendships": c("friendships"), "posts": c("shared_posts"), "media": c("post_media"),
            "comments": c("comments"), "messages": c("messages"), "backups": c("backups"), "uploads_bytes": size, "db_bytes": int(db)}

BACKUP_LIMIT = 60 * 1024 * 1024

def api_backup_put(raw, user, qs, headers):
    text = raw.decode("ascii", "replace")
    if not text.startswith("MDB1."): raise ApiError(400, "backup मिलेन।")
    entries = int((qs.get("entries") or ["0"])[0] or 0)
    q("""INSERT INTO backups(user_id,data,size,entries,updated_at) VALUES($1,$2,$3,$4,now())
         ON CONFLICT (user_id) DO UPDATE SET data=EXCLUDED.data, size=EXCLUDED.size, entries=EXCLUDED.entries, updated_at=now()""",
      user["id"], text, len(raw), entries)
    q("INSERT INTO backup_versions(user_id,data,size,entries) VALUES($1,$2,$3,$4)", user["id"], text, len(raw), entries)
    q("""DELETE FROM backup_versions WHERE user_id=$1 AND id NOT IN
         (SELECT id FROM backup_versions WHERE user_id=$1 ORDER BY created_at DESC LIMIT 7)""", user["id"])
    return {"ok": True, "size": len(raw)}

SYNC_KINDS = {"entries", "events", "memories", "templates", "reminders", "expenses", "loans", "assets", "locationHistory", "habits", "tasks", "trips"}
SYNC_LIMIT = 40 * 1024 * 1024
def api_sync(raw, user, qs, headers):
    """केन्द्रीय डाटाबेससँग दुईतर्फी sync: फोन/PC का पाना यहीँ (PostgreSQL diary_items) बस्छन्।
    पठाइएका item मध्ये नयाँ (updated ठूलो) मात्र राखिन्छ; त्यसपछि यो डिभाइसले नदेखेका (rev > since) फर्काइन्छ।"""
    try: body = json.loads(raw or b"{}")
    except ValueError: raise ApiError(400, "sync डाटा मिलेन।")
    since = int(body.get("since") or 0); device = str(body.get("device") or "")[:40]
    taken = 0; kept = []      # what was not taken, because the same or a newer one is here already: told, or the phone would send it every minute for ever
    for it in (body.get("items") or [])[:5000]:
        kind, iid = str(it.get("kind") or ""), str(it.get("id") or "")[:120]
        if kind not in SYNC_KINDS or not iid: continue
        data = "" if it.get("deleted") else json.dumps(it.get("data"), ensure_ascii=False)
        upd = int(it.get("updated") or 0)
        r = q1("""INSERT INTO diary_items(user_id,kind,item_id,data,updated,deleted,device) VALUES($1,$2,$3,$4,$5,$6,$7)
                  ON CONFLICT (user_id,kind,item_id) DO UPDATE SET data=EXCLUDED.data, updated=EXCLUDED.updated,
                  deleted=EXCLUDED.deleted, device=EXCLUDED.device, rev=nextval('diary_rev')
                  WHERE diary_items.updated < EXCLUDED.updated RETURNING rev""",
               user["id"], kind, iid, data, upd, bool(it.get("deleted")), device)
        if r: taken += 1
        else:
            o = q1("SELECT data,updated,deleted FROM diary_items WHERE user_id=$1 AND kind=$2 AND item_id=$3", user["id"], kind, iid)
            if o: kept.append({"kind": kind, "id": iid, "updated": int(o["updated"]), "deleted": o["deleted"] in (True, "t", "true"), "data": json.loads(o["data"]) if o["data"] else None})
    rows = q("SELECT kind,item_id,data,updated,deleted,rev,device FROM diary_items WHERE user_id=$1 AND rev>$2 ORDER BY rev LIMIT 3000", user["id"], since)
    out = [{"kind": r["kind"], "id": r["item_id"], "updated": int(r["updated"]), "deleted": r["deleted"] in (True, "t", "true"),
            "data": None if r["deleted"] in (True, "t", "true") or not r["data"] else json.loads(r["data"]), "device": r["device"]} for r in rows]
    top = q1("SELECT coalesce(max(rev),0) AS m FROM diary_items WHERE user_id=$1", user["id"])
    cursor = int(rows[-1]["rev"]) if len(rows) == 3000 else int(top["m"])
    return {"items": out, "cursor": cursor, "taken": taken, "kept": kept, "more": len(rows) == 3000}

def api_sync_info(body, user):
    rows = q("SELECT kind, count(*) FILTER (WHERE NOT deleted) AS n, max(updated) AS last FROM diary_items WHERE user_id=$1 GROUP BY kind", user["id"])
    return {"kinds": {r["kind"]: int(r["n"]) for r in rows}, "last": max([int(r["last"] or 0) for r in rows] or [0]),
            }

def api_backup_versions(body, user):
    rows = q("SELECT id, size, entries, created_at FROM backup_versions WHERE user_id=$1 ORDER BY created_at DESC", user["id"])
    return {"versions": [{"id": r["id"], "size": r["size"], "entries": r["entries"], "created": r["created_at"]} for r in rows]}

LOG_PATH = os.path.join(HERE, "logs", "client-errors.log")
def api_log(body, user):
    if str(body.get("msg", "")).startswith("ui-check"):
        print("रङ जाँच:", str(body.get("msg", ""))[9:400], flush=True)
    os.makedirs(os.path.dirname(LOG_PATH), exist_ok=True)
    try:
        if os.path.exists(LOG_PATH) and os.path.getsize(LOG_PATH) > 2_000_000:
            os.replace(LOG_PATH, LOG_PATH + ".old")
        with open(LOG_PATH, "a", encoding="utf-8") as f:
            f.write(json.dumps({"t": time.strftime("%Y-%m-%d %H:%M:%S"), "user": user["id"] if user else None,
                                "msg": str(body.get("msg", ""))[:500], "src": str(body.get("src", ""))[:200],
                                "stack": str(body.get("stack", ""))[:2000], "ua": str(body.get("ua", ""))[:200]}, ensure_ascii=False) + "\n")
    except OSError:
        pass
    return {"ok": True}

def api_backup_info(body, user):
    r = q1("SELECT size, entries, updated_at FROM backups WHERE user_id=$1", user["id"])
    return {"backup": r}

def api_backup_get(body, user, qs=None):
    vid = int(((qs or {}).get("id") or ["0"])[0] or 0)
    if vid:
        r = q1("SELECT data, created_at AS updated_at FROM backup_versions WHERE id=$1 AND user_id=$2", vid, user["id"])
        if not r: raise ApiError(404, "यो संस्करण भेटिएन।")
        return {"data": r["data"], "updated": r["updated_at"]}
    r = q1("SELECT data, updated_at FROM backups WHERE user_id=$1", user["id"])
    if not r: raise ApiError(404, "सर्भरमा backup छैन।")
    return {"data": r["data"], "updated": r["updated_at"]}

def api_post_delete(body, user):
    try: n = int(body.get("id") or 0)      # a page written on another phone is known here only by the server's number
    except (TypeError, ValueError): n = 0
    old = q1("SELECT id FROM shared_posts WHERE user_id=$1 AND (id=$3::int OR ($3::int=0 AND local_id=$2))", user["id"], str(body.get("local_id") or ""), n if 0 < n < 2**31 else 0)
    if old:
        drop_media_files(q("SELECT path FROM post_media WHERE post_id=$1", old["id"]))
        q("DELETE FROM shared_posts WHERE id=$1", old["id"])
    return {"ok": True}

FEED_PAGE = 10
SHAPES = {}
def shape_of(path):
    """Width by height of a stored photo, read from its first bytes: the phone keeps the room for it before it comes, and the page does not jump."""
    if path in SHAPES: return SHAPES[path]
    r = 0
    try:
        with open(os.path.join(UPLOADS, path), "rb") as f: b = f.read(65536)
        if b[:8] == b"\x89PNG\r\n\x1a\n": w, h = struct.unpack(">II", b[16:24]); r = w / h
        elif b[:2] == b"\xff\xd8":
            i = 2
            while i + 9 < len(b) and b[i] == 255:
                if 0xC0 <= b[i + 1] <= 0xCF and b[i + 1] not in (0xC4, 0xC8, 0xCC): h, w = struct.unpack(">HH", b[i + 5:i + 9]); r = w / h; break
                i += 2 + struct.unpack(">H", b[i + 2:i + 4])[0]
    except (OSError, struct.error, ZeroDivisionError): pass
    if len(SHAPES) > 20000: SHAPES.clear()
    SHAPES[path] = round(r, 3); return SHAPES[path]

def api_feed(body, user, qs=None):
    """Own shared pages and friends' pages, a few at a time: ?before=<cursor of the last answer>. Newest day first, or with ?rank=1 in the order of mero_rank."""
    before = ((qs or {}).get("before") or [""])[0]; m = re.fullmatch(r"(\d{4}-\d\d-\d\d)?\|(\d{1,9})", before); k = re.fullmatch(r"r\|([0-9a-f]{8})\|(\d{1,4})", before)
    day, last = (m.group(1) or "", int(m.group(2))) if m else ("9999-99-99", 0)
    try: who = int(((qs or {}).get("who") or ["0"])[0])      # only one friend's pages
    except ValueError: who = 0
    one = int(((qs or {}).get("post") or ["0"])[0])
    ranked, after = mero_rank.page(user["id"], (k.group(1), int(k.group(2))) if k else None, FEED_PAGE) if k or not who and not one and not before and (qs or {}).get("rank") == ["1"] else (None, None)
    rows = q("""SELECT p.*, u.name, u.friend_code, left(md5(coalesce(u.avatar,'')),8) AS av
                FROM shared_posts p JOIN users u ON u.id=p.user_id
                WHERE (p.entry_date < $2 OR (p.entry_date = $2 AND p.id < $3)) AND (p.user_id = $1 OR p.visibility='public' OR (p.visibility='friends' AND EXISTS (
                  SELECT 1 FROM friendships f WHERE f.status='accepted' AND
                  ((f.requester=$1 AND f.addressee=p.user_id) OR (f.addressee=$1 AND f.requester=p.user_id)))))
                AND ($5::int=0 OR p.user_id=$5::int) AND ($6::int=0 OR p.id=$6::int) AND ($7='' OR p.id=ANY($7::int[])) AND """ + mero_people.free("$1", "p.user_id") + """
                ORDER BY p.entry_date DESC, p.id DESC LIMIT $4""", user["id"], day, last, FEED_PAGE + 1, who, one, "{" + ",".join(map(str, ranked or [0])) + "}" if ranked is not None else "")
    if ranked is not None: rows.sort(key=lambda r: ranked.index(r["id"]))
    more, rows = len(rows) > FEED_PAGE, rows[:FEED_PAGE]
    out, people = [], {}; ids = [r["id"] for r in rows]; num, tail = mero_talk.tally(ids, user["id"]), mero_talk.lasts(ids, user["id"]); pics = {}
    for x in q("SELECT post_id, id, kind, mime, path FROM post_media WHERE post_id=ANY($1::int[]) ORDER BY position, id", "{" + ",".join(map(str, ids)) + "}") if ids else []: pics.setdefault(x["post_id"], []).append({"id": x["id"], "kind": x["kind"], "mime": x["mime"], **({"r": shape_of(x["path"])} if x["kind"] == "image" else {})})
    # a face goes along only when the phone does not have it yet (?kf= the marks of those it has)
    have = set(((qs or {}).get("kf") or [""])[0].split(",")); need = {r["user_id"] for r in rows if r["av"] not in have}
    faces = {x["id"]: x["avatar"] for x in q("SELECT id, avatar FROM users WHERE id=ANY($1::int[])", "{" + ",".join(map(str, need)) + "}")} if need else {}
    for r in rows:
        t = num[r["id"]]; media = pics.get(r["id"], [])
        people[r["friend_code"]] = {"name": r["name"], "v": r["av"], **({"avatar": faces.get(r["user_id"])} if r["user_id"] in need else {})}   # once per person, not once per page
        out.append({"id": r["id"], "author": r["name"], "code": r["friend_code"], "uid": r["user_id"], "mine": r["user_id"] == user["id"], **({"local": r["local_id"]} if r["user_id"] == user["id"] else {}),
                    "title": r["title"], "content": r["content"], "mood": r["mood"], "visibility": r["visibility"],
                    "date": r["entry_date"], "time": r["entry_time"], "place": r["place"], "updated": r["updated_at"], "likes": t["likes"], "liked": bool(t["mine"]),
                    "kinds": t["kinds"], "react": t["mine"], "comments": t["comments"], "views": t["views"], "last": tail.get(r["id"]), "media": media, **({"look": json.loads(r["look"])} if r["look"] else {})})
    return {"posts": out, "people": people, "next": after if ranked is not None else f'{rows[-1]["entry_date"]}|{rows[-1]["id"]}' if more else None, "now": int(time.time())}

def api_post_counts(body, user):
    """How friends answered to the user's own shared pages, for the owner's list."""
    rows = q("""SELECT p.id, p.local_id, (SELECT count(*)::int FROM reactions r WHERE r.post_id=p.id) AS likes,
                  (SELECT count(*)::int FROM comments c WHERE c.post_id=p.id) AS comments, (SELECT count(*)::int FROM post_views v WHERE v.post_id=p.id) AS views
                FROM shared_posts p WHERE p.user_id=$1""", user["id"])
    return {"posts": {r["local_id"]: {"id": r["id"], "likes": r["likes"], "comments": r["comments"], "views": r["views"]} for r in rows}}

ROUTES = {
    ("POST", "/api/signup"): (api_signup, False),
    ("POST", "/api/login"): (api_login, False),
    ("POST", "/api/logout"): (api_logout, True),
    ("GET", "/api/me"): (api_me, True),
    ("POST", "/api/profile"): (api_profile, True),
    ("POST", "/api/password"): (api_change_password, True),
    ("POST", "/api/account/delete"): (api_account_delete, True),
    ("POST", "/api/reset/request"): (api_reset_request, False),
    ("POST", "/api/reset/confirm"): (api_reset_confirm, False),
    ("POST", "/api/lock/code"): (api_lock_code, True),
    ("POST", "/api/lock/check"): (api_lock_check, True),
    ("GET", "/api/users/search"): (api_search, False),
    ("GET", "/api/users"): (api_users, True),
    ("GET", "/api/friends"): (api_friends, True),
    ("POST", "/api/friends/request"): (api_friend_request, True),
    ("POST", "/api/friends/respond"): (api_friend_respond, True),
    ("POST", "/api/friends/remove"): (api_friend_remove, True),
    ("POST", "/api/block"): (mero_people.api_block, True), ("POST", "/api/unblock"): (mero_people.api_unblock, True), ("GET", "/api/blocked"): (mero_people.api_blocked, True),
    ("POST", "/api/report"): (mero_people.api_report, True), ("POST", "/api/listed"): (mero_people.api_listed, True),
    ("POST", "/api/posts/sync"): (api_post_sync, True),
    ("POST", "/api/posts/delete"): (api_post_delete, True), ("POST", "/api/posts/looks"): (api_post_looks, True), ("POST", "/api/here"): (mero_here.api_here, True),
    ("GET", "/api/feed"): (api_feed, True),
    ("GET", "/api/posts/counts"): (api_post_counts, True),
    ("POST", "/api/posts/like"): (api_like, True),
    ("GET", "/api/posts/comments"): (api_comments, True),
    ("POST", "/api/posts/comment"): (mero_talk.api_add, True), ("POST", "/api/posts/comment/edit"): (mero_talk.api_edit, True),
    ("POST", "/api/posts/react"): (mero_talk.api_react, True), ("GET", "/api/posts/reactions"): (mero_talk.api_reactions, True), ("GET", "/api/posts/one"): (mero_talk.api_one, True),
    ("POST", "/api/feed/pulse"): (mero_talk.api_pulse, True), ("GET", "/api/news"): (mero_talk.api_news, True), ("GET", "/api/news/brief"): (mero_talk.api_brief, True), ("POST", "/api/news/seen"): (mero_talk.api_news_seen, True),
    ("POST", "/api/posts/comment/delete"): (api_comment_delete, True),
    ("GET", "/api/backup/info"): (api_backup_info, True),
    ("GET", "/api/sync/info"): (api_sync_info, True),
    ("GET", "/api/backup"): (api_backup_get, True), ("GET", "/api/backup/files"): (mero_keep.api_files, True), ("GET", "/api/backup/file"): (mero_keep.api_file, True), ("POST", "/api/backup/tidy"): (mero_keep.api_tidy, True),
    ("GET", "/api/chats"): (api_chats, True), ("POST", "/api/messages/feel"): (mero_near.api_feel, True), ("POST", "/api/messages/unsend"): (mero_near.api_unsend, True), ("GET", "/api/person"): (mero_near.api_person, True),
    ("GET", "/api/radio"): (mero_radio.api_radio, True), ("POST", "/api/radio/on"): (mero_radio.api_on, True), ("POST", "/api/radio/save"): (mero_radio.api_save, True), ("POST", "/api/radio/start"): (mero_radio.api_start, True), ("POST", "/api/radio/say"): (mero_radio.api_say, True), ("POST", "/api/radio/stop"): (mero_radio.api_stop, True),
    ("POST", "/api/radio/hear"): (mero_radio.api_hear, True), ("POST", "/api/radio/stream"): (mero_radio.stream, True), ("POST", "/api/radio/tell"): (mero_radio.api_tell, True), ("POST", "/api/radio/leave"): (mero_radio.api_leave, True), ("POST", "/api/radio/quiet"): (mero_radio.api_quiet, True),
    ("GET", "/api/live"): (mero_near.api_live, True), ("POST", "/api/live/start"): (mero_near.api_live_start, True), ("POST", "/api/live/at"): (mero_near.api_live_at, True), ("POST", "/api/live/stop"): (mero_near.api_live_stop, True), ("POST", "/api/live/leave"): (mero_near.api_live_leave, True),
    ("GET", "/api/messages"): (api_messages, True),
    ("POST", "/api/messages"): (api_message_send, True),
    ("GET", "/api/messages/unread"): (api_unread, True),
    ("GET", "/api/admin/stats"): (api_stats, True),
    ("GET", "/api/backup/versions"): (api_backup_versions, True),
    ("POST", "/api/log"): (api_log, False),
    ("POST", "/api/keeper/write"): (lambda body, user: mero_admin.write(body, user), True),
    ("GET", "/api/keeper/state"): (lambda body, user: mero_admin.for_app(user), True),
    ("GET", "/api/notice"): (lambda body, user: mero_admin.notice(), False),
}
RAW_ROUTES = {
    ("POST", "/api/posts/media"): (api_media_upload, MEDIA_LIMIT),
    ("POST", "/api/messages/media"): (mero_near.api_media, mero_near.MEDIA), ("POST", "/api/backup"): (api_backup_put, BACKUP_LIMIT), ("POST", "/api/backup/file"): (mero_keep.api_put, mero_keep.FILE_LIMIT),
    ("POST", "/api/sync"): (api_sync, SYNC_LIMIT),
}


class Server(ThreadingHTTPServer):
    request_queue_size = 1024        # how many may wait at the door; the usual 5 turned people away
    daemon_threads = True

    def process_request_thread(self, request, client_address):
        _local.request = True
        try: super().process_request_thread(request, client_address)
        finally: give_back()

    def handle_error(self, request, client_address):
        # a browser that hangs up is normal; everything else is still printed
        if not isinstance(sys.exc_info()[1], (BrokenPipeError, ConnectionResetError)): super().handle_error(request, client_address)


class Handler(SimpleHTTPRequestHandler):
    timeout = 75                     # someone who opens a line and says nothing does not keep it

    def __init__(self, *a, **kw):
        super().__init__(*a, directory=HERE, **kw)

    def log_message(self, fmt, *args):
        # a broken request (e.g. https:// typed for the http port) has no path yet: just skip it
        if getattr(self, "path", "").startswith("/api/"):
            sys.stderr.write("%s %s\n" % (self.log_date_time_string(), fmt % args))

    APP_ORIGINS = {"https://appassets.androidplatform.net", "https://kabijwe.github.io"} | {o.strip() for o in (os.environ.get("MERO_APP_ORIGINS") or "").split(",") if o.strip()}
    def _app(self):
        """The origin of the Android app or of our page on GitHub, for the calls they may make. Sign-in is a token in a header, never a cookie."""
        o = self.headers.get("Origin") if getattr(self, "headers", None) else None
        return o if o in self.APP_ORIGINS and getattr(self, "path", "").startswith("/api/") and not re.match(r"/api/(admin|phone|track|sms|ai|log|server)\b", self.path) else None

    def do_OPTIONS(self):
        ok = self._app(); self.send_response(204 if ok else 403)
        if ok: self.send_header("Access-Control-Allow-Methods", "GET, POST"); self.send_header("Access-Control-Allow-Headers", "Authorization, Content-Type, X-Mero-App"); self.send_header("Access-Control-Max-Age", "86400")
        self.send_header("Content-Length", "0"); self.end_headers()

    def end_headers(self):
        o = self._app()
        if o: self.send_header("Access-Control-Allow-Origin", o); self.send_header("Vary", "Origin")
        if getattr(self, "path", "").startswith("/api/"):
            self.send_header("Cache-Control", "no-store")
        else:
            # always ask the server (cheap 304 if unchanged) so a git pull shows up without clearing the browser
            self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def _json(self, status, data):
        raw = json.dumps(data, ensure_ascii=False).encode(); self._status = status
        small = len(raw) > 900 and "gzip" in (self.headers.get("Accept-Encoding") or "")      # words shrink to a fifth; on a slow line that is most of the wait
        if small: raw = gzip.compress(raw, 5)
        try:
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            if small: self.send_header("Content-Encoding", "gzip")
            self.send_header("Content-Length", str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)
        except (BrokenPipeError, ConnectionResetError):
            # the browser left before the answer (page reloaded or closed); this says nothing about PostgreSQL
            self.close_connection = True

    def _user(self, token=None):
        if token is None:
            auth = self.headers.get("Authorization", "")
            token = auth[7:].strip() if auth.startswith("Bearer ") else ""
        if not token:
            return None, None
        u = q1("""SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id
                     WHERE s.token_hash=$1 AND s.expires_at > now() AND u.blocked_at IS NULL""", sha(token))
        if u: mero_admin.here(u["id"], self.headers.get("X-Mero-App") or "", self.headers.get("User-Agent") or "")
        return u, token

    def _media(self, media_id):
        url = urlparse(self.path)
        try:
            tok = (parse_qs(url.query).get("t") or [None])[0]
            user, _ = self._user(tok) if tok else self._user()
            if not user: return self._json(401, {"error": "फेरि लगइन गर्नुहोस्।"})
            m = mero_near.media(media_id[1:], user) if media_id[:1] == "m" else media_for_viewer(int(media_id), user)
            if not m: return self._json(404, {"error": "भेटिएन।"})
            path = os.path.join(UPLOADS, m["path"]); mime = m["mime"]
            if "w=900" in url.query and mime in ("image/jpeg", "image/png", "image/webp"): path, mime = smaller(path, mime)
            size = os.path.getsize(path)
            start, end, status = 0, size - 1, 200
            rng = self.headers.get("Range", "")
            mt = re.match(r"bytes=(\d*)-(\d*)", rng)
            if mt and size:
                if mt.group(1): start = int(mt.group(1))
                if mt.group(2): end = min(int(mt.group(2)), size - 1)
                if not mt.group(1) and mt.group(2): start, end = max(0, size - int(mt.group(2))), size - 1
                status = 206
            self.send_response(status)
            self.send_header("Content-Type", mime)
            self.send_header("Accept-Ranges", "bytes")
            self.send_header("Content-Length", str(end - start + 1))
            if status == 206: self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
            self.send_header("Cache-Control", "private, max-age=86400")
            super(SimpleHTTPRequestHandler, self).end_headers()
            with open(path, "rb") as f:
                f.seek(start); left = end - start + 1
                while left > 0:
                    chunk = f.read(min(65536, left))
                    if not chunk: break
                    self.wfile.write(chunk); left -= len(chunk)
        except (OSError, ValueError, BrokenPipeError):
            try: self._json(404, {"error": "भेटिएन।"})
            except Exception: pass

    def _track(self, method, url):
        if not from_this_phone(self) and os.environ.get("MERO_TRACK_ANY") != "1":
            return self._json(403, {"error": "यात्रा रेकर्ड यही फोनबाट मात्र।"})
        try:
            body = {}
            if method == "POST":
                ln = int(self.headers.get("Content-Length") or 0)
                body = json.loads(self.rfile.read(min(ln, 10_000)) or b"{}")
            p = url.path
            if p == "/api/track/status": return self._json(200, track_status())
            if p == "/api/track/start" and method == "POST": return self._json(200, track_start(body))
            if p == "/api/track/stop" and method == "POST": return self._json(200, track_stop())
            if p == "/api/track/now" and method == "POST":
                if not track_available(): raise ApiError(400, "termux-location छैन।")
                track_capture(); return self._json(200, track_status())
            if p == "/api/track/points": return self._json(200, track_points((parse_qs(url.query).get("since") or ["0"])[0]))
            return self._json(404, {"error": "API भेटिएन।"})
        except ApiError as e: return self._json(e.status, {"error": e.message})
        except Exception as e: return self._json(500, {"error": str(e)[:200]})

    def _phone(self, url):
        if not from_this_phone(self): return self._json(403, {"error": "फोनको विवरण यही फोनबाट मात्र।"})
        if not shutil.which("termux-sensor"): return self._json(200, {"available": False})
        try:
            if url.path == "/api/phone/pressure": return self._json(200, {"available": True, "hPa": phone_pressure()})
            if url.path == "/api/phone/all": return self._json(200, dict({"available": True}, **phone_info()))
            return self._json(404, {"error": "API भेटिएन।"})
        except Exception as e: return self._json(500, {"error": str(e)[:200]})

    def _sms(self, method, url):
        if not sms_owner_ok(self):
            return self._json(403, {"error": "SMS यो फोनको मालिकको खाताबाट मात्र हेर्न मिल्छ। WiFi बाट खोल्दा “साथीहरू” पेजमा आफ्नो खाताले लगइन गर्नुहोस्।"})
        try:
            if url.path == "/api/sms/status": return self._json(200, {"available": bool(shutil.which("termux-sms-list"))})
            if url.path == "/api/sms/test":
                if not shutil.which("termux-sms-list"): raise ApiError(400, "termux-sms-list छैन।")
                try: n = len(_sms_run(1, 12))
                except subprocess.TimeoutExpired: raise ApiError(504, SMS_HELP)
                return self._json(200, {"ok": True, "count": n})
            if url.path == "/api/sms/senders": return self._json(200, sms_senders(int((parse_qs(url.query).get("days") or ["90"])[0] or 90)))
            if url.path == "/api/sms/scan" and method == "POST":
                ln = int(self.headers.get("Content-Length") or 0)
                return self._json(200, sms_scan(json.loads(self.rfile.read(min(ln, 20_000)) or b"{}")))
            return self._json(404, {"error": "API भेटिएन।"})
        except ApiError as e: return self._json(e.status, {"error": e.message})
        except Exception as e: return self._json(500, {"error": str(e)[:200]})

    def _ai(self, method, url):
        if url.path == "/api/ai/status": return self._json(200, {"available": bool(CFG.get("ai_key")), "model": CFG.get("ai_model")})
        if url.path != "/api/ai/write" or method != "POST": return self._json(404, {"error": "API भेटिएन।"})
        if not CFG.get("ai_key"): return self._json(503, {"error": "AI सेट छैन: server_config.json मा \"ANTHROPIC_API_KEY\" राखेर server फेरि चलाउनुहोस्।"})
        # शुल्क लाग्ने भएकाले: यही फोन (localhost) वा लगइन भएको प्रयोगकर्ता मात्र
        if not from_this_phone(self) and not self._user()[0]: return self._json(401, {"error": "AI प्रयोग गर्न लगइन गर्नुहोस्।"})
        try:
            ln = int(self.headers.get("Content-Length") or 0)
            if ln > 60_000: return self._json(413, {"error": "डाटा धेरै ठूलो भयो।"})
            b = json.loads(self.rfile.read(ln) or b"{}")
            text = ai_write(str(b.get("title", ""))[:200], str(b.get("draft", ""))[:6000], str(b.get("facts", ""))[:8000], str(b.get("topic", ""))[:200])
            return self._json(200, {"text": text})
        except urllib.error.HTTPError as e:
            msg = ""
            try: msg = json.loads(e.read().decode()).get("error", {}).get("message", "")
            except Exception: pass
            return self._json(502, {"error": "AI ले उत्तर दिएन (" + str(e.code) + ")" + (": " + msg[:160] if msg else "")})
        except Exception as e:
            return self._json(502, {"error": "AI जडान भएन: " + str(e)[:160]})

    def _timed(self, method):
        t = time.time(); self._status = 200
        try: return self._api(method)
        finally: self.path.startswith(("/api/radio/hear", "/api/radio/stream")) or mero_admin.measured((time.time() - t) * 1000, self._status)

    def _letter(self, method):
        """A browser asks leave (one more trip to the server and back) before every call that carries a header of its own. The app therefore puts the token
        and the rest inside a plain text body; here they are taken out again, and everything after this works as with headers."""
        if method != "POST" or not (self.headers.get("Content-Type") or "").startswith("text/plain"): return method
        ln = int(self.headers.get("Content-Length") or 0)
        if not 0 < ln <= 420_000: return method
        raw = self.rfile.read(ln); body, kind = raw, "POST"
        try:
            b = json.loads(raw)
            if isinstance(b, dict) and isinstance(b.get("_t"), str):
                body = str(b.get("_b") or "").encode(); kind = "GET" if b.get("_m") == "GET" else "POST"
                for k, v in (("Authorization", "Bearer " + b["_t"]), ("X-Mero-App", str(b.get("_a") or ""))):
                    del self.headers[k]; self.headers[k] = re.sub(r"[^\x20-\x7e]", "", v)[:300]
        except ValueError: pass
        del self.headers["Content-Length"]; self.headers["Content-Length"] = str(len(body)); self.rfile = io.BytesIO(body); return kind

    def _stream(self, lines):
        """An open line: every piece goes at once. No length is told, so what stands between (Tailscale) passes it on without gathering."""
        first = next(lines); self.send_response(200); self.send_header("Content-Type", "application/x-ndjson; charset=utf-8"); self.send_header("X-Accel-Buffering", "no"); self.end_headers(); self.close_connection = True
        try:
            self.wfile.write(first); self.wfile.flush(); give_back()
            for x in lines: self.wfile.write(x); self.wfile.flush(); give_back()
        except (BrokenPipeError, ConnectionResetError, TimeoutError, ApiError): pass

    def _api(self, method):
        method = self._letter(method); url = urlparse(self.path)
        if url.path.startswith("/api/phone/"): return self._phone(url)
        if url.path.startswith("/api/track/"): return self._track(method, url)
        if url.path.startswith("/api/sms/"): return self._sms(method, url)
        if url.path.startswith("/api/admin/") and url.path != "/api/admin/stats": return self._admin(method, url)
        if url.path == "/api/server/info": return self._json(200, server_info()) if from_this_phone(self) else self._json(404, {"error": "API भेटिएन।"})      # addresses are for the machine itself
        if url.path.startswith("/api/ai/"): return self._ai(method, url)
        if method == "GET" and url.path.startswith("/api/media/"):
            return self._media(url.path.rsplit("/", 1)[-1])
        raw_route = RAW_ROUTES.get((method, url.path))
        route = ROUTES.get((method, url.path))
        if not route and not raw_route:
            return self._json(404, {"error": "API भेटिएन।"})
        fn, needs_auth = route if route else (raw_route[0], True)
        try:
            body = {}
            ln = int(self.headers.get("Content-Length") or 0)
            if raw_route:
                if ln > raw_route[1]: raise ApiError(413, "फाइल धेरै ठूलो भयो।")
                raw = b""
                while len(raw) < ln:
                    chunk = self.rfile.read(min(1 << 20, ln - len(raw)))
                    if not chunk: break
                    raw += chunk
                if len(raw) != ln: raise ApiError(400, "फाइल पूरा आएन। फेरि पठाउनुहोस्।")      # the line broke on the way: half a photo is no photo
            elif method == "POST":
                if ln > 200_000: raise ApiError(413, "डाटा धेरै ठूलो भयो।")
                body = json.loads(self.rfile.read(ln) or b"{}")
            user, token = self._user()
            if needs_auth and not user:
                raise ApiError(401, "फेरि लगइन गर्नुहोस्।")
            if fn is mero_radio.stream: return self._stream(mero_radio.stream(body, user))
            if fn is api_signup and not from_this_phone(self): join_limit(came_from(self))
            if raw_route:
                result = fn(raw, user, parse_qs(url.query), self.headers)
            elif fn in (api_feed, api_search, api_users, api_comments, api_messages, api_backup_get, mero_talk.api_reactions, mero_talk.api_one, mero_talk.api_brief, mero_keep.api_files, mero_keep.api_file, mero_near.api_person):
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
            self._json(503, {"error": "सर्भर अहिले चलेको छैन। केही बेरपछि फेरि प्रयास गर्नुहोस्।"})
        except (ValueError, json.JSONDecodeError):
            self._json(400, {"error": "अनुरोध मिलेन।"})

    def _admin(self, method, url):
        try:
            ln = int(self.headers.get("Content-Length") or 0)
            if ln > 20_000: raise ApiError(413, "डाटा धेरै ठूलो भयो।")
            body = json.loads(self.rfile.read(ln) or b"{}") if method == "POST" else {}
            if not isinstance(body, dict): raise ValueError
            self._json(200, mero_admin.api(self, method, url.path[len("/api/admin/"):], parse_qs(url.query), body))
        except ApiError as e: self._json(e.status, {"error": e.message})
        except PgError as e: print("[db]", e, flush=True); self._json(500, {"error": "डाटाबेसमा समस्या आयो।"})
        except (ConnectionError, OSError) as e: print("[db] connection:", e, flush=True); self._json(503, {"error": "सर्भर अहिले चलेको छैन। केही बेरपछि फेरि प्रयास गर्नुहोस्।"})
        except (ValueError, TypeError): self._json(400, {"error": "अनुरोध मिलेन।"})

    def _admin_page(self):
        if not mero_admin.allowed(self): return self._json(404, {"error": "भेटिएन।"})
        with open(os.path.join(HERE, "admin", "index.html"), "rb") as f: raw = f.read()
        with open(os.path.join(HERE, "admin", "qr.js"), "rb") as f: raw = raw.replace(b"/*QR*/", f.read(), 1)
        self.send_response(200); self.send_header("Content-Type", "text/html; charset=utf-8"); self.send_header("Content-Length", str(len(raw)))
        self.send_header("Content-Security-Policy", "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
        self.send_header("X-Frame-Options", "DENY"); self.send_header("Referrer-Policy", "no-referrer"); self.end_headers(); self.wfile.write(raw)

    # only the app itself is served: known file types, never settings, code, uploads, logs or hidden folders
    PUBLIC = (".html", ".css", ".js", ".webmanifest", ".woff2", ".png", ".jpg", ".jpeg", ".webp", ".svg", ".ico", ".mp3")
    PRIVATE_DIRS = ("uploads", "logs", "kali", "admin", "backups", "android", "tests", "node_modules", "__pycache__")

    def _servable(self):
        real, root = os.path.realpath(self.translate_path(self.path)), os.path.realpath(HERE)   # after %-decoding, "./", ".." and links
        if real == root: return True
        if not real.startswith(root + os.sep): return False
        parts = real[len(root) + 1:].lower().split(os.sep)
        return parts[0] not in self.PRIVATE_DIRS and not any(p.startswith(".") for p in parts) and (parts[-1].endswith(self.PUBLIC) or parts[0] in ("img", "sound") and parts[-1].endswith(".json")) and os.path.isfile(real)

    def _public_profile(self, code):
        import html as H
        u = q1("SELECT * FROM users WHERE friend_code=$1", norm_code(code) or "")
        if not u:
            return self._json(404, {"error": "प्रोफाइल भेटिएन।"})
        posts = []  # साथी-मात्र नीति: सार्वजनिक प्रोफाइलमा पाना देखाइँदैन
        items = "".join(f"<article><small>{H.escape(p['entry_date'])}{(' · ' + H.escape(p['place'])) if p['place'] else ''}</small>"
                        f"{('<h2>' + H.escape(p['title']) + '</h2>') if p['title'] else ''}<p>{H.escape(p['content']).replace(chr(10), '<br>')}</p></article>" for p in posts)
        page = f"""<!doctype html><html lang="ne"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{H.escape(u['name'])} · Mero Diary</title><style>body{{margin:0;font-family:system-ui,'Mukta',sans-serif;background:#0b0b0b;color:#eee}}
header{{padding:28px 18px;background:linear-gradient(135deg,#1b1b1b,#3a0007)}}h1{{margin:0;font-size:1.5rem}}header p{{margin:6px 0 0;opacity:.8}}
main{{max-width:680px;margin:0 auto;padding:14px;display:grid;gap:12px}}article{{background:#151515;border:1px solid #222;border-radius:16px;padding:14px}}
article small{{color:#999}}h2{{margin:6px 0;font-size:1.1rem}}p{{line-height:1.7;margin:6px 0 0}}.code{{display:inline-block;margin-top:10px;padding:4px 12px;border-radius:999px;background:#C40014;font-weight:700;letter-spacing:.08em}}</style></head>
<body><header style="{('background:linear-gradient(rgba(0,0,0,.35),rgba(0,0,0,.75)),url(' + u['cover'] + ') center/cover') if u.get('cover') else ''}">{('<img src="' + u['avatar'] + '" alt="" style="width:72px;height:72px;border-radius:50%;object-fit:cover;border:3px solid #C40014;display:block;margin-bottom:10px">') if u.get('avatar') else ''}<h1>{H.escape(u['name'])}</h1>{('<p>' + H.escape(u['bio']) + '</p>') if u.get('bio') else ''}<span class="code">{H.escape(u['friend_code'])}</span></header>
<main>{items or '<p style="color:#999">अहिलेसम्म सार्वजनिक पाना छैन।</p>'}</main></body></html>"""
        raw = page.encode()
        self.send_response(200); self.send_header("Content-Type", "text/html; charset=utf-8"); self.send_header("Content-Length", str(len(raw)))
        super(SimpleHTTPRequestHandler, self).end_headers(); self.wfile.write(raw)

    def do_GET(self):
        if self.path.startswith("/api/"):
            return self._timed("GET")
        if urlparse(self.path).path in ("/app", "/download"):        # the page about the app: which one for this phone, and what is new
            self.send_response(302); self.send_header("Location", "/download.html"); self.send_header("Content-Length", "0"); self.end_headers(); return
        if urlparse(self.path).path in ("/apk", "/apk-sms"):        # a short address for the app, easy to say and to put in a QR
            self.send_response(302); self.send_header("Location", "https://github.com/kabijwe/PersonalDiary-/releases/latest/download/MeroDiary" + ("-sms" if urlparse(self.path).path == "/apk-sms" else "") + ".apk"); self.send_header("Content-Length", "0"); self.end_headers(); return
        if urlparse(self.path).path == "/admin/drive":
            if not mero_admin.allowed(self): return self._json(404, {"error": "भेटिएन।"})
            text, ok = mero_admin.mero_ops.back(parse_qs(urlparse(self.path).query)); raw = f'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Mero Diary Admin</title><body style="font:20px/1.6 sans-serif;max-width:32em;margin:16vh auto;padding:0 20px"><p>{"✓ " if ok else ""}{html.escape(text)}</p>'.encode()
            self.send_response(200); self.send_header("Content-Type", "text/html; charset=utf-8"); self.send_header("Content-Length", str(len(raw))); self.send_header("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'"); self.send_header("Referrer-Policy", "no-referrer"); self.end_headers(); self.wfile.write(raw); return
        if urlparse(self.path).path in ("/admin", "/admin/"):
            return self._admin_page()
        if self.path.startswith("/u/"):
            try: return self._public_profile(urlparse(self.path).path[3:])
            except (PgError, ConnectionError, OSError): return self._json(503, {"error": "सर्भर अहिले चलेको छैन। केही बेरपछि फेरि प्रयास गर्नुहोस्।"})
        if not self._servable():
            return self._json(404, {"error": "भेटिएन।"})
        if os.path.realpath(self.translate_path(self.path)) in (os.path.realpath(HERE), os.path.join(os.path.realpath(HERE), "index.html")):
            return self._index()
        return super().do_GET()

    def _index(self):
        # every css/js link gets ?v=<file time>, so after a git pull the browser must fetch the new file
        with open(os.path.join(HERE, "index.html"), encoding="utf-8") as f: page = f.read()
        def ver(m):
            fp = os.path.join(HERE, m.group(2))
            try: return f'{m.group(1)}="{m.group(2)}?v={int(os.path.getmtime(fp))}"'
            except OSError: return m.group(0)
        page = re.sub(r'(href|src)="([\w\-./]+\.(?:css|js))"', ver, page)
        raw = page.encode()
        print(f"{time.strftime('%H:%M:%S')} एप पठाइयो → {self.client_address[0]} (styles.css संस्करण {int(os.path.getmtime(os.path.join(HERE, 'styles.css')))})", flush=True)
        self.send_response(200); self.send_header("Content-Type", "text/html; charset=utf-8"); self.send_header("Content-Length", str(len(raw)))
        self.end_headers(); self.wfile.write(raw)

    def do_HEAD(self):
        if self.path.startswith("/api/") or not self._servable():
            self.send_response(404); self.end_headers(); return
        return super().do_HEAD()

    def do_POST(self):
        if self.path.startswith("/api/"):
            return self._timed("POST")
        self._json(405, {"error": "Method not allowed"})


SERVER_INFO = {"https_port": None}
def server_info():
    ips = _lan_ips()
    try:
        probe = socket.socket(socket.AF_INET, socket.SOCK_DGRAM); probe.connect(("8.8.8.8", 80)); ip = probe.getsockname()[0]; probe.close()
        if ip and not ip.startswith("127.") and ip not in ips: ips.insert(0, ip)
    except OSError: pass
    return {"ips": ips, "port": CFG["port"], "https_port": SERVER_INFO["https_port"], "host": CFG["host"]}

def _lan_ips():
    ips = set()
    try:
        out = subprocess.run(["ip", "-o", "-4", "addr", "show"], capture_output=True, text=True, timeout=3).stdout
        ips.update(re.findall(r"inet (\d+\.\d+\.\d+\.\d+)", out))
    except Exception: pass
    try: ips.update(socket.gethostbyname_ex(socket.gethostname())[2])
    except Exception: pass
    return sorted(i for i in ips if not i.startswith("127."))

def start_https(lan):
    """Second listener with a self-signed certificate, so phones on the same WiFi/hotspot get a secure
    context (browsers only allow GPS, camera and install over HTTPS or localhost)."""
    if os.environ.get("MERO_HTTPS", "1") == "0": return None
    port = int(os.environ.get("MERO_HTTPS_PORT", CFG["port"] + 363))   # 8080 → 8443
    home = os.path.expanduser("~/.merodiary"); os.makedirs(home, exist_ok=True)
    cert, key = os.path.join(home, "cert.pem"), os.path.join(home, "key.pem")
    ips = [i for i in ([lan] if lan != "?" else []) + _lan_ips()]
    if not (os.path.exists(cert) and os.path.exists(key)):
        if not shutil.which("openssl"): return None
        san = ",".join(["DNS:localhost", "IP:127.0.0.1"] + ["IP:" + i for i in dict.fromkeys(ips)])
        try:
            subprocess.run(["openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "825", "-subj", "/CN=Mero Diary",
                            "-addext", "subjectAltName=" + san, "-keyout", key, "-out", cert], capture_output=True, timeout=60, check=True)
        except Exception as e:
            print("HTTPS प्रमाणपत्र बन्न सकेन:", e); return None
    try:
        ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER); ctx.load_cert_chain(cert, key)
        hs = Server((CFG["host"], port), Handler); hs.socket = ctx.wrap_socket(hs.socket, server_side=True)
        threading.Thread(target=hs.serve_forever, daemon=True).start()
    except Exception as e:
        print("HTTPS सुरु हुन सकेन:", e); return None
    SERVER_INFO["https_port"] = port
    return "  ".join(f"https://{i}:{port}" for i in (dict.fromkeys(ips) or ["<फोनको-IP>"]))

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
    if sys.argv[1:2] == ["admin"]: return mero_admin.set_password()
    httpd = Server((CFG["host"], CFG["port"]), Handler)
    lan = "?"
    for target in ("8.8.8.8", "192.168.1.1", "10.255.255.255"):
        try:
            probe = socket.socket(socket.AF_INET, socket.SOCK_DGRAM); probe.connect((target, 80))
            ip = probe.getsockname()[0]; probe.close()
            if ip and not ip.startswith("127.") and ip != "0.0.0.0":
                lan = ip; break
        except OSError:
            pass
    print(f"Mero Diary चल्यो → http://localhost:{CFG['port']}")
    for ip in dict.fromkeys(([lan] if lan != "?" else []) + _lan_ips()):
        print(f"  उही WiFi/hotspot मा अरूका लागि: http://{ip}:{CFG['port']}")
    https_url = start_https(lan)
    if https_url:
        print(f"अरूका लागि (GPS र install चल्ने): {https_url}")
        print("  पहिलो पटक browser ले 'सुरक्षित छैन' भन्छ → Advanced → Proceed थिच्नुहोस् (आफ्नै फोनको प्रमाणपत्र हो)।")
        print("  चेतावनी नआउने लिङ्क चाहिए →  sh naya.sh test link")
    elif lan != "?":
        print("  सुझाव: अरूको फोनमा GPS चलाउन HTTPS चाहिन्छ →  pkg install openssl-tool  अनि server फेरि चलाउनुहोस्।")
    print(f"PostgreSQL: {CFG['db_user']}@{CFG['db_host']}:{CFG['db_port']}/{CFG['db_name']}")
    print(f"Admin (यही फोनमा मात्र): http://localhost:{CFG['port']}/admin   पासवर्ड राख्न: python server.py admin")
    print("SMTP: " + ("सेट छ — रिसेट कोड इमेलमा जान्छ" if CFG["smtp_user"] else "सेट छैन — रिसेट कोड यहीँ देखिन्छ"))
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nबन्द भयो।")


if __name__ == "__main__":
    main()
