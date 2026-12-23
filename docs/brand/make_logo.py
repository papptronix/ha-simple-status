"""The logo: icon.svg and logo.svg, and icon.png / logo@2x.png for the README. Run: python docs/brand/make_logo.py (needs a Mac's Didot)"""
from pathlib import Path

from playwright.sync_api import sync_playwright

HERE = Path(__file__).parent
HOUSE = "M106,250 L256,122 L406,250"                      # the roof
WALLS = "M150,240 L150,372 Q150,392 170,392 L342,392 Q362,392 362,372 L362,240"
CHECK = "M206,300 L244,338 L312,262"                      # all is well


ICON = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <radialGradient id="bg" cx="0.5" cy="0.38" r="0.75"><stop offset="0" stop-color="#23201b"/><stop offset="0.6" stop-color="#0d0c0a"/><stop offset="1" stop-color="#030303"/></radialGradient>
    <linearGradient id="metal" gradientUnits="userSpaceOnUse" x1="80" y1="70" x2="400" y2="420"><stop offset="0" stop-color="#6b4709"/><stop offset="0.14" stop-color="#c8922a"/><stop offset="0.27" stop-color="#fff4c2"/><stop offset="0.36" stop-color="#e2b54a"/><stop offset="0.5" stop-color="#7d560f"/><stop offset="0.63" stop-color="#d9a940"/><stop offset="0.74" stop-color="#fff0b0"/><stop offset="0.86" stop-color="#b9862a"/><stop offset="1" stop-color="#5e3e08"/></linearGradient>
    <linearGradient id="rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3d98a" stop-opacity=".85"/><stop offset=".5" stop-color="#7a5512" stop-opacity=".45"/><stop offset="1" stop-color="#f3d98a" stop-opacity=".75"/></linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#ffd877" stop-opacity=".16"/><stop offset="1" stop-color="#ffd877" stop-opacity="0"/></radialGradient>
  </defs>
  <rect x="8" y="8" width="496" height="496" rx="112" fill="url(#bg)"/>
  <rect x="19" y="19" width="474" height="474" rx="101" fill="none" stroke="url(#rim)" stroke-width="2.5"/>
  <circle cx="256" cy="268" r="190" fill="url(#glow)"/>
  <g fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path d="{WALLS}" stroke="#2a1c05" stroke-opacity=".8" stroke-width="32"/><path d="{HOUSE}" stroke="#2a1c05" stroke-opacity=".8" stroke-width="42"/>
    <path d="{WALLS}" stroke="url(#metal)" stroke-width="26"/><path d="{HOUSE}" stroke="url(#metal)" stroke-width="36"/>
    <path d="M118,241 L256,123 L394,241" stroke="#fff8dc" stroke-opacity=".35" stroke-width="3"/>
    <path d="{CHECK}" stroke="#fff3c8" stroke-width="26"/>
  </g>
</svg>
'''
W = 1400
LOGO = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} 256" width="{W}" height="256">
  <defs><linearGradient id="word" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6e3a1"/><stop offset="0.45" stop-color="#d8ad48"/><stop offset="0.55" stop-color="#b8862a"/><stop offset="1" stop-color="#8e6214"/></linearGradient></defs>
  {ICON.replace('width="512" height="512"', 'x="0" y="0" width="256" height="256"', 1)}
  <text x="306" y="168" font-family="Didot, 'Bodoni 72', serif" font-size="126" letter-spacing="4" fill="url(#word)">HA Simple Status</text>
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
