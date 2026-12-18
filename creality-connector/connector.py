"""PrintLab Pro's own narrow server-to-server connector to its K2 SE engine.
No authentication credentials, Origin spoofing, printer connection, storage, or configurable upstream.
"""
import json, os, re, threading, time, http.client
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit, parse_qsl, urlencode

HOST = "estudi-3d-k2-se-slicer.onrender.com"
ORIGIN = "https://printlab-pro-3d.onrender.com"
MATERIALS = {"PLA", "PETG", "PLA_SOLID", "PETG_SOLID"}
MAX_STL = 30000084
MAX_OUTPUT = 30 * 1024 * 1024
HEX = r"[a-f0-9]{64}"
SLOTS = threading.BoundedSemaphore(4)

def route(method, target):
    """Return sanitized upstream target, byte cap, and response kind."""
    p = urlsplit(target)
    if p.scheme or p.netloc or p.fragment:
        raise ValueError("Invalid path")
    path = p.path
    pairs = parse_qsl(p.query, keep_blank_values=True, max_num_fields=4)
    q = dict(pairs)
    if len(pairs) != len(q):
        raise ValueError("Duplicate parameter")
    if method == "GET" and not q:
        if path == "/health" or re.fullmatch(r"/jobs/" + HEX, path):
            return path, 0, "json"
        if re.fullmatch(r"/jobs/" + HEX + r"/file", path):
            return path, 0, "binary"
    if method == "POST":
        if path in {"/slice", "/jobs"} and set(q) == {"material", "support"}:
            if q["material"] not in MATERIALS or q["support"] not in {"0","1"}:
                raise ValueError("Invalid material or supports")
            return path + "?" + urlencode(q), MAX_STL, "binary" if path == "/slice" else "json"
        if re.fullmatch(r"/uploads/" + HEX + r"/init", path) and set(q) == {"size", "sha", "material", "support"}:
            if not (q["size"].isdigit() and 84 <= int(q["size"]) <= MAX_STL and re.fullmatch(HEX, q["sha"]) and q["material"] in MATERIALS and q["support"] in {"0", "1"}):
                raise ValueError("Invalid upload")
            return path + "?" + urlencode(q), 0, "json"
        if not q and re.fullmatch(r"/uploads/" + HEX + r"/[0-9]{1,3}", path):
            return path, 1024 * 1024, "json"
        if not q and re.fullmatch(r"/uploads/" + HEX + r"/commit", path):
            return path, 0, "json"
    raise ValueError("Route not available")

class Handler(BaseHTTPRequestHandler):
    server_version = "PrintLabConnector/1.0"
    def cors(self):
        if self.headers.get("Origin") == ORIGIN:
            self.send_header("Access-Control-Allow-Origin", ORIGIN)
            self.send_header("Vary", "Origin")
    def reply(self, status, data, typ):
        self.send_response(status)
        self.cors()
        self.send_header("Content-Type", typ)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        if data:
            self.wfile.write(data)
    def error(self, code, message):
        self.reply(code, json.dumps({"error":message}, ensure_ascii=False).encode(), "application/json; charset=utf-8")
    def do_OPTIONS(self):
        if self.headers.get("Origin") != ORIGIN:
            return self.error(403, "Origen no autoritzat.")
        method = self.headers.get("Access-Control-Request-Method", "")
        try: route(method, self.path)
        except ValueError: return self.error(404, "Ruta no disponible.")
        self.send_response(204)
        self.cors()
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Max-Age", "600")
        self.send_header("Content-Length", "0")
        self.end_headers()
    def do_GET(self):
        if self.path == "/healthz":
            return self.reply(200, b'{"ok":true,"service":"printlab-creality-connector"}', "application/json")
        self.forward("GET")
    def do_POST(self): self.forward("POST")
    def forward(self, method):
        # Health is public and contains engine metadata only. Every operation requires PrintLab's browser origin.
        if self.headers.get("Origin") != ORIGIN and not (method == "GET" and self.path == "/health" and self.headers.get("Origin") is None):
            return self.error(403, "Origen no autoritzat.")
        try: target, cap, kind = route(method, self.path)
        except ValueError: return self.error(404, "Ruta o paràmetres no disponibles.")
        if self.headers.get("Transfer-Encoding"):
            return self.error(400, "Transferència no compatible.")
        try: length = int(self.headers.get("Content-Length", "0"))
        except ValueError: return self.error(400, "Longitud no vàlida.")
        if length < 0 or length > cap:
            return self.error(413, "Fitxer massa gran.")
        if method == "POST" and self.headers.get("Content-Type","").split(";")[0] != "application/octet-stream":
            return self.error(415, "Format de transferència no compatible.")
        if not SLOTS.acquire(blocking=False):
            return self.error(429, "Connector ocupat. Torna-ho a provar.")
        conn = None
        try:
            self.connection.settimeout(45)
            data = self.rfile.read(length) if length else b""
            if len(data) != length:
                return self.error(400, "Transferència incompleta.")
            # This is a regular service-to-service HTTPS request, not a forged browser Origin.
            conn = http.client.HTTPSConnection(HOST, timeout=160 if target.startswith("/slice?") else 125)
            headers = {"Accept":"application/json, application/octet-stream", "User-Agent":"PrintLabCrealityConnector/1.0"}
            if method == "POST":
                headers["Content-Type"]="application/octet-stream"
                headers["Content-Length"]=str(length)
            conn.request(method, target, body=data if method == "POST" else None, headers=headers)
            res = conn.getresponse()
            body = res.read(MAX_OUTPUT + 1)
            if len(body) > MAX_OUTPUT:
                return self.error(502, "La resposta supera el límit de 30 MB.")
            if res.status < 200 or res.status >= 300:
                try:
                    detail=json.loads(body).get("error","")
                    if not isinstance(detail,str): detail=""
                except Exception: detail=""
                return self.error(res.status if 400 <= res.status < 600 else 502, detail[:400] or "El motor Creality no està disponible.")
            if kind == "json":
                try: json.loads(body)
                except Exception: return self.error(503, "El motor Creality està iniciant-se. Torna-ho a provar.")
                return self.reply(res.status, body, "application/json; charset=utf-8")
            if len(body)<1000 or body[:20].lstrip().startswith(b"<"):
                return self.error(502, "El motor no ha retornat G-code.")
            self.reply(res.status, body, "application/octet-stream")
        except (BrokenPipeError, ConnectionResetError):
            return
        except Exception as e:
            print("Engine request failed:", type(e).__name__, flush=True)
            try: self.error(503, "No hi ha connexió amb el motor Creality. Torna-ho a provar.")
            except OSError: pass
        finally:
            if conn: conn.close()
            SLOTS.release()
    def log_message(self, fmt, *args):
        # Never log job tokens or model bytes.
        print(self.command, urlsplit(self.path).path.split("/")[1:2], args[1] if len(args)>1 else "", flush=True)

if __name__ == "__main__":
    ThreadingHTTPServer(("0.0.0.0", int(os.environ.get("PORT","10000"))), Handler).serve_forever()
