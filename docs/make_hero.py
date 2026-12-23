"""docs/hero.gif, what the README opens with: a sentence, one tap, and all is well, on the demo's made-up home. hero.png is
its best moment, for where nothing moves. Run after a build: python docs/make_hero.py (needs ffmpeg and a Mac's Didot)"""
import subprocess
import tempfile
from pathlib import Path

from playwright.sync_api import sync_playwright

HERE = Path(__file__).parent
W, H = 1000, 690
PAGE = """html, body { margin: 0; height: 100%; overflow: hidden; background: radial-gradient(760px 520px at 50% 56%, #24263a 0, #0c0c12 64%, #060608 100%) !important; } nav { display: none !important; }
  .wrap { position: fixed; left: 60px; top: 132px; width: 880px; max-width: none !important; padding: 0 !important; } ha-card, simple-status-card { filter: drop-shadow(0 0 1px #ffffff40) drop-shadow(0 24px 50px #000a); }
  body > h1 { position: fixed; top: 34px; left: 0; right: 0; margin: 0; text-align: center; font: 400 50px/1.2 Didot, 'Bodoni 72', serif; letter-spacing: 1px; background: linear-gradient(#f9ebb8, #d8ad48 55%, #a8781f); -webkit-background-clip: text; color: transparent; }
  body > .dot { position: fixed; z-index: 10; width: 46px; height: 46px; margin: -23px; border-radius: 50%; pointer-events: none; background: #8f8f9a88; box-shadow: 0 0 0 2px #fff, 0 0 0 3px #0007, 0 4px 14px #0007; opacity: 0; }"""


def film(shoot, out, still, width=W):
    """shoot(frame): frame(ms, still=False) takes the page as it is and shows it that long."""
    with tempfile.TemporaryDirectory() as t:
        shots, best = [], [None]

        def frame(pg, ms, keep=False):
            f = f"{t}/{len(shots):04}.png"
            pg.screenshot(path=f, caret="initial")
            shots.append((f, ms))
            if keep:
                best[0] = f

        shoot(frame)
        Path(f"{t}/list").write_text("".join(f"file '{f}'\nduration {ms / 1000}\n" for f, ms in shots) + f"file '{shots[-1][0]}'\n")
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", f"{t}/list", "-vf", f"scale={width}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=200:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle", "-fps_mode", "vfr", str(out)], check=True)
        still.write_bytes(Path(best[0]).read_bytes())
        print("made", out, out.stat().st_size // 1024, "KB", len(shots), "frames")


def main():
    server = subprocess.Popen(["node", "demo/serve.mjs"], cwd=HERE.parent, stdout=subprocess.PIPE)
    server.stdout.readline()
    try:
        with sync_playwright() as p:
            b = p.webkit.launch()

            def shoot(frame):
                def page(moment):
                    pg = b.new_page(viewport={"width": W, "height": H}, device_scale_factor=1.6)
                    pg.goto(f"http://127.0.0.1:8097/demo/?s={moment}&bare=1&height=470px")
                    pg.wait_for_selector("simple-status-card h1")
                    pg.add_style_tag(content=PAGE)
                    pg.evaluate("document.body.insertAdjacentHTML('beforeend', '<h1>Your home in one sentence.</h1><div class=\\'dot\\'></div>')")
                    pg.wait_for_timeout(1200)
                    return pg

                def tap(pg, what, after=350):
                    r = pg.locator(what).first.bounding_box()
                    dot = "([x, y, o]) => { const d = document.querySelector('.dot'); d.style.left = x + 'px'; d.style.top = y + 'px'; d.style.opacity = o; }"
                    at = [r["x"] + r["width"] / 2, r["y"] + r["height"] / 2]
                    pg.evaluate(dot, [*at, 1])
                    frame(pg, 300)
                    pg.locator(what).first.click()
                    pg.wait_for_timeout(after)
                    pg.evaluate(dot, [*at, 0])

                pg = page("B")
                frame(pg, 2600, True)
                tap(pg, "simple-status-card button.go", 700)
                frame(pg, 800)
                tap(pg, "simple-status-card button.go", 900)
                frame(pg, 2300)
                pg = page("A")
                frame(pg, 1300)
                tap(pg, "simple-status-card [data-k='climate.home']", 600)
                frame(pg, 1000)
                tap(pg, "simple-status-card [data-act=more]", 250)
                frame(pg, 350)
                tap(pg, "simple-status-card [data-act=more]", 250)
                frame(pg, 1800)

            film(shoot, HERE / "hero.gif", HERE / "hero.png")
            b.close()
    finally:
        server.kill()


if __name__ == "__main__":
    main()
