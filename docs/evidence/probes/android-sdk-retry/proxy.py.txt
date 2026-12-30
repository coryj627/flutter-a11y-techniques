"""An HTTP proxy that breaks the first answers for the system image's file.

plan.json lists what happens to each request for that file, in order:
"short" (the first 200 MB, then the end, with no length given), "garbled"
(the right length, the last 1 MB zeros), "stall" (100 MB, then silence) and
"pass". Requests after the last entry pass. requests.txt records every request.
"""
import http.server, json, re, shutil, socketserver, sys, threading, time, urllib.request
from pathlib import Path

ROOT = Path(sys.argv[1])
IMAGE = re.compile(r"/sys-img/.*x86_64.*\.zip$")
MB = 1024 * 1024
lock, seen = threading.Lock(), [0]


def note(text):
    with lock, open(ROOT / "requests.txt", "a") as file:
        file.write(time.strftime("%H:%M:%S ") + text + "\n")


class Proxy(http.server.BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *_):
        pass

    def do_HEAD(self):
        self.answer(False)

    def do_GET(self):
        self.answer(True)

    def answer(self, body):
        url = self.path.replace("http://", "https://", 1)
        kind = "pass"
        if body and IMAGE.search(url):
            plan = json.loads((ROOT / "plan.json").read_text())
            with lock:
                kind = plan[seen[0]] if seen[0] < len(plan) else "pass"
                seen[0] += 1
        headers = {k: v for k, v in self.headers.items()
                   if k.lower() in ("range", "if-range", "if-modified-since", "user-agent", "accept")}
        request = urllib.request.Request(url, headers=headers, method="GET" if body else "HEAD")
        try:
            up = urllib.request.urlopen(request, timeout=60)
        except urllib.error.HTTPError as error:
            up = error
        length = int(up.headers.get("Content-Length") or 0)
        note(f"{self.command} {url} range={headers.get('Range')} -> {up.status} length={length} {kind}")
        self.send_response(up.status)
        for name in ("Content-Type", "Last-Modified", "ETag", "Content-Range", "Accept-Ranges"):
            if up.headers.get(name):
                self.send_header(name, up.headers[name])
        if length and kind != "short":
            self.send_header("Content-Length", str(length))
        self.send_header("Connection", "close")
        self.end_headers()
        self.close_connection = True
        if not body:
            return
        sent = 0
        while True:
            chunk = up.read(MB)
            if not chunk:
                break
            if kind == "garbled" and sent + len(chunk) > length - MB:
                chunk = bytes(len(chunk))
            self.wfile.write(chunk)
            sent += len(chunk)
            if kind == "short" and sent >= 200 * MB:
                break
            if kind == "stall" and sent >= 100 * MB:
                time.sleep(600)
                return
        note(f"  sent {sent}")


class Server(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True


Server(("127.0.0.1", 8099), Proxy).serve_forever()
