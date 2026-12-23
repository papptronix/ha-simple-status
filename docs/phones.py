"""Three phones fanned out, as at the top of the README. fan(browser, [left, middle, right], out): each a PNG of 390 x 790 points; the
strip above it, behind the camera, takes the colour of the picture's own top edge."""
import base64
import io

from PIL import Image

PAGE = """<!doctype html><html><head><meta charset="utf-8"><style>
  html, body { margin: 0; width: 1600px; height: 1180px; overflow: hidden; background: transparent; }
  .stage { position: relative; width: 1600px; height: 1180px; }
  .phone { position: absolute; top: 120px; width: 390px; height: 844px; padding: 14px; border-radius: 62px; background: linear-gradient(145deg, #3a3d44, #15171b);
           box-shadow: 0 40px 80px rgba(0,0,0,.45), inset 0 0 0 2px rgba(255,255,255,.08); }
  .screen { width: 390px; height: 844px; border-radius: 48px; overflow: hidden; }
  .phone img { display: block; width: 390px; height: 790px; margin-top: 54px; }
  .phone::after { content: ""; position: absolute; top: 26px; left: 50%; width: 110px; height: 30px; margin-left: -55px; border-radius: 20px; background: #000; }
  .l { left: 170px; transform: rotate(-9deg) translateY(40px); z-index: 1; }
  .m { left: 591px; transform: scale(1.06); z-index: 3; top: 95px; }
  .r { left: 1012px; transform: rotate(9deg) translateY(40px); z-index: 2; }
</style></head><body><div class="stage">PHONES</div></body></html>"""


def fan(browser, shots, out):
    phones = ""
    for side, png in zip("lmr", shots):
        r, g, b = Image.open(io.BytesIO(png)).convert("RGB").getpixel((4, 2))
        phones += f'<div class="phone {side}"><div class="screen" style="background:rgb({r},{g},{b})"><img src="data:image/png;base64,{base64.b64encode(png).decode()}"></div></div>'
    pg = browser.new_page(viewport={"width": 1600, "height": 1180})
    pg.set_content(PAGE.replace("PHONES", phones))
    pg.wait_for_timeout(500)
    pg.screenshot(path=str(out), omit_background=True)
    pg.close()
    Image.open(out).save(out, optimize=True)
    print("made", out)
