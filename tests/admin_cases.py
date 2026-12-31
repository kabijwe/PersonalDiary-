"""The admin part of the server, against a real PostgreSQL. Needs an empty database:
   MERO_DB_HOST=… MERO_DB_PORT=… MERO_DB_USER=… MERO_DB_NAME=… python3 tests/admin_cases.py"""
import http.client, http.server, io, json, os, re, subprocess, sys, tarfile, tempfile, threading, time, urllib.parse
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PORT = 8793; good = bad = 0
# a stand-in for Google: gives a token, takes a file in pieces, sometimes only half a piece, and fails once
G_ = {"files": {}, "bodies": {}, "n": 0, "fail": 1, "short": 1, "old": False}
class Google(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def out(self, s, d=None, h=None):
        b = json.dumps(d or {}).encode(); self.send_response(s); [self.send_header(k, v) for k, v in (h or {}).items()]; self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_POST(self):
        b = self.rfile.read(int(self.headers.get("Content-Length") or 0))
        if self.path == "/token":
            q = dict(urllib.parse.parse_qsl(b.decode())); G_["asked"] = q
            if G_["old"]: return self.out(400, {"error": "invalid_grant", "error_description": "Token has been expired or revoked."})
            return self.out(200, {"access_token": "at", "expires_in": 3600, **({"refresh_token": "rt", "scope": "https://www.googleapis.com/auth/drive.file"} if q["grant_type"] == "authorization_code" else {})})
        if self.headers.get("Authorization") != "Bearer at": return self.out(401)
        G_["n"] += 1; i = f"id{G_['n']}"; d = json.loads(b)
        if self.path.startswith("/up"): G_["bodies"][i] = b""; G_["files"][i] = d; return self.out(200, {}, {"Location": f"http://127.0.0.1:{GP}/put/{i}"})
        G_["files"][i] = d; self.out(200, {"id": i})
    def do_PUT(self):
        import hashlib
        i = self.path.split("/")[-1]; b = self.rfile.read(int(self.headers["Content-Length"])); r = self.headers["Content-Range"]; have = G_["bodies"][i]
        if r.startswith("bytes *"): return self.out(308, {}, {"Range": f"bytes=0-{len(have) - 1}"} if have else {})
        if G_["fail"]: G_["fail"] = 0; G_["bodies"][i] = have + b[:1000]; return self.out(503)
        at, end, n = map(int, re.match(r"bytes (\d+)-(\d+)/(\d+)", r).groups()); assert at == len(have), (at, len(have))
        if G_["short"]: G_["short"] = 0; b = b[:5000]
        G_["bodies"][i] = have = have + b
        if len(have) < n: return self.out(308, {}, {"Range": f"bytes=0-{len(have) - 1}"})
        self.out(200, {"id": i, "size": str(n), "md5Checksum": hashlib.md5(have).hexdigest()})
    def do_GET(self): self.out(200, {"files": [{"id": i, "name": f["name"]} for i, f in reversed(list(G_["files"].items())) if f["name"].endswith(".enc")]} if self.path.startswith("/api/files?") else {"id": "x", "trashed": False})
    def do_DELETE(self): i = self.path.split("/")[-1]; G_["files"].pop(i); self.out(200)
GS = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Google); GP = GS.server_port; threading.Thread(target=GS.serve_forever, daemon=True).start(); SEC = os.path.join(tempfile.mkdtemp(), "s.json")
E = dict(os.environ, MERO_PORT=str(PORT), MERO_HTTPS="0", MERO_SECRETS=SEC, MERO_G_TOKEN=f"http://127.0.0.1:{GP}/token", MERO_G_API=f"http://127.0.0.1:{GP}/api", MERO_G_UP=f"http://127.0.0.1:{GP}/up", MERO_CODES_IN_LOG="1", no_proxy="127.0.0.1", NO_PROXY="127.0.0.1")
def ok(n, x, d=""):
    global good, bad
    good += bool(x); bad += not x; print("PASS" if x else "FAIL", n, "" if x else str(d)[:300])
def call(m, u, b=None, t=None, h=None):
    c = http.client.HTTPConnection("127.0.0.1", PORT, timeout=30); c.request(m, u, json.dumps(b) if b is not None else None, {"Content-Type": "application/json", **({"Authorization": "Bearer " + t} if t else {}), **(h or {})}); r = c.getresponse(); d = r.read()
    try: return r.status, json.loads(d)
    except ValueError: return r.status, d.decode("utf-8", "replace")
SET = "import sys,json; sys.argv=['x']; import server as S, mero_admin as A; S.init_db(); h,s=S.hash_password('raamro-pass'); A.put('_admin', json.dumps({'hash':h,'salt':s}))"
P = subprocess.Popen([sys.executable, "server.py"], cwd=ROOT, env=E, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
try:
    for _ in range(40):
        try: call("GET", "/api/notice"); break
        except OSError: time.sleep(.25)
    up = lambda e, n, p="abc12345": call("POST", "/api/signup", {"email": e, "name": n, "password": p})[1]; A, B = up("sita@x.np", "सीता"), up("hari@x.np", "हरि_%")
    ok("no password yet: it says so", call("GET", "/api/admin/state")[1] == {"set": False}); ok("and nobody enters", call("POST", "/api/admin/login", {"password": ""})[0] == 409)
    subprocess.run([sys.executable, "-c", SET], cwd=ROOT, env=E, check=True)
    for n, h in (("another phone's host name", {"Host": "192.168.1.5:8080"}), ("a tunnel", {"Cf-Connecting-Ip": "1.2.3.4"}), ("a page of another site", {"Origin": "https://evil.example"})): ok(n + " finds nothing", [call("GET", p, h=h)[0] for p in ("/admin", "/api/admin/state", "/api/admin/overview")] == [404] * 3 and call("POST", "/api/admin/login", {"password": "raamro-pass"}, h=h)[0] == 404)
    ok("its files are not served otherwise", [call("GET", p)[0] for p in ("/admin/index.html", "/mero_admin.py", "/backups/", "/server.py")] == [404] * 4); s, page = call("GET", "/admin"); ok("on this machine the page opens", s == 200 and "Mero Diary Admin" in page)
    ok("no key, no numbers", all(call("GET", "/api/admin/" + p)[0] == 401 for p in ("overview", "users", "server", "settings", "log", "user?id=1"))); ok("a person's own key is not enough", call("GET", "/api/admin/users", t=A["token"])[0] == 401)
    K = call("POST", "/api/admin/login", {"password": "raamro-pass"})[1]["token"]
    call("POST", "/api/sync", {"since": 0, "device": "p", "items": [{"kind": "entries", "id": "e1", "data": {"id": "e1", "content": "गोप्य कुरा"}, "updated": 5}]}, A["token"]); G = lambda p: call("GET", "/api/admin/" + p, t=K)[1]; D = lambda p, b: call("POST", "/api/admin/" + p, b, K)
    o = G("overview"); ok("numbers of today", o["users"]["all"] == 2 and o["users"]["new1"] == 2 and o["today"] == 1 and len(o["days"]) == 30 and o["items"] == 1, o); l = G("users"); ok("both people, the demo friend left out", [r["name"] for r in l["rows"]] == ["हरि_%", "सीता"] and l["n"] == 2, l); ok("e-mails are covered in the list", all("•" in r["email"] for r in l["rows"]))
    ok("a sign in a name is only a sign", G("users?q=_%25")["n"] == 1 and G("users?q=%25%25%25")["n"] == 0); u = G(f"user?id={A['user']['id']}"); ok("counts, never the words", u["items"] == 1 and "गोप्य" not in json.dumps([o, l, u, G("log"), G("server")], ensure_ascii=False), u); ok("the demo friend cannot be touched", D("user", {"id": 1, "act": "delete", "confirm": "KBJ-DEMOSA"})[0] == 404)
    ok("blocked", D("user", {"id": A["user"]["id"], "act": "block", "why": "परीक्षण"})[0] == 200 and call("GET", "/api/me", t=A["token"])[0] == 401 and call("POST", "/api/login", {"email": "sita@x.np", "password": "abc12345"})[0] == 403 and G("users?only=blocked")["n"] == 1)
    ok("and opened again, nothing lost", D("user", {"id": A["user"]["id"], "act": "unblock"})[0] == 200 and len(call("POST", "/api/sync", {"since": 0, "device": "q", "items": []}, call("POST", "/api/login", {"email": "sita@x.np", "password": "abc12345"})[1]["token"])[1]["items"]) == 1)
    ok("put out of every phone", D("user", {"id": B["user"]["id"], "act": "logout"})[0] == 200 and call("GET", "/api/me", t=B["token"])[0] == 401); ok("a wrong code deletes nothing", D("user", {"id": B["user"]["id"], "act": "delete", "confirm": "KBJ-AAAAAA"})[0] == 400 and G("users")["n"] == 2); ok("the right one does", D("user", {"id": B["user"]["id"], "act": "delete", "confirm": B["user"]["code"].lower()})[0] == 200 and G("users")["n"] == 1)
    D("settings", {"signup": "closed"}); ok("closed to new people", "error" in up("c@x.np", "गीता")); D("settings", {"signup": "open", "limit": 1}); ok("and full at the limit", "error" in up("c@x.np", "गीता")); D("settings", {"limit": 0}); ok("open again", "token" in up("c@x.np", "गीता")); ok("a wrong number is refused", D("settings", {"limit": "अ"})[0] == 400 and D("settings", {"limit": -4})[0] == 400)
    D("settings", {"notice": "शनिबार बन्द <b>", "notice_until": ""}); time.sleep(.1); n = call("GET", "/api/notice")[1]; ok("a word to everyone", n["id"] and n["text"] == "शनिबार बन्द <b>", n); D("settings", {"notice": "पुरानो", "notice_until": "2020-01-01"}); ok("gone after its day", call("GET", "/api/notice")[1]["id"] == ""); D("settings", {"notice": ""})
    D("backup", {}); 
    for _ in range(60):
        b = G("server")["backups"]
        if not b["on"]: break
        time.sleep(.3)
    ok("a copy of the database is kept", len(b["list"]) >= 1 and b["list"][0]["size"] > 1000 and not b["error"], b); f = os.path.join(ROOT, "backups", b["list"][0]["name"]) if b["list"] else ""; ok("only its owner can read it, nobody can fetch it", f and os.stat(f).st_mode & 0o77 == 0 and call("GET", "/backups/" + os.path.basename(f))[0] == 404)
    if f: os.remove(f)
    # the app calls from its own origin
    def head(m, u, o, h=None):
        c = http.client.HTTPConnection("127.0.0.1", PORT, timeout=30); c.request(m, u, None, {"Origin": o, **(h or {})}); r = c.getresponse(); r.read(); return r.status, dict(r.getheaders())
    APP = "https://appassets.androidplatform.net"; x = head("OPTIONS", "/api/sync", APP); ok("the app may call", x[0] == 204 and x[1].get("Access-Control-Allow-Origin") == APP and "X-Mero-App" in x[1]["Access-Control-Allow-Headers"], x)
    ok("other pages may not", "Access-Control-Allow-Origin" not in head("GET", "/api/notice", "https://evil.example")[1] and head("OPTIONS", "/api/sync", "https://evil.example")[0] == 403)
    ok("admin and phone doors stay shut to the app", all("Access-Control-Allow-Origin" not in head("GET", u, APP)[1] and head("OPTIONS", u, APP)[0] == 403 for u in ("/api/admin/users", "/api/phone/all", "/api/sms/scan", "/api/track/points", "/api/server/info")))
    T = up("ram@x.np", "राम"); U = up("rita@x.np", "रीता"); call("GET", "/api/me", t=T["token"], h={"X-Mero-App": "android 339"}); ok("known by what it came with", [r["app"] for r in G("users?q=ram%40")["rows"]] == ["android 339"] and G("users?only=android")["n"] == 1, G("users?q=ram%40"))
    call("GET", "/api/me", t=U["token"], h={"X-Mero-App": "<script>"}); ok("a made-up name of an app is not kept", G("users?q=rita%40")["rows"][0]["app"] == "web")
    D("settings", {"members": "closed"})
    ok("members are not a list for everyone", call("GET", "/api/users", t=T["token"])[1] == {"users": [], "more": False, "closed": True} and call("GET", "/api/users/search?q=%E0%A4%B0%E0%A5%80%E0%A4%A4%E0%A4%BE", t=T["token"])[1]["results"] == []); ok("a full e-mail or code still finds", len(call("GET", "/api/users/search?q=rita%40x.np", t=T["token"])[1]["results"]) == 1 and len(call("GET", "/api/users/search?q=" + U["user"]["code"], t=T["token"])[1]["results"]) == 1)
    D("settings", {"members": "open"}); ok("the open list holds only those who said yes", [x["name"] for x in call("GET", "/api/users", t=T["token"])[1]["users"] if x["code"] != "KBJ-DEMOSA"] == []); call("POST", "/api/listed", {"on": True}, U["token"]); ok("and then they are in it", "रीता" in [x["name"] for x in call("GET", "/api/users", t=T["token"])[1]["users"]]); D("settings", {"members": "closed"})
    ok("own account: a wrong password deletes nothing", call("POST", "/api/account/delete", {"password": "nope"}, T["token"])[0] == 403 and call("GET", "/api/me", t=T["token"])[0] == 200); ok("the right one deletes it", call("POST", "/api/account/delete", {"password": "abc12345"}, T["token"])[0] == 200 and call("GET", "/api/me", t=T["token"])[0] == 401 and G("users?q=ram%40")["n"] == 0); ok("guessing there is stopped too", [call("POST", "/api/account/delete", {"password": "x"}, U["token"])[0] for _ in range(6)][-1] == 429)
    ok("the address is told, or that there is none", "url" in G("address") and G("overview")["kinds"], G("address"))
    # the machine, the phone people use, the Gmail, the copies in Google Drive
    V = up("maya@x.np", "माया"); call("GET", "/api/me", t=V["token"], h={"X-Mero-App": "android 341", "User-Agent": "Mozilla/5.0 (Linux; Android 14; SM-A155F Build/UP1A; wv) AppleWebKit/537.36"}); r = G("users?q=maya%40")["rows"][0]
    ok("which phone, and that it is here now", r["device"] == "SM-A155F · Android 14" and time.time() - r["seen"] < 60 and G("user?id=%d" % V["user"]["id"])["logins"], r)
    m = G("machine"); ok("how the computer is doing", m["mem"]["all"] > 0 and m["disk"]["all"] > 0 and m["cores"] >= 1 and m["db"]["n"] >= 1, m)
    ok("Gmail: an ordinary password is not taken, and nothing is kept", D("mail", {"user": "a@gmail.com", "pass": "hello123"})[0] == 400 and G("drive")["mail"] == "")
    x = head("GET", "/apk", "https://x.example"); ok("a short way to the app", x[0] == 302 and x[1]["Location"].endswith("MeroDiary.apk")); ok("and to the one that reads SMS", head("GET", "/apk-sms", "https://x.example")[1]["Location"].endswith("/MeroDiary-sms.apk"))
    ok("no copy to Drive before it is connected", D("drive/now", {})[0] == 409 and D("drive/connect", {"id": "nonsense", "secret": "xxxxxxxxxxxx"})[0] == 400)
    u = D("drive/connect", {"id": "123-abc.apps.googleusercontent.com", "secret": "GOCSPX-abcdefgh"})[1]["url"]; q = dict(urllib.parse.parse_qsl(urllib.parse.urlparse(u).query)); ok("only files made here are asked for", q["scope"] == "https://www.googleapis.com/auth/drive.file" and q["redirect_uri"] == f"http://127.0.0.1:{PORT}/admin/drive" and "GOCSPX" not in u, q)
    ok("a made-up answer connects nothing", "✓" not in call("GET", "/admin/drive?state=zzz&code=abc")[1] and not G("drive")["set"]); ok("the answer is not taken from outside", call("GET", "/admin/drive?code=c&state=" + q["state"], h={"Cf-Connecting-Ip": "1.2.3.4"})[0] == 404)
    ok("connected", "✓" in call("GET", "/admin/drive?code=c&state=" + q["state"])[1] and G("drive")["set"] and G_["asked"]["code_verifier"] and "secret" not in json.dumps(G("drive")), G("drive")); ok("the secrets are readable by the server only", os.stat(SEC).st_mode & 0o077 == 0)
    ok("the key is shown only for the password", D("drive/key", {"password": "x"})[0] == 403); KEY = D("drive/key", {"password": "raamro-pass"})[1]["key"]; ok("and is long", len(KEY) >= 36)
    UP = os.path.join(ROOT, "uploads", "t-keep"); os.makedirs(UP, exist_ok=True); big = os.urandom(9_000_000); open(os.path.join(UP, "a.bin"), "wb").write(big)
    def sent():
        D("drive/now", {})
        for _ in range(200):
            d = G("drive")
            if not d["on"]: return d
            time.sleep(.3)
    d = sent(); f = [b for i, b in G_["bodies"].items()]; ok("a copy reached Drive, though Google stumbled", not d["error"] and d["last"] and len(f) == 1 and len(f[0]) == d["last"]["size"] > 9_000_000, d); os.remove(os.path.join(UP, "a.bin")); os.rmdir(UP)
    r = subprocess.run(["openssl", "enc", "-d", "-aes-256-cbc", "-pbkdf2", "-iter", "200000", "-pass", "pass:" + KEY], input=f[0], capture_output=True).stdout; T = tarfile.open(fileobj=io.BytesIO(r)); ok("and opens with the key: the database and the photos", T.extractfile("uploads/t-keep/a.bin").read() == big and T.extractfile("database.dump").read(5) == b"PGDMP"); ok("without it nothing can be read", b"PGDMP" not in f[0] and "माया".encode() not in f[0])
    if os.environ.get("KEEP"): open(os.environ["KEEP"], "wb").write(f[0]); open(os.environ["KEEP"] + ".key", "w").write(KEY)
    ok("nothing is left lying about", not [x for x in os.listdir(os.path.join(ROOT, "backups")) if x.startswith(".drive")])
    for i in range(16): G_["files"][f"o{i}"] = {"name": f"mero-diary-2026{i:02d}.enc"}
    G_["files"].update({"mine": {"name": "my own.doc"}}); d = sent(); ok("old copies go, other files stay", len([1 for x in G_["files"].values() if x["name"].endswith(".enc")]) == 14 and "mine" in G_["files"], d)
    G_["old"] = True; s_ = json.load(open(SEC)); s_["drive"]["until"] = 0; json.dump(s_, open(SEC, "w")); d = sent(); ok("a lost permission is said", "फेरि जोड्नुहोस्" in d["error"], d)
    # the list of work, the letters to the keeper, and whether people come back
    t = G("todo"); ok("the list knows what the machine can know", t["auto"]["drive"] == 1 and t["auto"]["mail"] == 0 and t["auto"]["key"] == 0 and t["auto"]["one"] == 1 and t["auto"]["disk"] in (0, 1) and t["n"] >= 1, t)
    ok("the rest is ticked by hand", D("todo", {"id": "sms", "on": 1})[1]["hand"]["sms"] and G("todo")["hand"]["sms"] and not D("todo", {"id": "sms"})[1]["hand"]["sms"]); ok("what the machine knows cannot be ticked", D("todo", {"id": "drive", "on": 1})[0] == 400); ok("no letters without Gmail", D("todo", {"id": "alerts", "on": 1})[0] == 409)
    i = G("insight"); ok("weeks, weekdays and what happened", len(i["weeks"]) == 6 and i["weeks"][-1]["n"] >= 1 and len(i["dow"]) == 7 and any(x["k"] == "join" and x["name"] == "माया" for x in i["feed"]) and "गोप्य" not in json.dumps(i, ensure_ascii=False), i)
    T2 = """import json, os, sys, time; sys.argv=['x']; import server as S, mero_admin as A, mero_ops as O
S.init_db(); O.S, O.A = S, A; out = []; O._send = lambda *a: out.append(a[3:]); O.wrong = lambda: [('disk', 'thau thorai')]
O.keep(mail={'user': 'a@gmail.com', 'pass': 'x'}, alerts=True, weekly=True, told=None); sat = 1798858800 + 3600 * 3
a = O.tell(sat); b = O.tell(sat + 600); c = O.tell(sat + 90000); d = O.tell(sat + 7 * 86400); print(json.dumps([a, b, c, d, [len(x) for x in out], out[1][1]]))"""
    r = subprocess.run([sys.executable, "-c", T2], cwd=ROOT, env=dict(E, MERO_SECRETS=SEC + "2"), capture_output=True, text=True); z = json.loads(r.stdout.strip().split("\n")[-1]) if r.stdout.strip() else r.stderr
    ok("a trouble is written once a day, the week once a week", z[:4] == [["disk", "_week"], [], ["disk"], ["disk", "_week"]] and "जम्मा प्रयोगकर्ता" in z[5], z)
    # what friends answer: feelings, comments, what is new
    X, Y, Z = [call("POST", "/api/signup", {"email": e, "name": n, "password": "abc12345", "listed": True})[1] for e, n in (("t1@x.np", "अनु"), ("t2@x.np", "बिनु"), ("t3@x.np", "चमेली"))]; c = lambda m, u, w, b=None: call(m, u, b, w["token"]); uid = lambda w: w["user"]["id"]
    c("POST", "/api/friends/request", X, {"user_id": uid(Y)}); c("POST", "/api/friends/respond", Y, {"id": c("GET", "/api/friends", Y)[1]["incoming"][0]["friendship_id"], "accept": True}); ok("an accepted request is news to the one who asked", [(r["k"], r["name"]) for r in c("GET", "/api/news", X)[1]["rows"]] == [("friend", "बिनु")] and not c("GET", "/api/news", Y)[1]["rows"])
    since = c("GET", "/api/feed", Y)[1]["now"] - 1; c("POST", "/api/posts/sync", X, {"local_id": "n1", "title": "खोला", "content": "पानी सफा", "visibility": "friends", "date": "2026-12-31"}); PP = c("GET", "/api/feed", Y)[1]["posts"][0]["id"]; u_ = c("POST", "/api/feed/pulse", Y, {"ids": [], "since": since})[1]; ok("a new page is told while the feed is open", u_["fresh"] == 1, u_)
    ok("a feeling, changed, counted once", c("POST", "/api/posts/react", Y, {"post_id": PP, "kind": "clap"})[1]["kinds"] == {"clap": 1} and c("POST", "/api/posts/react", Y, {"post_id": PP, "kind": "laugh"})[1] == {"likes": 1, "kinds": {"laugh": 1}, "mine": "laugh", "comments": 0, "views": 0}); ok("a made-up feeling is none", c("POST", "/api/posts/react", Y, {"post_id": PP, "kind": "xx"})[0] == 400); ok("a stranger can neither feel nor speak", c("POST", "/api/posts/react", Z, {"post_id": PP, "kind": "love"})[0] == 404 and c("POST", "/api/posts/comment", Z, {"post_id": PP, "body": "a"})[0] == 404)
    ok("who felt what", [(r["name"], r["kind"]) for r in c("GET", f"/api/posts/reactions?post_id={PP}", X)[1]["people"]] == [("बिनु", "laugh")]); ok("an older app still likes and unlikes", c("POST", "/api/posts/like", X, {"post_id": PP})[1] == {"liked": True, "likes": 2} and c("POST", "/api/posts/like", X, {"post_id": PP})[1]["likes"] == 1)
    k = c("POST", "/api/posts/comment", Y, {"post_id": PP, "body": "राम्रो छ"})[1]["comments"][0]; k2 = c("POST", "/api/posts/comment", X, {"post_id": PP, "body": "धन्यवाद", "reply_to": k["id"]})[1]["comments"][1]; ok("a comment and the answer to it", k["mine"] and k2["to"] == {"name": "बिनु", "body": "राम्रो छ"}, k2)
    e_ = c("POST", "/api/posts/comment/edit", Y, {"id": k["id"], "body": "धेरै राम्रो छ"})[1]["comments"][0]; ok("corrected, and said so", e_["body"] == "धेरै राम्रो छ" and e_["edited"]); ok("only one's own", c("POST", "/api/posts/comment/edit", X, {"id": k["id"], "body": "x"})[0] == 404)
    f_ = c("GET", "/api/feed", Y)[1]["posts"][0]; ok("the feed shows feelings and the last comment", f_["react"] == "laugh" and f_["kinds"] == {"laugh": 1} and f_["comments"] == 2 and f_["last"] == {"name": "अनु", "body": "धन्यवाद"}, f_); u_ = c("POST", "/api/feed/pulse", X, {"ids": [PP, 999999]})[1]; ok("numbers come by themselves, a lost page is told", u_["posts"][str(PP)]["comments"] == 2 and u_["gone"] == [999999], u_)
    c("POST", "/api/feed/pulse", Y, {"ids": [PP], "seen": [PP]}); c("POST", "/api/feed/pulse", X, {"seen": [PP]}); ok("each reader is counted once, the writer not", c("POST", "/api/feed/pulse", Y, {"ids": [PP], "seen": [PP]})[1]["posts"][str(PP)]["views"] == 1 and c("GET", "/api/posts/counts", X)[1]["posts"]["n1"]["views"] == 1); c("POST", "/api/feed/pulse", Z, {"seen": [PP]}); ok("who may not see it is no reader", c("GET", "/api/posts/counts", X)[1]["posts"]["n1"]["views"] == 1)
    b_ = c("GET", "/api/news/brief?since=1&say=ne", X)[1]; ok("words for the phone: who and what kind, never what was written", b_["title"] == "३ नयाँ सूचना" and len(b_["lines"]) == 3 and "बिनुले तपाईंको पानामा 😄 दिनुभयो" in b_["lines"] and "राम्रो" not in json.dumps(b_, ensure_ascii=False), b_)
    w_ = c("GET", "/api/news", X)[1]; ok("the owner sees who did what", [r["k"] for r in w_["rows"]] == ["comment", "react", "friend"] and w_["n"] == 3 and w_["rows"][0]["what"] == "धेरै राम्रो छ", w_); ok("the one who was answered too", [r["k"] for r in c("GET", "/api/news", Y)[1]["rows"]] == ["reply"]); c("POST", "/api/news/seen", X, {}); ok("seen is seen", c("GET", "/api/news", X)[1]["n"] == 0); ok("one page by itself", len(c("GET", f"/api/posts/one?id={PP}", Y)[1]["posts"]) == 1 and c("GET", f"/api/posts/one?id={PP}", Z)[0] == 404)
    c("POST", "/api/messages", Y, {"to": uid(X), "body": "गोप्य कुरा"}); b_ = c("GET", "/api/news/brief?since=1", X)[1]; ok("a message is news too, its words are not", b_["rows"][0]["k"] == "msg" and b_["msgs"] == 1 and "गोप्य" not in json.dumps(b_, ensure_ascii=False), b_); ok("nothing twice", not c("GET", f"/api/news/brief?since={b_['now']}", X)[1]["rows"])
    c("POST", "/api/block", X, {"id": uid(Y)}); ok("blocked: his feelings and words go from the numbers and the news", c("POST", "/api/feed/pulse", X, {"ids": [PP]})[1]["posts"][str(PP)] == {"likes": 0, "kinds": {}, "mine": "", "comments": 1, "views": 1, "last": {"name": "अनु", "body": "धन्यवाद"}} and not c("GET", "/api/news", X)[1]["rows"])
    # the daily copy, locked on the phone, and who might be known
    import urllib.request as UR
    def raw(m, u, w, b=None):
        q_ = UR.Request("http://127.0.0.1:%d" % PORT + u, data=b, method=m, headers={"Authorization": "Bearer " + w["token"], "Content-Type": "application/octet-stream"})
        try:
            with UR.urlopen(q_, timeout=20) as r_: return r_.status, json.loads(r_.read())
        except UR.HTTPError as e2: return e2.code, json.loads(e2.read())
    A_, B_, C_, D_ = [call("POST", "/api/signup", {"email": e, "name": n, "password": "abc12345", "listed": True})[1] for e, n in (("k1@x.np", "कमला"), ("k2@x.np", "खगेन्द्र"), ("k3@x.np", "गीता"), ("k4@x.np", "घनश्याम"))]; c = lambda m, u, w, b=None: call(m, u, b, w["token"]); k_, f_ = "ab12cd34ef56", "0" * 31 + "1"
    ok("only what is locked is taken", raw("POST", f"/api/backup/file?k={k_}&name={f_}", A_, b"plain photo")[0] == 400 and raw("POST", f"/api/backup/file?k=../../x&name={f_}", A_, b"MDF1x")[0] == 400 and raw("POST", f"/api/backup/file?k={k_}&name=../a", A_, b"MDF1x")[0] == 400)
    raw("POST", f"/api/backup/file?k={k_}&name={f_}", A_, b"MDF1locked"); raw("POST", "/api/backup?entries=3", A_, b"MDB1.a.b.c"); l_ = c("GET", f"/api/backup/files?k={k_}", A_)[1]; ok("a photo travels once and comes back the same", l_["names"] == [f_] and __import__("base64").b64decode(c("GET", f"/api/backup/file?k={k_}&name={f_}", A_)[1]["data"]) == b"MDF1locked", l_)
    ok("nobody reaches another's copy", c("GET", f"/api/backup/files?k={k_}", B_)[1]["names"] == [] and c("GET", f"/api/backup/file?k={k_}&name={f_}", B_)[0] == 404); ok("what was taken out rests a month", c("POST", "/api/backup/tidy", A_, {"k": k_, "gone": [f_]})[1]["gone"] == 0)
    D("settings", {"members": "open"}); s_ = G("keep"); ok("the keeper counts, no more", s_["all"] >= 1 and s_["day"] >= 1 and s_["files_b"] >= 10 and set(s_) == {"all", "day", "week", "b", "people", "files_b"}, s_)
    fr = lambda a, b: ((c("POST", "/api/friends/request", a, {"user_id": b["user"]["id"]})), c("POST", "/api/friends/respond", b, {"id": c("GET", "/api/friends", b)[1]["incoming"][0]["friendship_id"], "accept": True})); fr(A_, B_); fr(B_, C_); l_ = c("GET", "/api/users", A_)[1]
    ok("a friend of a friend comes first, with the reason", l_["users"][0]["name"] == "गीता" and l_["users"][0]["mutual"] == 1 and l_["users"][0]["why"] == "mutual" and l_["users"][-1]["relation"] == "friends" and l_["all"] >= 3, l_["users"][:3])
    c("POST", "/api/listed", D_, {"on": False}); ok("who does not want to be found is not", "घनश्याम" not in json.dumps(c("GET", "/api/users", A_)[1], ensure_ascii=False))
    c("POST", "/api/messages", B_, {"to": A_["user"]["id"], "body": "नमस्ते"}); h_ = c("GET", "/api/chats", A_)[1]["chats"]; ok("the list of talks", [(x["name"], x["last"], x["unread"], x["mine"]) for x in h_] == [("खगेन्द्र", "नमस्ते", 1, False)], h_); c("GET", f"/api/messages?with={B_['user']['id']}", A_); ok("seen is told to the writer", c("GET", f"/api/messages?with={A_['user']['id']}", B_)[1]["messages"][0]["seen"] is True)
    D("settings", {"members": "closed"}); c("POST", "/api/account/delete", A_, {"password": "abc12345"}); ok("with the account its copy goes", G("keep")["files_b"] == 0)
    # half a photo is no photo
    H_ = call("POST", "/api/signup", {"email": "h1@x.np", "name": "ठाकुर", "password": "abc12345", "listed": True})[1]; po = {"local_id": "h", "title": "फोटो", "content": "x", "visibility": "friends", "date": "2026-12-31", "media_keys": ["k1"]}; call("POST", "/api/posts/sync", po, H_["token"]); J_ = b"\xff\xd8\xff\xe0" + b"a" * 9000
    def cut_(b, said):
        k = __import__("socket").create_connection(("127.0.0.1", PORT), 10); k.sendall((f"POST /api/posts/media?local_id=h&key=k1&pos=0 HTTP/1.1\r\nHost: x\r\nAuthorization: Bearer {H_['token']}\r\nContent-Type: image/jpeg\r\nContent-Length: {said}\r\n\r\n").encode() + b); k.shutdown(1); r_ = k.recv(200); k.close(); return r_
    r_ = cut_(J_, 20000); ok("a photo that did not come whole is not kept", b" 400 " in r_ and call("POST", "/api/posts/sync", po, H_["token"])[1]["have"] == [], r_); cut_(J_, len(J_)); ok("one kept in half before is asked for again", call("POST", "/api/posts/sync", po, H_["token"])[1]["have"] == []); cut_(J_ + b"\xff\xd9", len(J_) + 2); ok("whole: kept once", call("POST", "/api/posts/sync", po, H_["token"])[1]["have"] == ["k1"])
    # photos, voices and feelings in a talk; a person's page; where one is, for a while
    A_, B_, C_ = [call("POST", "/api/signup", {"email": e, "name": n, "password": "abc12345", "listed": True})[1] for e, n in (("l1@x.np", "ज्योति"), ("l2@x.np", "झलक"), ("l3@x.np", "टीका"))]; i_ = lambda w: w["user"]["id"]; fr(A_, B_)
    def send(w, to, mime, b, secs=0):
        q_ = UR.Request("http://127.0.0.1:%d/api/messages/media?to=%d&secs=%d" % (PORT, to, secs), data=b, method="POST", headers={"Authorization": "Bearer " + w["token"], "Content-Type": mime})
        try:
            with UR.urlopen(q_, timeout=20) as r_: return r_.status, json.loads(r_.read())
        except UR.HTTPError as e2: return e2.code, {}
    def get(w, m_):
        try:
            with UR.urlopen("http://127.0.0.1:%d/api/media/m%d?t=%s" % (PORT, m_, w["token"]), timeout=20) as r_: return r_.status, r_.read()
        except UR.HTTPError as e2: return e2.code, b""
    s_, m_ = send(A_, i_(B_), "image/jpeg", b"JPEGphoto"); m_ = m_["messages"][-1]; ok("a photo in a talk", s_ == 200 and m_["kind"] == "photo" and get(B_, m_["id"]) == (200, b"JPEGphoto")); ok("a stranger sees neither photo nor talk", get(C_, m_["id"])[0] == 404 and send(C_, i_(B_), "image/jpeg", b"x")[0] == 403 and send(A_, i_(B_), "text/html", b"<b>")[0] == 415)
    ok("a voice, with its length", send(A_, i_(B_), "audio/webm", b"WEBM", 7)[1]["messages"][-1]["secs"] == 7 and c("GET", "/api/chats", B_)[1]["chats"][0]["kind"] == "voice"); ok("a feeling on a message", c("POST", "/api/messages/feel", B_, {"id": m_["id"], "kind": "love"})[1]["messages"][0]["feel"] == {"mine": "love"} and c("GET", f"/api/messages?with={i_(B_)}", A_)[1]["messages"][0]["feel"] == {"other": "love"} and c("POST", "/api/messages/feel", C_, {"id": m_["id"], "kind": "love"})[0] == 404)
    ok("only the writer takes it back, then it is gone for both", c("POST", "/api/messages/unsend", B_, {"id": m_["id"]})[0] == 404 and len(c("POST", "/api/messages/unsend", A_, {"id": m_["id"]})[1]["messages"]) == 1 and get(B_, m_["id"])[0] == 404)
    fr(B_, C_); p_ = c("GET", f"/api/person?id={i_(C_)}", A_)[1]; ok("a person's page: who is known to both, no e-mail, no birthday for strangers", p_["relation"] == "none" and [x["name"] for x in p_["both"]] == ["झलक"] and p_["friends"] is None and "l3@x.np" not in json.dumps(p_) and "email" not in p_, p_)
    ok("a place is shown only to friends, for a set time", c("POST", "/api/live/start", A_, {"minutes": 60, "to": [i_(C_)]})[0] == 400 and c("POST", "/api/live/start", A_, {"minutes": 99999, "to": [i_(B_)]})[0] == 400); v_ = c("POST", "/api/live/start", A_, {"minutes": 15, "to": [i_(B_), i_(C_)]})[1]; ok("the one who shows sees to whom", [x["name"] for x in v_["mine"]["to"]] == ["झलक"] and 800 < v_["mine"]["until"] - v_["now"] <= 901, v_)
    ok("a new place takes the seat of the last", c("POST", "/api/live/at", A_, {"lat": 27.7, "lon": 85.3, "acc": 12})[1]["on"] and c("POST", "/api/live/at", A_, {"lat": 27.71, "lon": 85.31, "acc": 9})[1]["on"] and c("POST", "/api/live/at", A_, {"lat": 999, "lon": 1})[0] == 400); o_ = c("GET", "/api/live", B_)[1]["others"]; ok("the friend sees it, the stranger does not", len(o_) == 1 and abs(o_[0]["lat"] - 27.71) < 1e-6 and o_[0]["acc"] == 9 and not c("GET", "/api/live", C_)[1]["others"], o_); ok("it is news, without the place", any(x["k"] == "live" for x in c("GET", "/api/news/brief?since=1", B_)[1]["rows"]) and "27.7" not in json.dumps(c("GET", "/api/news/brief?since=1&say=ne", B_)[1]))
    c("POST", "/api/live/stop", A_); ok("stopped: nothing is left", not c("GET", "/api/live", B_)[1]["others"] and c("POST", "/api/live/at", A_, {"lat": 27.7, "lon": 85.3})[1] == {"on": False, "until": 0}); c("POST", "/api/live/start", A_, {"minutes": 15, "to": [i_(B_)]}); c("POST", "/api/live/at", A_, {"lat": 27.7, "lon": 85.3}); c("POST", "/api/block", A_, {"id": i_(B_)}); ok("blocked: not seen any more", not c("GET", "/api/live", B_)[1]["others"] and c("GET", f"/api/person?id={i_(A_)}", B_)[0] == 404)
    # friends, blocks, reports, and an account made by the keeper
    X, Y, Z = [call("POST", "/api/signup", {"email": e, "name": n, "password": "abc12345", "listed": True})[1] for e, n in (("x1@x.np", "अनिता"), ("y1@x.np", "विकास"), ("z1@x.np", "छिरिङ"))]; c = lambda m, u, w, b=None: call(m, u, b, w["token"]); D("settings", {"members": "open"})
    ok("new people are found at once, without e-mail", {"विकास", "छिरिङ"} <= {u["name"] for u in c("GET", "/api/users", X)[1]["users"]} and "y1@x.np" not in json.dumps(c("GET", "/api/users", X)[1])); c("POST", "/api/friends/request", X, {"user_id": Y["user"]["id"]}); i = c("GET", "/api/friends", Y)[1]["incoming"][0]
    c("POST", "/api/posts/sync", Y, {"local_id": "p1", "title": "डाँडा", "content": "घाम झुल्कियो", "visibility": "friends", "date": "2026-12-30"}); ok("not yet a friend: not seen", not c("GET", "/api/feed", X)[1]["posts"]); c("POST", "/api/friends/respond", Y, {"id": i["friendship_id"], "accept": True}); p = c("GET", f"/api/feed?who={Y['user']['id']}", X)[1]["posts"]; ok("accepted: the page is in the feed", len(p) == 1 and p[0]["title"] == "डाँडा" and p[0]["uid"] == Y["user"]["id"], p); ok("one person's pages only", not c("GET", f"/api/feed?who={Z['user']['id']}", X)[1]["posts"])
    ok("a stranger cannot report what he cannot see", c("POST", "/api/report", Z, {"kind": "post", "ref": p[0]["id"], "reason": "spam"})[0] == 404); ok("a report needs a reason", c("POST", "/api/report", X, {"kind": "post", "ref": p[0]["id"]})[0] == 400); s_, r = c("POST", "/api/report", X, {"kind": "post", "ref": p[0]["id"], "reason": "abuse", "note": "हेर्नुहोस्"}); c("POST", "/api/report", X, {"kind": "post", "ref": p[0]["id"], "reason": "abuse"}); R_ = G("reports"); ok("it reaches the keeper once, with the words that were reported", s_ == 200 and R_["n"] == 1 and "घाम" in R_["rows"][0]["words"] and R_["rows"][0]["by"] == "अनिता" and G("todo")["auto"]["report"] == 0, R_)
    ok("the keeper takes it away", D("report", {"id": R_["rows"][0]["id"], "act": "remove"})[1]["n"] == 0 and not c("GET", "/api/feed", X)[1]["posts"]); c("POST", "/api/posts/sync", Y, {"local_id": "p2", "title": "सार्वजनिक", "content": "क", "visibility": "public", "date": "2026-12-30"}); q_ = c("GET", "/api/feed", Z)[1]["posts"][0]; c("POST", "/api/posts/comment", Z, {"post_id": q_["id"], "body": "नमस्ते"}); ok("a comment is seen", len(c("GET", f"/api/posts/comments?post_id={q_['id']}", X)[1]["comments"]) == 1)
    c("POST", "/api/block", X, {"id": Z["user"]["id"]}); ok("blocked: neither the comment nor the name", not c("GET", f"/api/posts/comments?post_id={q_['id']}", X)[1]["comments"] and "छिरिङ" not in json.dumps(c("GET", "/api/users", X)[1], ensure_ascii=False) and "अनिता" not in json.dumps(c("GET", "/api/users", Z)[1], ensure_ascii=False)); ok("and no request passes", c("POST", "/api/friends/request", Z, {"user_id": X["user"]["id"]})[0] == 404 and c("POST", "/api/friends/request", Z, {"code": X["user"]["code"]})[0] == 404)
    c("POST", "/api/block", X, {"id": Y["user"]["id"]}); ok("a blocked friend is no friend, his public page is gone too", not c("GET", "/api/friends", X)[1]["friends"] and not c("GET", "/api/feed", X)[1]["posts"] and c("POST", "/api/messages", Y, {"to": X["user"]["id"], "body": "a"})[0] == 403); c("POST", "/api/unblock", X, {"id": Y["user"]["id"]}); ok("and can be let in again", len(c("GET", "/api/blocked", X)[1]["users"]) == 1 and c("GET", "/api/feed", X)[1]["posts"]); c("POST", "/api/listed", Y, {"on": False}); ok("off the list when one wants", "विकास" not in json.dumps(c("GET", "/api/users", X)[1], ensure_ascii=False))
    c("POST", "/api/report", X, {"kind": "user", "id": Z["user"]["id"], "reason": "fake"}); D("report", {"id": G("reports")["rows"][0]["id"], "act": "block"}); ok("a reported person can be stopped", c("GET", "/api/me", Z)[0] == 401)
    s_, k = D("make", {"name": "हजुरआमा", "email": "Aama@x.np"}); ok("the keeper makes an account", s_ == 200 and len(k["password"]) == 10 and call("POST", "/api/login", {"email": "aama@x.np", "password": k["password"]})[0] == 200, k); ok("not twice, and not listed unasked", D("make", {"name": "हजुरआमा", "email": "aama@x.np"})[0] == 409 and "हजुरआमा" not in json.dumps(c("GET", "/api/users", X)[1], ensure_ascii=False)); ok("the password is in no log", k["password"] not in json.dumps(G("log"), ensure_ascii=False))
    # the lock of the diary, by email (the test server writes the code to its log)
    ok("a code for the lock only with an account", call("POST", "/api/lock/code", {})[0] == 401); s, c = call("POST", "/api/lock/code", {}, V["token"]); ok("sent, and where to", s == 200 and c["to"] == "ma…@x.np", c); ok("not twice in a minute", call("POST", "/api/lock/code", {}, V["token"])[0] == 429)
    ok("guessing the code is stopped", [call("POST", "/api/lock/check", {"code": "00000x"}, V["token"])[0] for _ in range(6)] == [400] * 5 + [429])
    ok("what was done is written down", {"खाता मेटाइयो", "प्रवेश"} <= {r["what"] for r in G("log")["rows"]}); ok("no answer broke", G("server")["bad"] == 0, G("server")); D("logout", {}); ok("after leaving, the key is dead", call("GET", "/api/admin/users", t=K)[0] == 401)
    ok("guessing is stopped", [call("POST", "/api/admin/login", {"password": "x"})[0] for _ in range(7)][-1] == 429 and call("POST", "/api/admin/login", {"password": "raamro-pass"})[0] == 429)
finally: P.terminate(); out = P.communicate()[0].decode("utf-8", "replace")
CODE = re.findall(r"कोड: (\d{6})", out)
ok("the code was only in the log", len(CODE) >= 1); ok("nothing went wrong inside", "Traceback" not in out and "[db]" not in out, out[-900:]); print(f"\n{good} passed, {bad} failed"); sys.exit(bool(bad))
