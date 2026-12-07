from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
import os


ROOT = Path(__file__).resolve().parent
PUBLIC_FILES = {"/contact-app.html", "/style.css", "/scriptIdeal.js", "/hero.svg"}


class PreviewHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def do_GET(self):
        self.serve_public_file(super().do_GET)

    def do_HEAD(self):
        self.serve_public_file(super().do_HEAD)

    def serve_public_file(self, handler):
        path = urlsplit(self.path).path
        if path == "/":
            self.path = "/contact-app.html"
        elif path not in PUBLIC_FILES:
            self.send_error(404, "File not found")
            return
        handler()


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "3000"))
    ThreadingHTTPServer(("0.0.0.0", port), PreviewHandler).serve_forever()
