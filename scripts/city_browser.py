"""Serve a packaged build under its Pages prefix for browser evidence."""
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / ".evidence"
FLAGS = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]


@contextmanager
def campaign_browser(root=None, **options):
    root = Path(root or os.environ.get("SECLUSION_PACKAGE_ROOT", ROOT)).resolve()
    OUT.mkdir(exist_ok=True)
    class Quiet(SimpleHTTPRequestHandler):
        def log_message(self, *args):
            pass
    with TemporaryDirectory() as tmp, sync_playwright() as pw:
        (Path(tmp) / "Seclusion").symlink_to(root, target_is_directory=True)
        handler = partial(Quiet, directory=tmp)
        with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
            thread = Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                browser = pw.chromium.launch(args=FLAGS)
                context = browser.new_context(**options)
                page = context.new_page()
                errors = []
                prefix = f"http://127.0.0.1:{server.server_port}/Seclusion/"
                def local(route):
                    if route.request.url.startswith(prefix):
                        route.continue_()
                    else:
                        errors.append(route.request.url)
                        route.abort()
                context.route("**/*", local)
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
                yield page, prefix
                assert not errors, errors
                context.close()
                browser.close()
            finally:
                server.shutdown()
                thread.join()
