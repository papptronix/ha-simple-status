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

        def shot(moment, w, h, card, touch=None, bar=True, pick=None, drag=None, look="one-line", caret=None, then=None):
            pg = b.new_page(viewport={"width": w, "height": h}, device_scale_factor=2)
            pg.goto(f"http://127.0.0.1:8097/demo/?s={moment}&bare=1&own&look={look}&height={card}px")
            pg.wait_for_selector("simple-status-card h1")
            dark = moment in "ABDGMNQUVYZ"
            pg.wait_for_timeout(300)
            tint = pg.evaluate("getComputedStyle(document.querySelector('hui-view-background')).backgroundColor")  # (a page of the card's own: all of it is its paper)
            if bar:
                pg.evaluate("(h) => document.body.insertAdjacentHTML('afterbegin', h)", BAR % ("#fff6ee" if moment == "D" else "#cfcabf" if dark else "#55524b"))
            pg.add_style_tag(content=f"html,body{{background:{tint}!important}}.wrap{{padding:{'8px 16px' if bar else '14px 20px 0'}!important}}hui-view-container{{min-height:0!important}}")
            pg.wait_for_timeout(1000)
            if touch:
                pg.locator(f"simple-status-card [data-k='{touch}']").first.click()
                pg.wait_for_timeout(600)
            if pick is not None:  # one thing of a time out, as a finger found it and was lifted there
                pg.evaluate("(i) => { card._choose(card._events[i].key); }", pick)
                pg.wait_for_timeout(700)
            if drag is not None:  # the day, slid to this hour and let go there
                pg.evaluate("(at) => { const l = card.shadowRoot.querySelector('.line').getBoundingClientRect(); card._drag = 1; card._scrubTo(l.x + l.width * at, performance.now()); card._lift(); }", (drag - 6) / 24)
                pg.wait_for_timeout(900)
            if caret == "ring":  # where to tap
                pg.evaluate("""() => { const r = card.shadowRoot.querySelector('.more').getBoundingClientRect();
                    document.body.insertAdjacentHTML('beforeend', `<i style="position:fixed;left:${r.left}px;top:${r.top + 5 - 13}px;width:26px;height:26px;box-sizing:border-box;border:2px solid #e3b341;border-radius:50%"></i>`); }""")
            if caret == "open":  # all that was checked
                pg.locator("simple-status-card .more").first.click()
                pg.wait_for_timeout(700)
            if then:  # and one line of it touched
                pg.locator(f"simple-status-card .list [data-k='{then}']").first.click()
                pg.wait_for_timeout(700)
            png = pg.screenshot()
            pg.close()
            return png

        # The same moment in the four looks.
        four = [(name, base64.b64encode(shot("E", 390, 790, 700, look=look)).decode()) for look, name in (("one-line", "One line"), ("pages", "Pages"), ("one-thing", "One thing"), ("margin", "Margin"))]
        pg = b.new_page(viewport={"width": 1720, "height": 930}, device_scale_factor=1.2)
        pg.set_content("<style>body{margin:0;height:930px;display:flex;align-items:center;justify-content:center;gap:34px}figure{margin:0;text-align:center;font:500 26px -apple-system,system-ui,sans-serif;color:#8a7440}img{display:block;width:360px;border-radius:44px;border:10px solid #1d1f23;box-shadow:0 24px 50px #0005;margin-bottom:22px;background:#f5f1e8;padding-top:26px}</style>" + "".join(f'<figure><img src="data:image/png;base64,{png}">{name}</figure>' for name, png in four))
        pg.wait_for_timeout(500)
        pg.screenshot(path=str(HERE / "looks.png"), omit_background=True)
        pg.close()

        fan(b, [shot("A", 390, 790, 700, "climate.home"), shot("B", 390, 790, 700), shot("D", 390, 790, 700)], HERE / "screens.png")

        # What one sentence holds: a home with much in it, calm; the same with the caret tapped; and at bedtime with two loose ends and a silent sensor.
        fan(b, [shot("Y", 390, 790, 700, caret="ring"), shot("Y", 390, 790, 700, caret="open"), shot("Z", 390, 790, 700, caret="open")], HERE / "checked.png")

        # Why something did not happen: two lights, one of them touched, and two loose ends at bedtime.
        fan(b, [shot("U", 390, 790, 700, caret="open"), shot("U", 390, 790, 700, caret="open", then="didnt:on:lights:office"), shot("V", 390, 790, 700, caret="open")], HERE / "why.png")

        fan(b, [shot("F", 390, 790, 700), shot("E", 390, 790, 700), shot("H", 390, 790, 700)], HERE / "away.png")

        fan(b, [shot("M", 390, 790, 700), shot("M", 390, 790, 700, drag=18.5), shot("M", 390, 790, 700, drag=14.2)], HERE / "visits.png")

        # A package at the door: at rest, on the line with who brought it (its dot stands clear of now), and in another look.
        fan(b, [shot("Q", 390, 790, 700), shot("Q", 390, 790, 700, drag=20.1), shot("Q", 390, 790, 700, look="one-thing")], HERE / "package.png")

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
