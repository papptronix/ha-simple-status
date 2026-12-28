"""One browser and the demo's made-up home. Run: npm run build && pytest test_browser"""
import subprocess

import pytest
from playwright.sync_api import sync_playwright


@pytest.fixture(scope="session")
def browsers():
    server = subprocess.Popen(["node", "demo/serve.mjs"], stdout=subprocess.PIPE)
    server.stdout.readline()
    with sync_playwright() as p:
        yield {}, p
    server.kill()


FRESH = 48  # WebKit loads no page after its 63rd in one browser: each browser is replaced well before that
made = {}


@pytest.fixture
def page(browsers):
    open_, p = browsers
    pages = []
    for engine in [e for e in open_ if made.get(e, 0) >= FRESH]:  # (between tests: none of its pages is in use)
        open_.pop(engine).close()
        made[engine] = 0

    def make(moment="A", engine="chromium", width=390, height=780, own=False, look="timeline", **more):
        if engine not in open_:
            open_[engine] = getattr(p, engine).launch()
        made[engine] = made.get(engine, 0) + 1
        ctx = open_[engine].new_context(viewport={"width": width, "height": height}, has_touch=True, **more)
        pg = ctx.new_page()
        pg.set_default_timeout(5000)
        pg.problems = []
        pg.on("pageerror", lambda e: pg.problems.append(str(e)))
        pg.goto(f"http://127.0.0.1:8097/demo/?s={moment}&bare=1{'&own' if own else ''}&look={look}")
        pg.wait_for_selector("simple-status-card h1")
        pg.wait_for_timeout(600)  # a tap counts once the screen has held still
        pages.append((pg, ctx))
        return pg

    yield make
    for pg, ctx in pages:
        assert pg.problems == []
        ctx.close()
