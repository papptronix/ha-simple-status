"""docs/hero.png: the demo's made-up home at three moments. Run: npm run build && python docs/make_pictures.py"""
import base64
import subprocess
from pathlib import Path

from playwright.sync_api import sync_playwright

HERE = Path(__file__).parent
SHOTS = [("B", "What needs you, and one button", None), ("A", "Touch a word: the button is its control", "climate.home"), ("D", "Danger comes first", None)]
server = subprocess.Popen(["node", "demo/serve.mjs"], stdout=subprocess.PIPE, cwd=HERE.parent)
server.stdout.readline()
try:
    with sync_playwright() as p:
        b = p.chromium.launch()
        pics = []
        for moment, words, touch in SHOTS:
            pg = b.new_page(viewport={"width": 390, "height": 740}, device_scale_factor=2)
            pg.goto(f"http://127.0.0.1:8097/demo/?s={moment}&bare=1&height=600px")
            pg.wait_for_selector("simple-status-card h1")
            pg.wait_for_timeout(1200)
            if touch:
                pg.locator(f"simple-status-card [data-k='{touch}']").click()
                pg.wait_for_timeout(600)
            pics.append((base64.b64encode(pg.locator("simple-status-card").screenshot()).decode(), words))
        pg = b.new_page(viewport={"width": 1320, "height": 716}, device_scale_factor=1.5)
        pg.set_content("<style>body{margin:0;display:flex;justify-content:center;gap:44px;padding:24px 0;background:transparent;font:22px -apple-system,sans-serif;color:#8a8f98;text-align:center}"
                       "img{display:block;width:380px;border-radius:44px;border:1px solid #8886;margin-bottom:18px}</style>"
                       + "".join(f"<div><img src='data:image/png;base64,{i}'>{w}</div>" for i, w in pics))
        pg.wait_for_timeout(300)
        pg.screenshot(path=str(HERE / "hero.png"), omit_background=True)
        b.close()
finally:
    server.kill()
print("made", HERE / "hero.png")
