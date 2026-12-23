"""The card in a real browser, on the demo's made-up home."""
import json

import pytest


def said(pg):
    return " ".join(pg.locator("simple-status-card h1").inner_text().split())


def calls(pg):
    return pg.evaluate("hassNow().calls")


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
@pytest.mark.parametrize("moment, words", [("A", "All is well"), ("B", "unlocked"), ("C", "All is well"), ("D", "Water")])
def test_each_moment_is_one_sentence_and_nothing_sticks_out(page, engine, moment, words):
    pg = page(moment, engine=engine)
    assert words.lower() in said(pg).lower()
    assert pg.evaluate("document.documentElement.scrollWidth <= innerWidth")


SCREENS = {"phone": (390, 844), "folded": (466, 678), "unfolded": (669, 951), "unfolded sideways": (951, 669), "small": (320, 568)}


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
@pytest.mark.parametrize("screen", SCREENS)
@pytest.mark.parametrize("moment", "ABCD")
def test_nothing_is_cut_off_or_overlaps_on_any_screen(page, engine, screen, moment):
    w, h = SCREENS[screen]
    pg = page(moment, engine=engine, width=w, height=h)
    boxes = pg.evaluate("""() => { const r = card.shadowRoot, b = (s) => { const e = r.querySelector(s); if (!e) return null; const x = e.getBoundingClientRect(); return x.width ? [x.left, x.top, x.right, x.bottom] : null; };
      const names = [...r.querySelectorAll('.name')].map((e) => { const x = e.getBoundingClientRect(); return [x.left, x.right]; }).sort((a, c) => a[0] - c[0]);
      return { card: b('ha-card'), h1: b('h1'), last: b('.top > :last-child'), slot: b('.slot'), line: b('.line'), names, wide: document.documentElement.scrollWidth <= innerWidth }; }""")
    left, _, right, bottom = boxes["card"]
    assert boxes["wide"] and boxes["line"][3] <= bottom and boxes["h1"][0] >= left and boxes["h1"][2] <= right
    if boxes["slot"]:
        s, t = boxes["slot"], boxes["last"]
        assert t[3] <= s[1] + 1 or t[2] <= s[0] + 1, "the button is under the words or beside them"
        assert s[3] <= boxes["line"][1] + 1
    assert all(a[1] <= b[0] for a, b in zip(boxes["names"], boxes["names"][1:])) and all(n[0] >= left and n[1] <= right for n in boxes["names"])


def test_unfolding_places_the_names_anew(page):
    pg = page("C", width=466, height=678)
    assert pg.locator("simple-status-card .name").count() == 1
    pg.set_viewport_size({"width": 951, "height": 669})
    pg.add_style_tag(content=".wrap { max-width: none !important }")
    pg.wait_for_timeout(500)
    assert pg.locator("simple-status-card .name").count() == 2


def test_a_calm_home_has_no_button_to_press(page):
    pg = page("A")
    assert pg.locator("simple-status-card button.go").count() == 0 and calls(pg) == []


def test_locking_up_asks_once_more_and_then_says_what_happened(page):
    pg = page("B")
    go = pg.locator("simple-status-card button.go")
    go.click()
    pg.wait_for_timeout(150)
    assert calls(pg) == [] and "Tap again" in go.inner_text()
    pg.wait_for_timeout(700)
    go.click()
    pg.wait_for_timeout(900)
    done = calls(pg)
    assert ["lock", "lock"] in [c[:2] for c in done] and not any("unlock" in c[1] or "open" in c[1] for c in done)
    assert "Back door locked and garage lights off, 10:50." in pg.locator("simple-status-card .slot").inner_text()
    assert "All is well" in said(pg)


def test_a_double_tap_counts_once(page):
    pg = page("B")
    pg.locator("simple-status-card button.go").dblclick()
    pg.wait_for_timeout(300)
    assert calls(pg) == []


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
def test_a_touched_word_turns_the_button_into_its_control(page, engine):
    pg = page("A", engine=engine)
    pg.locator("simple-status-card [data-k='climate.home']").click()
    pg.wait_for_timeout(600)
    pg.locator("simple-status-card [data-act=more]").click()
    pg.locator("simple-status-card [data-act=more]").click()
    pg.wait_for_timeout(1500)
    assert calls(pg) == [["climate", "set_temperature", {"entity_id": "climate.home", "temperature": 72}]]
    pg.locator("simple-status-card [data-k='climate.home']").first.click()
    pg.wait_for_timeout(300)
    assert pg.locator("simple-status-card .slot").inner_text() == ""


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
def test_the_line_is_dragged_to_what_comes_and_back(page, engine):
    pg = page("A", engine=engine)
    box = pg.locator("simple-status-card .line").bounding_box()
    x = lambda hour: box["x"] + box["width"] * (hour - 6) / 24
    y = box["y"] + 36
    pg.mouse.move(x(19.6), y)
    pg.mouse.down()
    pg.mouse.move(x(21.6), y, steps=4)
    pg.mouse.up()
    pg.wait_for_timeout(300)
    assert said(pg) == "At 9:30, the lights dim."
    pg.locator("simple-status-card [data-act=now]").click()
    pg.wait_for_timeout(300)
    assert said(pg) == "All is well." and calls(pg) == []


def test_what_was_checked_opens_and_closes(page):
    pg = page("A")
    pg.locator("simple-status-card [data-act=proof]").first.click()
    pg.wait_for_timeout(500)
    shown = pg.locator("simple-status-card .screen").inner_text()
    assert "leak sensors" in shown and "Everyone’s home." in shown, shown
    close = pg.locator("simple-status-card .shut")
    assert close.inner_text().startswith("Close") and close.bounding_box()["height"] >= 26, "the way out is written on it"
    close.click()
    pg.wait_for_timeout(500)
    assert "leak sensors" not in pg.locator("simple-status-card .screen").inner_text() and "All is well" in said(pg)


def test_wide_lifts_the_page_s_own_cap_and_puts_it_back(page):
    pg = page("A")
    cap = """() => { const v = document.createElement('hui-sections-view'), r = v.attachShadow({ mode: 'open' }); document.body.append(v); const c = document.createElement('simple-status-card');
      c.setConfig({ wide: true }); r.append(c); const get = () => v.style.getPropertyValue('--ha-view-sections-column-max-width'), out = [get()]; c.setConfig({}); out.push(get()); c.setConfig({ wide: true }); out.push(get()); c.remove(); out.push(get()); v.remove(); return out; }"""
    assert pg.evaluate(cap) == ["1200px", "", "1200px", ""]


@pytest.mark.parametrize("left, taken", [("0px", True), ("60px", False)])
def test_wide_takes_the_strip_beside_a_clock_at_the_side_but_not_beside_a_camera(page, left, taken):
    pg = page("B", width=466, height=678)
    got = pg.evaluate("""async (left) => { const root = document.documentElement.style; root.setProperty('--safe-area-inset-right', '84px'); root.setProperty('--safe-area-inset-left', left); root.setProperty('--view-container-inset-right', '84px');
      const c = document.createElement('hui-view-container'), v = document.createElement('hui-sections-view'); c.style.cssText = 'display:block;box-sizing:border-box;padding:20px var(--view-container-inset-right) 0 0;position:absolute;inset:0'; v.style.display = 'block'; c.append(v); document.body.append(c);
      card.remove(); card.setConfig({ ...card._opts, wide: true, height: '404px' }); v.append(card); await new Promise((r) => setTimeout(r, 900));
      const box = (e) => { const x = document.createRange(); x.selectNodeContents(e); return [...x.getClientRects()].map((r) => [r.right, r.top]); }, r = card.shadowRoot;
      const out = { width: card.getBoundingClientRect().width, under: ['.when em', 'h1'].flatMap((s) => box(r.querySelector(s))).filter(([right, top]) => right > innerWidth - 84 && top < 160).length, low: r.querySelector('.slot').getBoundingClientRect().right };
      card.remove(); return { ...out, left: c.style.getPropertyValue('--view-container-inset-right') }; }""", left)
    assert (got["width"] == 466) is taken and got["under"] == 0 and got["left"] == ""
    assert (got["low"] > 466 - 84) is taken, "below the clock the button has the whole width"


@pytest.mark.parametrize("moment", ["A", "B"])
def test_what_was_checked_fits_an_unfolded_phone_on_its_side(page, moment):
    pg = page(moment, width=951, height=669)
    pg.add_style_tag(content=".wrap { max-width: none !important }")
    pg.locator("simple-status-card [data-act=proof]").first.click()
    pg.wait_for_timeout(500)
    assert pg.locator("simple-status-card").bounding_box()["height"] <= 560


def test_the_card_knows_its_version_and_has_an_editor(page):
    pg = page("A")
    names = pg.evaluate("customElements.get('simple-status-card').getConfigForm().schema.map((s) => s.name)")
    assert names == ["theme", "height", "wide", "exclude", "may_be_offline", "water_valve", "low_battery", "learn_moves", "store"]
    assert pg.evaluate("window.customCards.find((c) => c.type === 'simple-status-card').name") == "Simple Status"
    version = json.load(open("package.json"))["version"]
    assert open("dist/ha-simple-status.js").read(80).startswith(f"/*! Simple Status {version} ")
