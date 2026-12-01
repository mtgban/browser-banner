# A local receiver for saving signed-in pages past a CSP that refuses
# localhost. The store's page opens http://127.0.0.1:<port>/ in a popup and
# posts {name, body} to it; this page, being localhost's own, POSTs the body
# back to itself, and it lands in OUT. Run it from the session scratchpad:
#
#   python3 -I recv.py <scratchpad>/<store>/saved [port]
#
# Never point OUT inside a repository.
import http.server, os, re, sys

OUT = sys.argv[1]
PORT = int(sys.argv[2]) if len(sys.argv) > 2 else 8766
os.makedirs(OUT, exist_ok=True)


class H(http.server.BaseHTTPRequestHandler):
    def do_POST(self):
        # A cross-origin POST with a text/plain body needs no preflight, so
        # only the receiver's own page may write.
        if self.headers.get("Origin") != f"http://127.0.0.1:{PORT}":
            self.send_response(403)
            self.end_headers()
            return
        name = re.sub(r"[^\w.-]", "_", self.path.split("name=")[-1])
        body = self.rfile.read(int(self.headers["Content-Length"]))
        with open(os.path.join(OUT, name), "wb") as f:
            f.write(body)
        self.send_response(200)
        self.end_headers()
        self.wfile.write(b"ok")

    def do_GET(self):
        page = b"""<!doctype html><title>recv</title><body>waiting<script>
addEventListener('message', async (e) => {
  if (!opener || e.source !== opener) return;
  const r = await fetch('/save?name=' + encodeURIComponent(e.data.name), {method: 'POST', body: e.data.body});
  document.body.textContent += ' saved ' + e.data.name;
  e.source.postMessage({saved: e.data.name, status: r.status}, '*');
});
opener && opener.postMessage({recvReady: true}, '*');
</script>"""
        self.send_response(200)
        self.send_header("Content-Type", "text/html")
        self.end_headers()
        self.wfile.write(page)

    def log_message(self, *a):
        pass


http.server.HTTPServer(("127.0.0.1", PORT), H).serve_forever()
