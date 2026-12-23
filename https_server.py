#!/usr/bin/env python3
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os
import ssl

ROOT = Path(__file__).resolve().parent
CERT = ROOT / ".certs" / "diary.pem"
KEY = ROOT / ".certs" / "diary-key.pem"
if not CERT.is_file() or not KEY.is_file():
    raise SystemExit("HTTPS प्रमाणपत्र भेटिएन। पहिले bash https-local.sh चलाउनुहोस्।")

class LocalOnlyHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    # only the app itself: known file types, never settings, code, uploads, logs or hidden folders
    def _is_private_path(self):
        real = Path(self.translate_path(self.path)).resolve()
        if real == ROOT: return False
        if ROOT not in real.parents: return True
        parts = [p.lower() for p in real.relative_to(ROOT).parts]
        return parts[0] in {"uploads", "logs", "tests", "node_modules", "__pycache__"} or any(p.startswith(".") for p in parts) \
            or not parts[-1].endswith((".html", ".css", ".js", ".webmanifest", ".woff2", ".png", ".jpg", ".jpeg", ".webp", ".svg", ".ico"))

    def do_GET(self):
        if self._is_private_path():
            self.send_error(404)
            return
        super().do_GET()

    def do_HEAD(self):
        if self._is_private_path():
            self.send_error(404)
            return
        super().do_HEAD()

    def list_directory(self, path):
        self.send_error(403, "Directory listing is disabled")
        return None

host = os.environ.get("KABIJWE_LAN_IP", "127.0.0.1")
server = ThreadingHTTPServer((host, 8443), LocalOnlyHandler)
context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
context.minimum_version = ssl.TLSVersion.TLSv1_2
context.load_cert_chain(CERT, KEY)
server.socket = context.wrap_socket(server.socket, server_side=True)
print(f"Kabijwe Diary HTTPS: https://{host}:8443")
print("Private .certs/.git/.env paths are blocked; directory listing is disabled.")
print("Stop with Ctrl+C. Use only on a trusted private network.")
try:
    server.serve_forever()
except KeyboardInterrupt:
    print("\nHTTPS server stopped.")
finally:
    server.server_close()
