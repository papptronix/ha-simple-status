"""The logo: icon.svg and logo.svg, and icon.png / logo@2x.png for the README. Run: python docs/brand/make_logo.py (needs a Mac's Didot)"""
from pathlib import Path

from playwright.sync_api import sync_playwright

HERE = Path(__file__).parent
ROOF = "M174,252 L256,180 L338,252"
WALLS = "M196,246 L196,312 Q196,326 210,326 L302,326 Q316,326 316,312 L316,246"
CHECK = "M227,276 L249,298 L289,254"                      # all is well


ICON = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <radialGradient id="bg" cx="0.5" cy="0.38" r="0.75">
      <stop offset="0" stop-color="#23201b"/>
      <stop offset="0.6" stop-color="#0d0c0a"/>
      <stop offset="1" stop-color="#030303"/>
    </radialGradient>
    <!-- polished gold: alternating bright and dark bands read as metal -->
    <linearGradient id="metal" gradientUnits="userSpaceOnUse" x1="96" y1="84" x2="416" y2="428">
      <stop offset="0" stop-color="#6b4709"/>
      <stop offset="0.14" stop-color="#c8922a"/>
      <stop offset="0.27" stop-color="#fff4c2"/>
      <stop offset="0.36" stop-color="#e2b54a"/>
      <stop offset="0.5" stop-color="#7d560f"/>
      <stop offset="0.63" stop-color="#d9a940"/>
      <stop offset="0.74" stop-color="#fff0b0"/>
      <stop offset="0.86" stop-color="#b9862a"/>
      <stop offset="1" stop-color="#5e3e08"/>
    </linearGradient>
    <linearGradient id="metal2" gradientUnits="userSpaceOnUse" x1="140" y1="200" x2="380" y2="330">
      <stop offset="0" stop-color="#9b6d18"/>
      <stop offset="0.3" stop-color="#f6dc8a"/>
      <stop offset="0.5" stop-color="#fffbe6"/>
      <stop offset="0.7" stop-color="#e0b44c"/>
      <stop offset="1" stop-color="#8e6214"/>
    </linearGradient>
    <linearGradient id="rim" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f3d98a" stop-opacity=".85"/>
      <stop offset=".5" stop-color="#7a5512" stop-opacity=".45"/>
      <stop offset="1" stop-color="#f3d98a" stop-opacity=".75"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#ffd877" stop-opacity=".16"/>
      <stop offset="1" stop-color="#ffd877" stop-opacity="0"/>
    </radialGradient>
      <linearGradient id="airgold" gradientUnits="userSpaceOnUse" x1="142" y1="0" x2="374" y2="0">
      <stop offset="0" stop-color="#a87a22" stop-opacity="0"/>
      <stop offset="0.2" stop-color="#e6bf5c" stop-opacity="1"/>
      <stop offset="0.45" stop-color="#fff5d0" stop-opacity="1"/>
      <stop offset="0.62" stop-color="#f2d27c" stop-opacity="1"/>
      <stop offset="0.8" stop-color="#c89634" stop-opacity="1"/>
      <stop offset="1" stop-color="#8e6214" stop-opacity="0"/>
    </linearGradient>
      <radialGradient id="sky" cx="0.5" cy="0.32" r="0.7">
      <stop offset="0" stop-color="#1a1c2c"/>
      <stop offset="0.7" stop-color="#0a0b12"/>
      <stop offset="1" stop-color="#050507"/>
    </radialGradient>
    <radialGradient id="twinkle" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#ffe9a8" stop-opacity=".45"/>
      <stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/>
    </radialGradient>
      <radialGradient id="innershade" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0.82" stop-color="#000" stop-opacity="0"/>
      <stop offset="1" stop-color="#000" stop-opacity=".65"/>
    </radialGradient>
    <linearGradient id="sheen" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#fffbe8" stop-opacity="0"/>
      <stop offset="0.5" stop-color="#fffbe8" stop-opacity=".75"/>
      <stop offset="1" stop-color="#fffbe8" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect x="8" y="8" width="496" height="496" rx="112" fill="url(#bg)"/>
  <rect x="19" y="19" width="474" height="474" rx="101" fill="none" stroke="url(#rim)" stroke-width="2.5"/>
  <circle cx="256" cy="256" r="196" fill="url(#glow)"/>
  <circle cx="256" cy="256" r="130" fill="url(#sky)"/>
  <circle cx="256" cy="256" r="130" fill="url(#innershade)"/>
  <!-- the ring, as on our other icons -->
  <circle cx="256" cy="256" r="150" fill="none" stroke="url(#metal)" stroke-width="42"/>
  <circle cx="256" cy="256" r="171" fill="none" stroke="#3b2805" stroke-opacity=".75" stroke-width="1.5"/>
  <circle cx="256" cy="256" r="129" fill="none" stroke="#3b2805" stroke-opacity=".7" stroke-width="2"/>
  <circle cx="256" cy="256" r="163" fill="none" stroke="#fff8dc" stroke-opacity=".35" stroke-width="2"/>
  <path d="M150 168 A 150 150 0 0 1 362 168" fill="none" stroke="url(#sheen)" stroke-width="7" stroke-linecap="round" opacity=".55"/>
  <!-- the house, and that all is well in it -->
  <circle cx="256" cy="270" r="62" fill="url(#twinkle)" opacity=".8"/>
  <g fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path d="{WALLS}" stroke="#2a1c05" stroke-opacity=".8" stroke-width="15"/><path d="{ROOF}" stroke="#2a1c05" stroke-opacity=".8" stroke-width="20"/>
    <path d="{WALLS}" stroke="url(#metal2)" stroke-width="11"/><path d="{ROOF}" stroke="url(#metal2)" stroke-width="16"/>
    <path d="{CHECK}" stroke="#fffbe6" stroke-width="12"/>
  </g>
  <circle cx="190" cy="186" r="2.2" fill="#f3d98a" opacity=".6"/><circle cx="318" cy="176" r="2.4" fill="#f3d98a" opacity=".7"/><circle cx="256" cy="150" r="1.8" fill="#f3d98a" opacity=".6"/><circle cx="346" cy="300" r="1.8" fill="#f3d98a" opacity=".5"/>
</svg>
'''
W = 1190
LOGO = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} 256" width="{W}" height="256">
  <defs><linearGradient id="word" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6e3a1"/><stop offset="0.45" stop-color="#d8ad48"/><stop offset="0.55" stop-color="#b8862a"/><stop offset="1" stop-color="#8e6214"/></linearGradient></defs>
  {ICON.replace('width="512" height="512"', 'x="0" y="0" width="256" height="256"', 1)}
  <text x="306" y="168" font-family="Didot, 'Bodoni 72', serif" font-size="126" letter-spacing="4" fill="url(#word)">Simple Status</text>
</svg>
'''
(HERE / "icon.svg").write_text(ICON)
(HERE / "logo.svg").write_text(LOGO)
with sync_playwright() as p:
    b = p.chromium.launch()
    for name, svg, w, h in (("icon", ICON, 512, 512), ("logo@2x", LOGO, W, 256)):
        pg = b.new_page(viewport={"width": w, "height": h}, device_scale_factor=1 if name == "icon" else 1.5)
        pg.set_content(f"<style>*{{margin:0}}svg{{display:block}}</style>{svg}")
        pg.screenshot(path=str(HERE / f"{name}.png"), omit_background=True)
    b.close()
print("made", [f.name for f in HERE.iterdir()])
