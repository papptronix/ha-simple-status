"""The README's pictures, from the demo's made-up home. Run: npm run build && python docs/make_pictures.py"""
import base64
import subprocess
from pathlib import Path

from phones import fan
from playwright.sync_api import sync_playwright

HERE = Path(__file__).parent
BAR = """<div style="height:56px;display:flex;align-items:center;gap:14px;padding:0 18px;font:20px system-ui,sans-serif;color:%s"><i style="width:22px;height:3px;border-radius:2px;background:currentColor;box-shadow:0 -7px currentColor,0 7px currentColor"></i>Home</div>"""
server = subprocess.Popen(["node", "demo/serve.mjs"], stdout=subprocess.PIPE, cwd=HERE.parent)
server.stdout.readline()
try:
    with sync_playwright() as p:
        b = p.webkit.launch()

        def shot(moment, w, h, card, touch=None, bar=True, pick=None, drag=None):
            pg = b.new_page(viewport={"width": w, "height": h}, device_scale_factor=2)
            pg.goto(f"http://127.0.0.1:8097/demo/?s={moment}&bare=1&own&height={card}px")
            pg.wait_for_selector("simple-status-card h1")
            dark = moment in "ABDGMN"
            pg.wait_for_timeout(300)
            tint = pg.evaluate("getComputedStyle(document.querySelector('hui-view-background')).backgroundColor")  # (a page of the card's own: all of it is its paper)
            if bar:
                pg.evaluate("(h) => document.body.insertAdjacentHTML('afterbegin', h)", BAR % ("#fff6ee" if moment == "D" else "#cfcabf" if dark else "#55524b"))
            pg.add_style_tag(content=f"html,body{{background:{tint}!important}}.wrap{{padding:{'8px 16px' if bar else '14px 20px 0'}!important}}hui-view-container{{min-height:0!important}}")
            pg.wait_for_timeout(1000)
            if touch:
                pg.locator(f"simple-status-card [data-k='{touch}']").first.click()
                pg.wait_for_timeout(600)
            if pick is not None:
                e = pg.locator("simple-status-card .ev").nth(pick).bounding_box()
                pg.mouse.click(e["x"] + 17, e["y"] + 17)
                pg.wait_for_timeout(600)
            if drag is not None:  # a finger on the day line, dragged to this hour and lifted there
                l = pg.locator("simple-status-card .line").bounding_box()
                x = lambda hour: l["x"] + l["width"] * (hour - 6) / 24
                pg.mouse.move(x(drag - 1.5), l["y"] + 36)
                pg.mouse.down()
                pg.mouse.move(x(drag), l["y"] + 36, steps=5)
                pg.mouse.up()
                pg.wait_for_timeout(700)
            png = pg.screenshot()
            pg.close()
            return png

        fan(b, [shot("A", 390, 790, 700, "climate.home"), shot("B", 390, 790, 700), shot("D", 390, 790, 700)], HERE / "screens.png")

        fan(b, [shot("F", 390, 790, 700), shot("E", 390, 790, 700), shot("G", 390, 790, 700)], HERE / "away.png")

        fan(b, [shot("M", 390, 790, 700), shot("M", 390, 790, 700, drag=18.5), shot("M", 390, 790, 700, drag=14.2)], HERE / "visits.png")

        # What is timely: a bed that is on, its number touched, and what is usually switched on about now.
        fan(b, [shot("N", 390, 790, 700), shot("N", 390, 790, 700, "climate.sams_bed"), shot("O", 390, 790, 700)], HERE / "timely.png")

        # The same home on a foldable: open on its side, and closed.
        tag = lambda png, w, r: f'<img src="data:image/png;base64,{base64.b64encode(png).decode()}" style="width:{w}px;border-radius:{r}px;border:9px solid #1d1f23;box-shadow:0 0 0 1px #0004,0 26px 50px #0005;background:#121315">'
        wide, closed = shot("B", 951, 640, 600, "lock.back_door", bar=False), shot("E", 430, 640, 600, bar=False, pick=1)
        pg = b.new_page(viewport={"width": 1400, "height": 640}, device_scale_factor=1.5)
        pg.set_content(f"<style>body{{margin:0;height:640px;display:flex;align-items:center;justify-content:center;gap:46px;background:transparent}}</style>{tag(wide, 880, 40)}{tag(closed, 400, 40)}")
        pg.wait_for_timeout(500)
        pg.screenshot(path=str(HERE / "foldable.png"), omit_background=True)
        b.close()
finally:
    server.kill()
print("made", HERE / "foldable.png")
