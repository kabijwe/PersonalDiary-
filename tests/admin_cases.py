"""The admin part of the server, against a real PostgreSQL. Needs an empty database:
   MERO_DB_HOST=… MERO_DB_PORT=… MERO_DB_USER=… MERO_DB_NAME=… python3 tests/admin_cases.py"""
import http.client, json, os, subprocess, sys, time
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PORT = 8793; good = bad = 0
E = dict(os.environ, MERO_PORT=str(PORT), MERO_HTTPS="0")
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
    ok("members are not a list for everyone", call("GET", "/api/users", t=T["token"])[1] == {"users": [], "more": False, "closed": True} and call("GET", "/api/users/search?q=%E0%A4%B0%E0%A5%80%E0%A4%A4%E0%A4%BE", t=T["token"])[1]["results"] == []); ok("a full e-mail or code still finds", len(call("GET", "/api/users/search?q=rita%40x.np", t=T["token"])[1]["results"]) == 1 and len(call("GET", "/api/users/search?q=" + U["user"]["code"], t=T["token"])[1]["results"]) == 1)
    D("settings", {"members": "open"}); ok("the keeper can open the list", len(call("GET", "/api/users", t=T["token"])[1]["users"]) >= 2); D("settings", {"members": "closed"})
    ok("own account: a wrong password deletes nothing", call("POST", "/api/account/delete", {"password": "nope"}, T["token"])[0] == 403 and call("GET", "/api/me", t=T["token"])[0] == 200); ok("the right one deletes it", call("POST", "/api/account/delete", {"password": "abc12345"}, T["token"])[0] == 200 and call("GET", "/api/me", t=T["token"])[0] == 401 and G("users?q=ram%40")["n"] == 0); ok("guessing there is stopped too", [call("POST", "/api/account/delete", {"password": "x"}, U["token"])[0] for _ in range(6)][-1] == 429)
    ok("the address is told, or that there is none", "url" in G("address") and G("overview")["kinds"], G("address"))
    ok("what was done is written down", {"खाता मेटाइयो", "प्रवेश"} <= {r["what"] for r in G("log")["rows"]}); ok("no answer broke", G("server")["bad"] == 0, G("server")); D("logout", {}); ok("after leaving, the key is dead", call("GET", "/api/admin/users", t=K)[0] == 401)
    ok("guessing is stopped", [call("POST", "/api/admin/login", {"password": "x"})[0] for _ in range(7)][-1] == 429 and call("POST", "/api/admin/login", {"password": "raamro-pass"})[0] == 429)
finally: P.terminate(); out = P.communicate()[0].decode("utf-8", "replace")
ok("nothing went wrong inside", "Traceback" not in out and "[db]" not in out, out[-900:]); print(f"\n{good} passed, {bad} failed"); sys.exit(bool(bad))
