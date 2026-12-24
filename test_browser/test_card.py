"""The card in a real browser, on the demo's made-up home."""
import json

import pytest


def said(pg):
    return " ".join(pg.locator("simple-status-card h1").inner_text().split())


def calls(pg):
    return pg.evaluate("hassNow().calls")


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
@pytest.mark.parametrize("moment, words", [("A", "All is well"), ("B", "unlocked"), ("C", "A package came"), ("D", "Water"), ("E", "2 visits, a package"), ("F", "All quiet"), ("G", "2 visits, a package"), ("H", "unlocked")])
def test_each_moment_is_one_sentence_and_nothing_sticks_out(page, engine, moment, words):
    pg = page(moment, engine=engine)
    assert words.lower() in said(pg).lower()
    assert pg.evaluate("document.documentElement.scrollWidth <= innerWidth")


SCREENS = {"phone": (390, 844), "folded": (466, 678), "unfolded": (669, 951), "unfolded sideways": (951, 669), "small": (320, 568)}


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
@pytest.mark.parametrize("screen", SCREENS)
@pytest.mark.parametrize("moment", "ABCDEFGH")
def test_nothing_is_cut_off_or_overlaps_on_any_screen(page, engine, screen, moment):
    w, h = SCREENS[screen]
    pg = page(moment, engine=engine, width=w, height=h)
    boxes = pg.evaluate("""() => { const r = card.shadowRoot, b = (s) => { const e = r.querySelector(s); if (!e) return null; const x = e.getBoundingClientRect(); return x.width ? [x.left, x.top, x.right, x.bottom] : null; };
      const names = [...r.querySelectorAll('.name, .ev')].map((e) => { const x = e.getBoundingClientRect(); return [x.left, x.right]; }).sort((a, c) => a[0] - c[0]);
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
    pg.evaluate("""() => { const h = hassNow(), p = h.states['person.sam']; setHass({ ...h, states: { ...h.states, 'person.sam': { ...p, state: 'home', last_changed: new Date(Date.now()).toISOString() } } }); }""")
    pg.wait_for_timeout(700)
    pg.locator("simple-status-card [data-act=seen]").click()  # back home: the day again
    pg.wait_for_timeout(300)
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


def shown(pg):
    return pg.locator("simple-status-card .shot span").inner_text()


def on_line(pg, i):
    """Tap the i-th picture on the line."""
    b = pg.locator("simple-status-card .ev").nth(i).bounding_box()
    pg.mouse.click(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2)
    pg.wait_for_timeout(500)


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
def test_nobody_home_shows_the_trip_and_a_touched_picture_grows(page, engine):
    pg = page("E", engine=engine)
    top = pg.locator("simple-status-card .when").inner_text().upper()
    assert "AWAY · 5 H 45 MIN" in top and "BACK ~5:30" in top
    assert pg.locator("simple-status-card .ev img").count() == 3 and pg.locator("simple-status-card p.body").count() == 0
    assert shown(pg) == "2:12 Gardener raking by the fence"
    on_line(pg, 0)
    assert shown(pg) == "10:24 Someone walking a dog past" and said(pg) == "2 visits, a package."
    pg.locator("simple-status-card .line").focus()
    pg.keyboard.press("ArrowRight")
    pg.wait_for_timeout(500)
    assert shown(pg) == "12:41 Driver leaving a box"
    pg.locator("simple-status-card .shot").click()
    pg.wait_for_timeout(200)
    assert pg.url.endswith("/demo/?clip=3") and calls(pg) == []


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
def test_a_week_away_a_leak_movement_and_the_hours_without_power_stand_on_the_line(page, engine):
    pg = page("I", engine=engine)
    pg.wait_for_timeout(600)
    top = pg.locator("simple-status-card .when").inner_text().upper()
    assert "AWAY · 6 DAYS" in top and "BACK" not in top, "no guess about today on a trip of days"
    assert said(pg) == "Water at the kitchen sink, motion inside, 3 more."
    assert pg.locator("simple-status-card .seg.gap").count() == 1 and pg.locator("simple-status-card .ev.bad").count() == 1
    assert shown(pg) == "Mon 2:12 Gardener raking by the fence", "the newest picture, not the newest dot"
    slot = pg.locator("simple-status-card .slot")
    pg.locator("simple-status-card .line").focus()
    seen = []
    for _ in range(4):
        pg.keyboard.press("ArrowLeft")
        pg.wait_for_timeout(450)
        seen.append(" ".join(slot.inner_text().split()))
    assert seen[:3] == ["Sun 1:08 The house was offline for 3 h 30 min", "Sat 3:12 Water at the kitchen sink, now dry", "Fri 12:41 Driver leaving a box"]
    assert calls(pg) == []


def test_the_words_under_the_trip_s_headline_are_controls_too(page):
    pg = page("E")
    pg.evaluate("""() => { const h = hassNow(), on = (e) => ({ ...h.states[e], state: 'on', last_changed: new Date(Date.now()).toISOString() }); setHass({ ...h, states: { ...h.states, 'light.hall': on('light.hall'), 'light.office': on('light.office') } }); }""")
    pg.wait_for_timeout(700)
    assert "2 ROOMS LIT" in pg.locator("simple-status-card .proof").inner_text().upper()
    pg.locator("simple-status-card .proof [data-k=lit]").click()
    pg.wait_for_timeout(700)
    go = pg.locator("simple-status-card button.go")
    assert go.inner_text() == "Turn all off" and pg.locator("simple-status-card .shot").count() == 0
    pg.locator("simple-status-card .proof [data-k='climate.home']").click()
    pg.wait_for_timeout(700)
    assert pg.locator("simple-status-card [data-act=more]").count() == 1
    pg.locator("simple-status-card .proof [data-k='climate.home']").click()
    pg.wait_for_timeout(700)
    assert pg.locator("simple-status-card .shot").count() == 1 and calls(pg) == []


def test_the_trip_between_its_pictures_says_how_the_home_was_then(page):
    pg = page("H")
    b = pg.locator("simple-status-card .line").bounding_box()
    pg.mouse.click(b["x"] + b["width"] * 0.45, b["y"] + 36)
    pg.wait_for_timeout(300)
    assert "EARLIER" in pg.locator("simple-status-card .when").inner_text().upper() and "back door" in said(pg)
    pg.locator("simple-status-card [data-act=now]").click()
    pg.wait_for_timeout(300)
    assert "AWAY" in pg.locator("simple-status-card .when").inner_text().upper()


def test_a_loose_end_comes_before_the_pictures(page):
    pg = page("H")
    assert pg.locator("simple-status-card button.go").inner_text() == "Lock the back door" and pg.locator("simple-status-card .shot").count() == 0
    assert "nobody" not in said(pg) and pg.locator("simple-status-card p.body").count() == 0
    on_line(pg, 0)
    assert shown(pg).startswith("10:24") and pg.locator("simple-status-card button.go").count() == 0
    b = pg.locator("simple-status-card .line").bounding_box()
    pg.mouse.click(b["x"] + b["width"] - 1, b["y"] + 36)
    pg.wait_for_timeout(500)
    assert pg.locator("simple-status-card button.go").count() == 1


@pytest.mark.parametrize("size", [(390, 844), (951, 669)])
def test_back_home_the_trip_is_told_until_it_is_closed(page, size):
    pg = page("G", width=size[0], height=size[1])
    pg.add_style_tag(content=".wrap { max-width: none !important }")
    pg.wait_for_timeout(500)
    assert "WHILE YOU WERE OUT" in pg.locator("simple-status-card .when").inner_text().upper()
    pg.locator("simple-status-card [data-act=seen]").click()
    pg.wait_for_timeout(500)
    assert "WHILE" not in pg.locator("simple-status-card .when").inner_text().upper() and pg.locator("simple-status-card .ev").count() == 0
    pg.reload()
    pg.wait_for_selector("simple-status-card h1")
    pg.wait_for_timeout(600)
    assert "WHILE" not in pg.locator("simple-status-card .when").inner_text().upper()


def test_a_picture_that_is_gone_gives_way_to_the_next_or_to_words(page):
    pg = page("E")
    entries = """(l) => { const h = hassNow(), s = h.states['sensor.camera_timeline'], t = s.attributes.entries[0].t; setHass({ ...h, states: { ...h.states, 'sensor.camera_timeline': { ...s, attributes: { entries: l.map((x) => ({ t, k: ['person'], n: 'Garden', ...x })) } } } }); }"""
    pg.evaluate(entries, [{"c": "A cat", "picture": "/demo/gone.jpg"}])
    pg.wait_for_timeout(900)
    assert {i.get_attribute("src") for i in pg.locator("simple-status-card img").all()} == {"/demo/porch.svg"}, "only the package's own camera is left"
    pg.evaluate("setHass({ ...hassNow(), callWS: async (m) => { (window.asked ||= []).push(m); return { path: m.path.includes('.looks') ? '/demo/gone.webp' : '/demo/drive.svg?authSig=x' }; } })")
    pg.evaluate(entries, [{"c": "A cat", "s": "garden", "look": "abc", "d": "2026-02-11", "b": "141200.garden.person"}])
    pg.wait_for_timeout(1500)
    assert pg.locator("simple-status-card .shot img").get_attribute("src") == "/demo/drive.svg?authSig=x"
    assert [a["path"] for a in pg.evaluate("asked")] == ["/media/local/bestnest/.looks/abc.webp", "/media/local/bestnest/2026-02-11/141200.garden.person.jpg"]
    pg.locator("simple-status-card .shot").click()
    assert "/best-nest?camera=garden&day=2026-02-11&event=141200.garden.person" in pg.evaluate("location.href")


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


def test_wide_leaves_the_strip_beside_a_clock_at_the_side_free(page):
    pg = page("B", width=466, height=678)
    right = pg.evaluate("""async () => { const root = document.documentElement.style; root.setProperty('--safe-area-inset-right', '84px'); root.setProperty('--view-container-inset-right', '84px');
      const c = document.createElement('hui-view-container'), v = document.createElement('hui-sections-view'); c.style.cssText = 'display:block;box-sizing:border-box;padding:20px var(--view-container-inset-right) 0 0;position:absolute;inset:0'; v.style.display = 'block'; c.append(v); document.body.append(c);
      card.remove(); card.setConfig({ ...card._opts, wide: true, height: '404px' }); v.append(card); await new Promise((r) => setTimeout(r, 900)); return card.getBoundingClientRect().right; }""")
    assert right == 466 - 84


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
