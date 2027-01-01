"""The card in a real browser, on the demo's made-up home."""
import json

import pytest


def said(pg):
    return " ".join(pg.locator("simple-status-card h1").inner_text().split())


def calls(pg):
    return pg.evaluate("hassNow().calls")


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
@pytest.mark.parametrize("moment, words", [("A", "All is well"), ("B", "unlocked"), ("C", "A package came"), ("D", "Water"), ("E", "2 visits, a package"), ("F", "All quiet"), ("G", "2 visits, a package"), ("H", "unlocked"), ("J", "stopped answering"), ("K", "All is well"), ("L", "a package"), ("M", "All is well"), ("N", "All is well"), ("O", "All is well"), ("P", "All is well"), ("S", "only 39°"), ("T", "unlocked"), ("W", "Water"), ("X", "Motion inside")])
def test_each_moment_is_one_sentence_and_nothing_sticks_out(page, engine, moment, words):
    pg = page(moment, engine=engine)
    assert words.lower() in said(pg).lower()
    assert pg.evaluate("document.documentElement.scrollWidth <= innerWidth")


SCREENS = {"phone": (390, 844), "folded": (466, 678), "unfolded": (669, 951), "unfolded sideways": (951, 669), "small": (320, 568)}


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
@pytest.mark.parametrize("screen", SCREENS)
@pytest.mark.parametrize("moment", "ABCDEFGHIJKLMNOPRSTWX")
def test_nothing_is_cut_off_or_overlaps_on_any_screen(page, engine, screen, moment):
    w, h = SCREENS[screen]
    pg = page(moment, engine=engine, width=w, height=h)
    boxes = pg.evaluate("""() => { const r = card.shadowRoot, b = (s) => { const e = r.querySelector(s); if (!e) return null; const x = e.getBoundingClientRect(); return x.width ? [x.left, x.top, x.right, x.bottom] : null; };
      const row = (s) => [...r.querySelectorAll(s)].filter((e) => getComputedStyle(e).opacity > 0.1 && getComputedStyle(e.parentElement).opacity > 0.1).map((e) => { const x = e.getBoundingClientRect(); return [x.left, x.right]; }).sort((a, c) => a[0] - c[0]);
      return { card: b('ha-card'), h1: b('h1'), last: b('.top > :last-child'), slot: b('.slot'), line: b('.line'), names: row('.name, .hours span'), marks: row('.ev'), wide: document.documentElement.scrollWidth <= innerWidth }; }""")
    left, _, right, bottom = boxes["card"]
    assert boxes["wide"] and boxes["line"][3] <= bottom and boxes["h1"][0] >= left and boxes["h1"][2] <= right
    if boxes["slot"]:
        s, t = boxes["slot"], boxes["last"]
        assert t[3] <= s[1] + 1 or t[2] <= s[0] + 1, "the button is under the words or beside them"
        assert s[3] <= boxes["line"][1] + 1
    for row in (boxes["names"], boxes["marks"]):  # the words under the line, and what stands on it
        assert all(a[1] <= b[0] for a, b in zip(row, row[1:])) and all(n[0] >= left and n[1] <= right for n in row), row


def test_unfolding_places_the_names_anew(page):
    pg = page("C", width=466, height=678)
    pg.evaluate("""() => { const h = hassNow(), p = h.states['person.sam']; setHass({ ...h, states: { ...h.states, 'person.sam': { ...p, state: 'home', last_changed: new Date(Date.now()).toISOString() } } }); }""")
    pg.wait_for_timeout(1200)
    pg.locator("simple-status-card [data-act=seen]").click()  # back home: the day again
    pg.wait_for_timeout(300)
    off = lambda: pg.evaluate("""() => { const r = card.shadowRoot, mid = (e) => { const b = e.getBoundingClientRect(); return b.left + b.width / 2; }, n = mid(r.querySelector('.name')); return Math.min(...[...r.querySelectorAll('.dot:not(.was)')].map((d) => Math.abs(mid(d) - n))); }""")
    assert pg.locator("simple-status-card .name").count() >= 1 and off() <= 2, "what comes next is named under its mark"
    pg.set_viewport_size({"width": 951, "height": 669})
    pg.add_style_tag(content=".wrap { max-width: none !important }")
    pg.wait_for_timeout(500)
    assert off() <= 2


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


SLOW_LOCK = """() => { const h = hassNow(), was = h.callService; h.callService = async (d, s, data) => { if (d === 'lock') await new Promise((r) => setTimeout(r, 1500)); return was(d, s, data); }; }"""


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
def test_the_button_says_what_it_is_doing_and_the_lights_are_off_while_the_lock_still_turns(page, engine):
    pg = page("B", engine=engine)
    pg.evaluate(SLOW_LOCK)
    go, slot = pg.locator("simple-status-card button.go"), pg.locator("simple-status-card .slot")
    go.click()
    pg.wait_for_timeout(700)
    go.click()
    pg.wait_for_timeout(100)
    assert go.inner_text() == "Putting it right…" and go.is_disabled(), "at once, before the house has answered"
    pg.wait_for_timeout(600)
    assert [c[:2] for c in calls(pg)] == [["light", "turn_off"]], "the lock has not answered yet"
    assert go.inner_text() == "Locking…" and go.is_disabled() and "garage" not in said(pg) and "back door" in said(pg)
    assert "Sent to the house" not in slot.inner_text() and pg.evaluate("document.documentElement.scrollWidth <= innerWidth")
    pg.wait_for_timeout(1500)
    assert "Back door locked and garage lights off, 10:50." in slot.inner_text() and "All is well" in said(pg)
    assert not any(b.is_disabled() for b in pg.locator("simple-status-card button.go").all())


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
@pytest.mark.parametrize("screen", SCREENS)
def test_a_bed_that_is_on_is_a_word_whose_number_is_stepped_in_one_row(page, engine, screen):
    w, h = SCREENS[screen]
    pg = page("N", engine=engine, width=w, height=h)
    body, word, slot = pg.locator("simple-status-card p.body"), pg.locator("simple-status-card p.body [data-k='climate.sams_bed']"), pg.locator("simple-status-card .slot")
    assert body.inner_text().startswith("Your bed is at 88°.") and word.inner_text() == "88°" and "Alex" not in body.inner_text()
    word.click()
    pg.wait_for_timeout(600)
    assert " ".join(slot.inner_text().split()) == "Your bed warming since 10:45 Turn off − 88° +"
    # One row of buttons, as for the thermostat; its way off is a word at the end of the line over them, inside the card.
    boxes = pg.evaluate("""() => { const r = card.shadowRoot, b = (e) => { const x = e.getBoundingClientRect(); return [x.left, x.top, x.right, x.bottom]; };
      return { card: b(r.querySelector('ha-card')), rows: [...r.querySelectorAll('.slot .row')].map(b), off: b(r.querySelector('.slot .cap > button')), name: b(r.querySelector('.slot .cap .u')), line: b(r.querySelector('.line')), wide: document.documentElement.scrollWidth <= innerWidth }; }""")
    assert boxes["wide"] and len(boxes["rows"]) == 1
    off, row, name = boxes["off"], boxes["rows"][0], boxes["name"]
    assert off[2] <= boxes["card"][2] and off[3] <= row[1] + 1 and name[2] < off[0] and row[3] <= boxes["line"][1] + 1
    pg.locator("simple-status-card [data-act=less]").click()
    pg.locator("simple-status-card [data-act=less]").click()
    pg.wait_for_timeout(1500)
    assert calls(pg) == [["climate", "set_temperature", {"entity_id": "climate.sams_bed", "temperature": 86}]]
    assert word.inner_text() == "86°"


def test_a_bed_is_switched_off_by_the_word_at_the_end_of_its_line_and_is_then_no_longer_said(page):
    pg = page("N")
    pg.locator("simple-status-card p.body [data-k='climate.sams_bed']").click()
    pg.wait_for_timeout(600)
    pg.locator("simple-status-card .slot .cap > button").click()
    pg.wait_for_timeout(800)
    assert calls(pg) == [["climate", "set_hvac_mode", {"entity_id": "climate.sams_bed", "hvac_mode": "off"}]]
    assert "bed is" not in pg.locator("simple-status-card p.body").inner_text() and "Your bed off" in pg.locator("simple-status-card .slot").inner_text()


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
def test_what_is_switched_on_by_hand_every_morning_is_offered_at_its_time(page, engine):
    pg = page("O", engine=engine, width=466, height=678)
    slot, go = pg.locator("simple-status-card .slot"), pg.locator("simple-status-card button.go")
    assert go.inner_text() == "Coffee maker" and "Usually around 6:45" in slot.inner_text() and "Not today" in slot.inner_text()
    go.click()
    pg.wait_for_timeout(700)
    assert go.inner_text() == "Tap again to start" and calls(pg) == []
    go.click()
    pg.wait_for_timeout(700)
    assert calls(pg) == [["homeassistant", "turn_on", {"entity_id": "switch.coffee_maker"}]]
    assert pg.evaluate("document.documentElement.scrollWidth <= innerWidth")


def test_a_bed_that_only_moves_air_steps_its_air(page):
    pg = page("N")
    pg.evaluate("() => { const h = hassNow(), c = h.states['climate.sams_bed']; setHass({ ...h, states: { ...h.states, 'climate.sams_bed': { ...c, state: 'cool' } } }); }")
    pg.wait_for_timeout(600)
    word = pg.locator("simple-status-card p.body [data-k='climate.sams_bed']")
    assert word.inner_text() == "cooling"
    word.click()
    pg.wait_for_timeout(600)
    assert pg.locator("simple-status-card .go.t").inner_text() == "40 %"
    pg.locator("simple-status-card [data-act=more]").click()
    pg.wait_for_timeout(1500)
    assert calls(pg) == [["climate", "set_fan_mode", {"entity_id": "climate.sams_bed", "fan_mode": "45%"}]]
    assert pg.locator("simple-status-card .go.t").inner_text() == "45 %"


AUTO = """() => { const h = hassNow(), c = h.states['climate.home']; setHass({ ...h, states: { ...h.states, 'climate.home': { ...c, state: 'heat_cool', attributes: { ...c.attributes, supported_features: 386, temperature: null, target_temp_low: 70, target_temp_high: 76 } } } }); }"""


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
def test_a_thermostat_in_auto_gets_the_same_minus_and_plus_and_the_line_says_which_side(page, engine):
    pg = page("A", engine=engine)
    pg.evaluate(AUTO)
    pg.wait_for_timeout(600)
    word, slot = pg.locator("simple-status-card .when [data-k='climate.home']"), pg.locator("simple-status-card .slot")
    assert word.inner_text() == "68° → 70°"
    word.click()
    pg.wait_for_timeout(600)
    assert "68° now, heat to 70°" in slot.inner_text()
    pg.locator("simple-status-card [data-act=more]").click()
    pg.locator("simple-status-card [data-act=more]").click()
    pg.wait_for_timeout(200)
    assert "heat to 72°" in slot.inner_text() and pg.locator("simple-status-card .go.t").inner_text() == "72°"
    pg.wait_for_timeout(1300)
    assert calls(pg) == [["climate", "set_temperature", {"entity_id": "climate.home", "target_temp_low": 72, "target_temp_high": 76}]]
    assert word.inner_text() == "68° → 72°" and pg.evaluate("document.documentElement.scrollWidth <= innerWidth")


def test_a_thermostat_that_takes_the_number_and_stays_where_it_was_is_said(page):
    pg = page("A")
    pg.evaluate("() => { const h = hassNow(); h.callService = async (d, s, data) => { h.calls.push([d, s, data]); }; }")  # accepted, and nothing changes
    pg.locator("simple-status-card [data-k='climate.home']").click()
    pg.wait_for_timeout(600)
    pg.locator("simple-status-card [data-act=more]").click()
    pg.locator("simple-status-card [data-act=more]").click()
    number, slot = pg.locator("simple-status-card .go.t"), pg.locator("simple-status-card .slot")
    pg.wait_for_timeout(6000)
    assert number.inner_text() == "72°" and "stayed" not in slot.inner_text(), "on its way, for all the card knows"
    pg.wait_for_timeout(6500)  # twelve seconds after the last tap
    assert number.inner_text() == "70°" and "The thermostat stayed at 70°." in slot.inner_text()
    assert len(calls(pg)) == 1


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
    assert said(pg) == "The lights dim." and "9:30 PM" in top(pg)
    pg.locator("simple-status-card [data-act=now]").click()
    pg.wait_for_timeout(300)
    assert said(pg) == "All is well." and calls(pg) == []


def shown(pg):
    """What is said of the picture on the screen: the line over it, or the sentence where that is it. Nothing is written on the picture."""
    assert pg.locator("simple-status-card .shot").inner_text() == ""
    saw = pg.locator("simple-status-card .saw")
    return " ".join(saw.inner_text().split()) if saw.count() else said(pg).rstrip(".")


def words(pg):
    """All that is written over the line."""
    return " ".join(f"{pg.locator('simple-status-card .top').inner_text()} {pg.locator('simple-status-card .slot').inner_text()}".split())


def drag_to(pg, hour, start=None):
    """A finger on the day line, dragged to this hour of the day and lifted there (start: the hour it comes down at)."""
    box = pg.locator("simple-status-card .line").bounding_box()
    hours = pg.evaluate("() => { const c = document.querySelector('simple-status-card'), { start, end } = c._range(c._clock()); return (end - start) / 3600; }")  # (while a past moment is shown, the line ends at now)
    x = lambda h: box["x"] + box["width"] * (h - 6) / hours
    y = box["y"] + 36
    pg.mouse.move(x(hour - 1.5 if start is None else start), y)
    pg.mouse.down()
    pg.mouse.move(x(hour), y, steps=5)
    pg.mouse.up()
    pg.wait_for_timeout(600)


def top(pg):
    """The small line over the sentence, as it is read: "6:34 PM · everyone home · 70°"."""
    words = pg.locator("simple-status-card .when .tk").all_text_contents()
    return " · ".join(t.strip(" ·›") for t in words) or pg.locator("simple-status-card .when").inner_text()


def past(pg):
    """Not now: the corner has the way back."""
    return pg.locator("simple-status-card .when [data-act=now]").count() == 1


ASKED = """() => { const h = hassNow(), was = h.callWS; window.asked = []; setHass({ ...h, callWS: (m) => { window.asked.push(m.type); return was(m); } }); }"""


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
@pytest.mark.parametrize("screen", ["phone", "folded", "small"])
def test_at_home_the_line_keeps_who_came_by_and_the_finger_is_drawn_to_a_dot_for_its_picture(page, engine, screen):
    w, h = SCREENS[screen]
    pg = page("M", engine=engine, width=w, height=h)
    card = "simple-status-card "
    assert said(pg) == "All is well." and pg.locator(card + "button.go").count() == 0
    # (On the narrowest screen the newest, standing clear of the knob, is one dot with the neighbour's: both are still found.)
    assert pg.locator(card + ".dot.came").count() == (3 if screen == "small" else 4), "the courier and the gardener while they were out, the neighbour and someone at the side gate since"
    assert pg.locator(card + ".ev").count() == 0 and pg.locator(card + "img").count() == 0, "dots at rest: no picture on the line"
    newest, knob = pg.evaluate("""() => { const r = card.shadowRoot; return [Math.max(...[...r.querySelectorAll('.dot.came')].map((d) => d.getBoundingClientRect().right)), r.querySelector('.knob').getBoundingClientRect().left]; }""")
    assert newest <= knob - 2, "the newest dot stands clear of the knob and its ring: it can be seen, and touched"
    pg.evaluate(ASKED)
    drag_to(pg, 18.45)  # 6:27 PM: the neighbour rang at 6:34, and the finger is drawn there
    if screen == "small":  # one dot for the two of them: both are told, and the picture has its own hour
        assert "6:34 – 8:06 PM" in top(pg) and said(pg) == "2 visits." and shown(pg) == "6:34 PM Neighbour with a watering can"
    else:
        assert "6:34 PM" in top(pg) and said(pg) == "Someone rang.", "what stands there is the sentence"
        assert shown(pg) == "Neighbour with a watering can"
    assert past(pg)
    assert pg.locator(card + ".shot img").get_attribute("src") == "/demo/neighbour.svg?authSig=demo"
    assert pg.evaluate("asked") == ["auth/sign_path"] * 4, "each once, as the finger comes down"
    boxes = pg.evaluate("""() => { const r = card.shadowRoot, b = (s) => { const x = r.querySelector(s).getBoundingClientRect(); return [x.left, x.top, x.right, x.bottom]; };
      return { card: b('ha-card'), slot: b('.slot'), shot: b('.shot'), words: b('.saw'), back: b('[data-act=now]'), line: b('.line'), wide: document.documentElement.scrollWidth <= innerWidth }; }""")
    assert boxes["wide"] and boxes["slot"][3] <= boxes["line"][1] + 1 and boxes["back"][3] <= boxes["line"][1] + 1 and boxes["line"][3] <= boxes["card"][3]
    assert boxes["shot"][3] - boxes["shot"][1] >= 100 and (boxes["words"][3] <= boxes["shot"][1] or boxes["words"][2] <= boxes["shot"][0]) and boxes["shot"][0] >= boxes["card"][0] and boxes["shot"][2] <= boxes["card"][2]
    assert calls(pg) == []


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
def test_on_a_wide_card_a_held_visit_moves_nothing_but_its_picture(page, engine):
    pg = page("M", engine=engine, width=951, height=669)
    pg.add_style_tag(content=".wrap{max-width:none!important}")  # (the demo's page keeps the card narrow)
    pg.wait_for_timeout(600)
    box = """(s) => { const r = card.shadowRoot.querySelector(s).getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); }"""
    drag_to(pg, 16.5)  # a past moment with nothing to look at
    assert pg.locator("simple-status-card .shot").count() == 0
    h1, who = pg.evaluate(box, "h1"), pg.evaluate(box, ".when .corner")
    assert h1[2] - h1[0] > 400 and who[2] < 951 * 0.6, "two columns: the words on the left"
    drag_to(pg, 18.57)  # the neighbour
    assert shown(pg) == "Neighbour with a watering can"
    h1_, who_, shot = pg.evaluate(box, "h1"), pg.evaluate(box, ".when .corner"), pg.evaluate(box, ".shot")
    assert [h1_[0], h1_[2]] == [h1[0], h1[2]] and [who_[1], who_[2]] == [who[1], who[2]], "the sentence keeps its width, and the way back its corner"
    assert who_[2] <= shot[0], "and the picture stands beside them"
    assert shot[3] - shot[1] >= 200 and pg.evaluate("document.documentElement.scrollWidth <= innerWidth") and calls(pg) == []


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
def test_what_was_found_on_the_line_stays_to_be_looked_at_and_back_to_now_is_one_touch(page, engine):
    pg = page("M", engine=engine)
    card = "simple-status-card "
    drag_to(pg, 16, start=15.2)  # (clear of the dot at 2:12: what a finger starts on or passes stays a moment)
    assert "4:00 PM" in top(pg) and past(pg) and pg.locator(card + ".shot").count() == 0
    pg.wait_for_timeout(9000)
    assert "4:00 PM" in top(pg) and past(pg), "it stays (for a minute: test/line.test.mjs)"
    drag_to(pg, 18.6)
    assert shown(pg) == "Neighbour with a watering can"
    pg.wait_for_timeout(9000)
    assert "6:34 PM" in top(pg) and past(pg) and shown(pg) == "Neighbour with a watering can"
    pg.get_by_label("Back to now").click()
    pg.wait_for_timeout(200)
    assert not past(pg) and pg.locator(card + ".shot").count() == 0 and said(pg) == "All is well.", "one touch, and it is now"
    assert calls(pg) == []


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
def test_a_visit_that_is_held_opens_its_recording_and_one_nothing_was_written_about_says_where(page, engine):
    pg = page("M", engine=engine)
    drag_to(pg, 20.1)
    assert shown(pg) == said(pg)[:-1] == "Person at the side gate"
    drag_to(pg, 16, start=15.2)  # (clear of the dot at 2:12)
    assert "4:00 PM" in top(pg) and past(pg) and pg.locator("simple-status-card .shot").count() == 0, "between the dots: the home as it was, as before"
    drag_to(pg, 14.3)
    assert "2:12 PM" in top(pg) and past(pg) and "nobody home" in top(pg)
    assert shown(pg) == "Gardener raking by the fence"
    pg.locator("simple-status-card .shot").click()
    pg.wait_for_timeout(200)
    assert "/best-nest?camera=garden&day=2026-02-11&event=141200.garden.person.D-Lawn.0.18.m0" in pg.evaluate("location.href") and calls(pg) == []
    pg.locator("simple-status-card [data-act=now]").click()
    pg.wait_for_timeout(300)
    assert not past(pg) and pg.locator("simple-status-card .shot").count() == 0


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
def test_home_again_the_right_end_of_the_trip_s_line_is_now(page, engine):
    pg = page("G", engine=engine)
    b = pg.locator("simple-status-card .line").bounding_box()
    x, y, live = lambda f: b["x"] + b["width"] * f, b["y"] + b["height"] / 2, said(pg)
    pg.mouse.move(x(0.6), y)
    pg.mouse.down()
    pg.mouse.move(x(0.45), y, steps=6)
    pg.wait_for_timeout(300)
    assert past(pg)
    pg.mouse.move(x(0.995), y, steps=12)
    pg.wait_for_timeout(1000)  # (longer than what was passed is held)
    assert not past(pg) and said(pg) == live, "the end was the minute before they came home: \u201cnobody\u2019s home\u201d, read at home"
    pg.mouse.up()
    pg.wait_for_timeout(500)
    assert not past(pg) and said(pg) == live and calls(pg) == []


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
def test_closing_while_you_were_out_leaves_what_it_told_as_dots_on_the_day_line(page, engine):
    pg = page("G", engine=engine)
    card = "simple-status-card "
    assert "Out 9:06 – 5:26" in top(pg) and pg.locator(card + ".ev").count() == 3
    pg.wait_for_timeout(500)  # (what puts something away counts a little later than other taps)
    pg.locator(card + "[data-act=seen]").click()
    pg.wait_for_timeout(500)
    assert "Out 9:06 – 5:26" not in top(pg) and said(pg) == "All is well."
    assert pg.locator(card + ".ev").count() == 0 and pg.locator(card + ".dot.came").count() == 3 and pg.locator(card + ".dot.was:not(.came)").count() == 0
    drag_to(pg, 12.6)
    assert "12:41 PM" in top(pg) and past(pg) and shown(pg) == "Driver leaving a box"
    drag_to(pg, 14.2)
    assert shown(pg) == "Gardener raking by the fence"
    pg.locator(card + ".shot").click()
    pg.wait_for_timeout(200)
    assert pg.url.endswith("/demo/?clip=4")
    assert [[c[0], c[1], c[2]["entity_id"]] for c in calls(pg)] == [["input_text", "set_value", "input_text.simple_status_hush"]], \
        "Close is kept in the home's helper for every device, and nothing else was sent"


LIGHTS_ON = """() => { const h = hassNow(), st = { ...h.states }, iso = new Date(Date.now()).toISOString();
  for (const e of Object.keys(st)) if (e.startsWith('light.')) st[e] = { ...st[e], state: 'on', last_changed: iso, last_updated: iso };
  setHass({ ...h, states: st }); }"""
AWAY_LINE = """() => { const c = card.shadowRoot, r = (e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; };
  const pill = c.querySelector('.when .corner'), li = c.querySelector('.list li');
  return { pill: pill && r(pill), list: li && r(li), clip: r(c.querySelector('.toks')),
           words: [...c.querySelectorAll('.tk')].map((t) => ({ text: t.textContent.trim(), dot: r(t.querySelector('i')), word: r(t.querySelector('button, span')) })) }; }"""


def dots_only_between_words(m):
    """No row of words begins with a dot: a dot that shows has the word before it on its own row."""
    rows = m["words"]
    for k, w in enumerate(rows):
        shows = (w["dot"][0] + w["dot"][2]) / 2 > m["clip"][0]
        first = k == 0 or abs(rows[k - 1]["word"][1] - w["word"][1]) > 4
        assert shows != first, f"{w['text']}: dot shows {shows}, first of its row {first}"


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
@pytest.mark.parametrize("width", [320, 382, 390, 466])
def test_close_stands_beside_the_words_of_an_empty_house_and_never_on_them(page, engine, width):
    # (On a folded phone "· 9 rooms lit" filled the row: the pill went under it, onto the word and the list's first line.)
    pg = page("F", engine=engine, width=width, height=678)
    pg.evaluate(LIGHTS_ON)
    pg.wait_for_timeout(500)
    line = pg.locator("simple-status-card .when")
    assert "ROOMS LIT" in line.inner_text().upper() and line.locator(".more").count() == 1
    dots_only_between_words(pg.evaluate(AWAY_LINE))
    pg.locator("simple-status-card [data-act=proof]").first.click()
    pg.wait_for_timeout(500)
    m = pg.evaluate(AWAY_LINE)
    pill = m["pill"]
    assert pill and m["list"], "what was checked is open, with its Close"
    for w in m["words"]:
        b = w["word"]
        assert not (b[2] > pill[0] and b[0] < pill[2] and b[3] > pill[1] and b[1] < pill[3]), f"Close lies on “{w['text']}”"
        assert b[2] <= pill[0], f"“{w['text']}” ends before Close begins"
    assert pill[3] <= m["list"][1] + 1, "and it stays above the list"
    dots_only_between_words(m)
    assert pg.evaluate("document.documentElement.scrollWidth <= innerWidth") and calls(pg) == [] and pg.problems == []


def on_line(pg, i):
    """Tap the i-th picture on the line."""
    b = pg.locator("simple-status-card .ev").nth(i).bounding_box()
    pg.mouse.click(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2)
    pg.wait_for_timeout(500)


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
def test_nobody_home_shows_the_trip_and_a_touched_picture_grows(page, engine):
    pg = page("E", engine=engine)
    assert "Out since 9:06" in top(pg) and "secure" not in top(pg) and pg.locator("simple-status-card .corner").inner_text() == "Clear"
    assert pg.locator("simple-status-card .ev img").count() == 3 and pg.locator("simple-status-card p.body").count() == 0
    assert shown(pg) == "Gardener raking by the fence" and pg.locator("simple-status-card .name.at").inner_text() == "2:12", "when it was stands under it on the line"
    on_line(pg, 0)
    assert shown(pg) == said(pg)[:-1] == "Someone walking a dog past" and "10:24 AM" in top(pg)
    pg.locator("simple-status-card .line").focus()
    pg.keyboard.press("ArrowRight")
    pg.wait_for_timeout(500)
    assert shown(pg) == said(pg)[:-1] == "Driver leaving a box"
    pg.locator("simple-status-card .shot").click()
    pg.wait_for_timeout(200)
    assert pg.url.endswith("/demo/?clip=3") and calls(pg) == []


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
def test_a_week_away_a_leak_movement_and_the_hours_without_power_stand_on_the_line(page, engine):
    pg = page("I", engine=engine)
    pg.wait_for_timeout(600)
    assert "Out 6 days" in top(pg)
    assert said(pg) == "Water at the kitchen sink, someone came in, 4 more."
    assert pg.locator("simple-status-card .seg.gap").count() == 1 and pg.locator("simple-status-card .ev.bad").count() == 1
    assert shown(pg) == "Gardener raking by the fence" and pg.locator("simple-status-card .name.at").inner_text() == "Mon 2:12 PM", "the newest picture, not the newest dot"
    slot = pg.locator("simple-status-card .slot")
    pg.locator("simple-status-card .line").focus()
    seen = []
    for _ in range(4):
        pg.keyboard.press("ArrowLeft")
        pg.wait_for_timeout(450)
        seen.append(f"{said(pg)} {shown(pg)}." if pg.locator("simple-status-card .saw").count() else " ".join(f"{said(pg)} {slot.inner_text()}".split()))
    # The neighbour, the back door she unlocked twice and what moved in two rooms are one mark: when, for how long, and who.
    assert seen == ["Someone came in for 20 min. Neighbour with a watering can.", "The house was offline for 3 h 30 min.", "Water at the kitchen sink, now dry.", "Driver leaving a box."]
    assert pg.locator("simple-status-card .ev img[src='/demo/neighbour.svg']").count() == 1
    assert pg.evaluate("document.documentElement.scrollWidth <= innerWidth") and calls(pg) == []


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
@pytest.mark.parametrize("screen", ["phone", "folded", "small"])
def test_a_door_and_then_movement_inside_is_someone_inside_on_every_phone(page, engine, screen):
    w, h = SCREENS[screen]
    pg = page("F", engine=engine, width=w, height=h)
    assert said(pg) == "All quiet."
    put = """(l) => { const h = hassNow(), at = new Date(Date.now()).toISOString(), states = { ...h.states }; for (const [e, s] of l) states[e] = { ...states[e], state: s, last_changed: at, last_updated: at }; setHass({ ...h, states }); }"""
    pg.evaluate(put, [["lock.back_door", "unlocked"]])
    pg.wait_for_timeout(300)
    pg.evaluate(put, [["lock.back_door", "locked"]])
    pg.wait_for_timeout(700)
    assert said(pg) == "Back door unlocked.", "a door alone is a door"
    pg.evaluate(put, [["binary_sensor.kitchen_motion", "on"]])
    pg.wait_for_timeout(900)
    assert said(pg) == "Someone is inside, since 11:20."
    assert pg.locator("simple-status-card .ev").count() == 1, "the door and the movement are one mark"
    assert " ".join(pg.locator("simple-status-card .slot").inner_text().split()) == "Back door"
    boxes = pg.evaluate("""() => { const r = card.shadowRoot, b = (s) => { const x = r.querySelector(s).getBoundingClientRect(); return [x.left, x.top, x.right, x.bottom]; };
      return { card: b('ha-card'), h1: b('h1'), slot: b('.slot'), line: b('.line'), wide: document.documentElement.scrollWidth <= innerWidth }; }""")
    left, _, right, bottom = boxes["card"]
    assert boxes["wide"] and boxes["h1"][0] >= left and boxes["h1"][2] <= right and boxes["slot"][3] <= boxes["line"][1] + 1 and boxes["line"][3] <= bottom
    assert calls(pg) == []


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
def test_more_than_ten_days_out_says_so_and_the_cat_s_kitchen_is_said_once_under_what_was_checked(page, engine):
    pg = page("L", engine=engine)
    pg.wait_for_timeout(600)
    assert "Out 10+ days" in top(pg)
    assert said(pg) == "A visit, a package, offline for more than 2 days."
    assert pg.locator("simple-status-card .hours .first").text_content().upper() == "SINCE FEB 1", "the day the ten days begin, and no hour"
    assert pg.locator("simple-status-card .seg.gap").count() == 1 and pg.locator("simple-status-card .ev").count() == 3
    on_line(pg, 0)
    assert said(pg) == "A package at the front door." and "Before Feb 1" in top(pg), "it lay there before the record begins: not “came”, and no hour"
    pg.locator("simple-status-card [data-act=now]").first.click()
    pg.wait_for_timeout(500)
    pg.locator("simple-status-card [data-act=proof]").first.click()
    pg.wait_for_timeout(500)
    shown_ = pg.locator("simple-status-card .screen").inner_text()
    assert "Movement in the kitchen is usual while nobody is home." in shown_ and "Motion" not in said(pg), shown_
    assert pg.evaluate("document.documentElement.scrollWidth <= innerWidth") and calls(pg) == []


def test_a_phone_that_bounces_out_after_the_return_does_not_take_while_you_were_out_away(page):
    pg = page("G")
    sam = """(to) => { const h = hassNow(), p = h.states['person.sam']; setHass({ ...h, states: { ...h.states, 'person.sam': { ...p, state: to[0], last_changed: new Date(Date.now() - to[1] * 60000).toISOString() } } }); }"""
    assert "Out 9:06 – 5:26" in top(pg)
    pg.evaluate(sam, ["not_home", 4])  # out again, four minutes ago: the phone lost its way, or the bins went out
    pg.wait_for_timeout(700)
    assert "Out 9:06 – 5:26" in top(pg) and said(pg) == "2 visits, a package."
    pg.evaluate("() => { const now = Date.now; Date.now = () => now() + 2 * 60000; card._tick(); }")  # two minutes on, six in all: nobody is home, and the screen says that
    pg.wait_for_timeout(700)
    assert "Out since" in top(pg)
    pg.evaluate(sam, ["home", 0])
    pg.wait_for_timeout(700)
    assert "Out 9:06 – 5:26" in top(pg) and pg.locator("simple-status-card .ev img").count() == 3


def test_the_words_under_the_trip_s_headline_are_controls_too(page):
    pg = page("E")
    pg.evaluate("""() => { const h = hassNow(), on = (e) => ({ ...h.states[e], state: 'on', last_changed: new Date(Date.now()).toISOString() }); setHass({ ...h, states: { ...h.states, 'light.hall': on('light.hall'), 'light.office': on('light.office') } }); }""")
    pg.wait_for_timeout(700)
    assert "2 rooms lit" in top(pg)
    pg.locator("simple-status-card .when [data-k=lit]").click()
    pg.wait_for_timeout(700)
    go = pg.locator("simple-status-card button.go")
    assert go.inner_text() == "Turn all off" and pg.locator("simple-status-card .shot").count() == 0
    pg.locator("simple-status-card .when [data-k='climate.home']").click()
    pg.wait_for_timeout(700)
    assert pg.locator("simple-status-card [data-act=more]").count() == 1
    pg.locator("simple-status-card .when [data-k='climate.home']").click()
    pg.wait_for_timeout(700)
    assert pg.locator("simple-status-card .shot").count() == 1 and calls(pg) == []


def test_the_trip_between_its_pictures_says_how_the_home_was_then(page):
    pg = page("H")
    b = pg.locator("simple-status-card .line").bounding_box()
    pg.mouse.click(b["x"] + b["width"] * 0.45, b["y"] + 36)
    pg.wait_for_timeout(300)
    assert past(pg) and "back door" in said(pg)
    pg.locator("simple-status-card [data-act=now]").click()
    pg.wait_for_timeout(300)
    assert "Out since 9:06" in top(pg)


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
@pytest.mark.parametrize("screen", SCREENS)
def test_a_quiet_moment_of_a_time_out_says_how_the_house_stood_then(page, engine, screen):
    w, h = SCREENS[screen]
    pg = page("F", engine, width=w, height=h)
    assert pg.locator("simple-status-card .seg.late").count() == 0  # nothing was left too long: no amber
    b = pg.locator("simple-status-card .line").bounding_box()
    pg.mouse.click(b["x"] + b["width"] * 0.45, b["y"] + b["height"] / 2)
    pg.wait_for_timeout(300)
    assert past(pg) and said(pg) == "All quiet."
    assert "°" in top(pg)
    assert pg.locator("simple-status-card .when .toks button").count() == 0  # the past is read, not touched
    m = pg.evaluate("""() => { const r = document.querySelector('simple-status-card').shadowRoot, b = (q) => { const x = r.querySelector(q).getBoundingClientRect(); return [x.left, x.top, x.right, x.bottom]; };
      return { card: b('ha-card'), h1: b('h1'), words: b('.when'), slot: b('.slot'), line: b('.line'), wide: document.documentElement.scrollWidth <= innerWidth }; }""")
    assert m["wide"] and m["words"][0] >= m["card"][0] and m["words"][2] <= m["card"][2] + 0.5, m
    assert m["words"][3] <= m["h1"][1] + 0.5 and m["h1"][3] <= m["line"][1] + 0.5, m  # over the sentence, on one row
    assert m["words"][3] - m["words"][1] <= 22, m
    pg.locator("simple-status-card [data-act=now]").click()
    pg.wait_for_timeout(300)
    assert "Out since 9:06" in top(pg) and calls(pg) == []


def test_a_loose_end_comes_before_the_pictures(page):
    pg = page("H")
    assert pg.locator("simple-status-card button.go").inner_text() == "Lock the back door" and pg.locator("simple-status-card .shot").count() == 0
    assert "nobody" not in said(pg) and pg.locator("simple-status-card p.body").count() == 0
    on_line(pg, 0)
    assert shown(pg) == "Someone walking a dog past" and pg.locator("simple-status-card button.go").count() == 0
    b = pg.locator("simple-status-card .line").bounding_box()
    pg.mouse.click(b["x"] + b["width"] - 1, b["y"] + 36)
    pg.wait_for_timeout(500)
    assert pg.locator("simple-status-card button.go").count() == 1


def test_a_lock_that_fell_silent_unlocked_is_said_as_what_it_was_and_has_no_button(page):
    pg = page("J")
    assert said(pg) == "The back door was unlocked when it stopped answering at 1:12 PM."
    assert "Out since 9:06" in top(pg)
    assert pg.locator("simple-status-card button.go").count() == 0
    pg.locator("simple-status-card h1 [data-k='lock.back_door']").click()
    pg.wait_for_timeout(600)
    assert "not answering since 1:12 PM; unlocked then" in " ".join(pg.locator("simple-status-card .slot").inner_text().split())
    assert [b.inner_text() for b in pg.locator("simple-status-card button.go").all()] == ["Snooze until 5 PM"] and calls(pg) == []


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
def test_a_window_open_every_night_is_no_loose_end_and_a_dishwasher_s_door_is_no_door(page, engine):
    pg = page("K", engine=engine)
    assert said(pg) == "All is well."
    assert "The bedroom window is open, as usual at this hour." in pg.locator("simple-status-card p.body").inner_text()
    assert pg.locator("simple-status-card button.go").count() == 0 and pg.locator("simple-status-card h1 .w").count() == 0
    pg.locator("simple-status-card [data-act=proof]").first.click()
    pg.wait_for_timeout(500)
    shown = pg.locator("simple-status-card .screen").inner_text()
    assert "1 of 2 doors and windows closed" in shown and "dishwasher" not in shown.lower(), shown
    assert calls(pg) == []


SILENT = """(e) => { const h = hassNow(); setHass({ ...h, states: { ...h.states, [e]: { ...h.states[e], state: 'unavailable', last_changed: new Date(Date.now()).toISOString() } } }); }"""


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
def test_a_leak_whose_sensor_dies_wet_stays_red_with_its_button(page, engine):
    pg = page("D", engine=engine)
    pg.evaluate(SILENT, "binary_sensor.kitchen_sink_leak")
    pg.evaluate("() => { const now = Date.now; Date.now = () => now() + 45 * 60000; card._tick(); }")  # three quarters of an hour later
    pg.wait_for_timeout(600)
    assert said(pg) == "Water at the kitchen sink."
    assert "alarm" in pg.locator("simple-status-card ha-card").get_attribute("class")
    assert "The sensor has not answered since 3:12 AM." in " ".join(pg.locator("simple-status-card p.body").inner_text().split())
    assert pg.locator("simple-status-card button.go").inner_text() == "Shut off the water" and calls(pg) == []
    assert pg.evaluate("document.documentElement.scrollWidth <= innerWidth")


def test_a_tv_that_goes_silent_when_it_is_turned_off_leaves_the_sentence_at_once(page):
    pg = page("C")
    tv = "media_player.living_room_tv"
    pg.evaluate("""(e) => { const h = hassNow(); setHass({ ...h, states: { ...h.states, [e]: { ...h.states[e], state: 'on', last_changed: new Date(Date.now() - 30 * 60000).toISOString() } } }); }""", tv)
    pg.wait_for_timeout(700)
    go = pg.locator("simple-status-card button.go")
    assert said(pg).startswith("The TV is still on in the living room") and go.inner_text() == "Turn off the TV"
    pg.evaluate("(silent) => { const h = hassNow(); h.callService = async (d, s, data) => { h.calls.push([d, s, data]); eval(silent)(data.entity_id); }; }", SILENT)  # a stick powered by the TV: off, and gone
    go.click()
    pg.wait_for_timeout(900)
    assert calls(pg) == [["media_player", "turn_off", {"entity_id": tv}]]
    assert "Living room TV off, 2:10." in pg.locator("simple-status-card .slot").inner_text()
    # Never “TV off” under “the TV is still on”: what is left is what the trip tells, in the past (it came on by itself in the empty house).
    assert said(pg) == "A package, the TV was on in the living room."


@pytest.mark.parametrize("screen", SCREENS)
def test_away_clear_puts_away_what_was_seen_and_keeps_it_as_small_dots(page, screen):
    w, h = SCREENS[screen]
    pg = page("E", width=w, height=h)
    if w > h:
        pg.add_style_tag(content=".wrap { max-width: none !important }")
        pg.wait_for_timeout(400)
    look = """() => { const r = card.shadowRoot, c = r.querySelector('ha-card').getBoundingClientRect(), box = (e) => { if (!e || getComputedStyle(e).display === 'none') return null; const x = e.getBoundingClientRect(); return [x.left, x.top, x.right, x.bottom]; };
      return { card: [c.left, c.top, c.right, c.bottom], pill: box(r.querySelector('.when .corner')), marks: [...r.querySelectorAll('.line .ev')].map((e) => [e.classList.contains('old'), Math.round(e.getBoundingClientRect().width)]), pictures: r.querySelectorAll('.line .ev img').length, wide: document.documentElement.scrollWidth <= innerWidth }; }"""
    was = pg.evaluate(look)
    assert said(pg) == "2 visits, a package." and was["wide"]
    assert was["pill"] and was["pill"][2] <= was["card"][2] - 12 and was["pill"][0] > was["card"][0] + 150, "the pill stands in the corner, inside the card"
    x, y = (was["pill"][0] + was["pill"][2]) / 2, (was["pill"][1] + was["pill"][3]) / 2
    touched = lambda x, y: pg.evaluate("([x, y]) => card.shadowRoot.elementFromPoint(x, y)?.dataset?.act", [x, y])
    assert touched(x, y - 20) == touched(x, y + 18) == touched(was["pill"][0] - 14, y) == "seen", "large enough for a finger"
    assert was["marks"] == [[False, 34]] * 3 and was["pictures"] == 3
    pg.wait_for_timeout(500)
    pg.locator("simple-status-card .when .corner").click()
    pg.wait_for_timeout(600)
    now = pg.evaluate(look)
    assert said(pg) == "All quiet." and now["wide"]
    assert now["pill"] is None, "nothing left to clear"
    assert now["marks"] == [[True, 6]] * 3 and now["pictures"] == 0, "what was seen is still on the line, small"
    assert pg.locator("simple-status-card .slot .shot").count() == 0, "and nothing is shown by itself"
    # Touched, a small dot shows what it was.
    pg.locator("simple-status-card .line").focus()
    pg.keyboard.press("ArrowLeft")
    pg.wait_for_timeout(500)
    assert shown(pg) == said(pg)[:-1] == "Gardener raking by the fence"
    # It is kept: the page opened again says the same.
    pg.reload()
    pg.wait_for_selector("simple-status-card h1")
    pg.wait_for_timeout(900)
    assert said(pg) == "All quiet." and pg.locator("simple-status-card .line .ev.old").count() == 3
    # (The made-up home is new with each load and has forgotten it: this device hands its own note on, once.)
    assert [[c[0], c[1], c[2]["entity_id"]] for c in calls(pg)] == [["input_text", "set_value", "input_text.simple_status_hush"]]


@pytest.mark.parametrize("size", [(390, 844), (951, 669)])
def test_back_home_the_trip_is_told_until_it_is_closed(page, size):
    pg = page("G", width=size[0], height=size[1])
    pg.add_style_tag(content=".wrap { max-width: none !important }")
    pg.wait_for_timeout(500)
    assert "Out 9:06 – 5:26" in top(pg)
    pg.locator("simple-status-card [data-act=seen]").click()
    pg.wait_for_timeout(500)
    assert "Out " not in top(pg) and pg.locator("simple-status-card .ev").count() == 0
    pg.reload()
    pg.wait_for_selector("simple-status-card h1")
    pg.wait_for_timeout(600)
    assert "Out " not in top(pg)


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
    assert "leak sensors" in shown and "Everyone home" in shown, shown
    close = pg.locator("simple-status-card .corner")
    assert close.inner_text() == "Close", "the way out is written on it"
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
    assert names == ["look", "theme", "height", "wide", "exclude", "may_be_offline", "water_valve", "low_battery", "learn_moves", "store"]
    assert pg.evaluate("window.customCards.find((c) => c.type === 'simple-status-card').name") == "Simple Status"
    version = json.load(open("package.json"))["version"]
    assert open("dist/ha-simple-status.js").read(80).startswith(f"/*! Simple Status {version} ")


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
@pytest.mark.parametrize("width", [390, 320])
def test_not_connected_the_card_stands_where_it_last_heard_the_house_and_reads_before_it_speaks_again(page, engine, width):
    pg = page("B", engine=engine, width=width)
    before = said(pg)
    assert pg.locator("simple-status-card button.go").inner_text() == "Lock up, lights off"
    pg.evaluate("setHass({ ...hassNow(), connected: false })")
    pg.wait_for_timeout(400)
    when = pg.locator("simple-status-card .when")
    assert "Not connected" not in when.text_content(), "a blink of the connection flashes no warning"
    assert pg.locator("simple-status-card .slot button").count() == 0, "nothing can be sent"
    pg.wait_for_timeout(3200)
    assert when.text_content() == "Not connected · last heard 10:50 PM"
    assert said(pg) == before
    assert "then" in pg.locator("simple-status-card ha-card").get_attribute("class").split()
    assert float(pg.evaluate("getComputedStyle(card.shadowRoot.querySelector('h1')).opacity")) < 1, "the faded ink of an earlier moment"
    assert pg.locator("simple-status-card .top button").count() == 0, "read, not touched"
    assert pg.locator("simple-status-card .aloud").text_content() == "Not connected. Last heard from the house at 10:50 PM."
    assert pg.evaluate("document.documentElement.scrollWidth <= innerWidth")
    # Connected again: read first, then live, with the button.
    pg.evaluate("setHass({ ...hassNow(), connected: true })")
    pg.wait_for_selector("simple-status-card button.go")
    assert pg.locator("simple-status-card button.go").inner_text() == "Lock up, lights off"
    assert "then" not in (pg.locator("simple-status-card ha-card").get_attribute("class") or "").split()
    assert "Everyone home" in when.text_content() and "Not connected" not in when.text_content()
    assert calls(pg) == []


def test_a_history_that_could_not_be_read_seems_well_and_is_read_again_at_a_tap(page):
    pg = page("A")
    assert said(pg) == "All is well."
    # The connection comes back, and the recorder does not answer its questions.
    pg.evaluate("""() => { const h = hassNow(); window.asks = h.callWS;
      setHass({ ...h, connected: false });
      setHass({ ...h, connected: true, callWS: (m) => (m.type.startsWith('history/') ? Promise.reject(new Error('timeout')) : window.asks(m)) }); }""")
    pg.wait_for_function("card.shadowRoot.querySelector('h1').textContent === 'All seems well.'")
    assert "then" not in (pg.locator("simple-status-card ha-card").get_attribute("class") or "").split(), "not faded for good"
    pg.wait_for_timeout(500)
    pg.locator("simple-status-card [data-act=proof]").first.click()
    pg.wait_for_timeout(500)
    shown = pg.locator("simple-status-card .screen").inner_text()
    assert "The home’s history could not be read. Read it again" in " ".join(shown.split()), shown
    assert pg.evaluate("document.documentElement.scrollWidth <= innerWidth")
    pg.evaluate("() => { hassNow().callWS = window.asks; }")
    pg.locator("simple-status-card [data-act=again]").click()
    pg.wait_for_function("card.shadowRoot.querySelector('h1').textContent === 'All is well.'")
    assert "history" not in pg.locator("simple-status-card .screen").inner_text()


OFF = """(e) => { const h = hassNow(); setHass({ ...h, states: { ...h.states, [e]: { ...h.states[e], state: 'off', last_changed: new Date(Date.now()).toISOString() } } }); }"""


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
@pytest.mark.parametrize("width", [390, 320])
def test_the_rooms_behind_3_rooms_are_words_with_a_finger_s_height_and_each_turns_off_alone(page, engine, width):
    pg = page("A", engine=engine, width=width)
    body, cap, go = pg.locator("simple-status-card p.body"), pg.locator("simple-status-card .cap"), pg.locator("simple-status-card button.go")
    body.locator("[data-k=lit]").click()
    pg.wait_for_timeout(600)
    assert " ".join(cap.inner_text().split()) == "Lights hall, kitchen, living room" and go.inner_text() == "Turn all off"
    names = cap.locator("button.n")
    assert [n.inner_text() for n in names.all()] == ["hall", "kitchen", "living room"]
    assert pg.evaluate("document.documentElement.scrollWidth <= innerWidth")
    # A name is 20 px high: a tap just over or under it still counts, as on the other buttons of this line,
    # and no further than half way to a name on the next line.
    b = names.nth(1).bounding_box()
    assert b["height"] < 24
    reach = pg.evaluate("""() => { const r = card.shadowRoot, n = r.querySelector('.cap button.n'), a = getComputedStyle(n, '::after'); return [n.getBoundingClientRect().height - 2 * parseFloat(a.top), parseFloat(getComputedStyle(r.querySelector('.cap')).lineHeight)]; }""")
    assert 28 <= reach[0] <= reach[1], reach
    pg.mouse.click(b["x"] + b["width"] / 2, b["y"] - 4)
    pg.wait_for_timeout(600)
    assert " ".join(cap.inner_text().split()).startswith("Kitchen lights on since ") and go.inner_text() == "Turn off"
    go.click()
    pg.wait_for_timeout(900)
    assert calls(pg) == [["light", "turn_off", {"entity_id": ["light.kitchen"]}]], "one tap, and only that room"
    assert "Kitchen lights off, 7:40." in pg.locator("simple-status-card .slot").inner_text()
    # Two rooms are left: each is named in the sentence, and is a word of its own there.
    assert " ".join(body.inner_text().split()).endswith("Lights are on in the hall and the living room.")
    assert [w.inner_text() for w in body.locator("[data-k^='lights:']").all()] == ["hall", "living room"]
    body.locator("[data-k='lights:living_room']").click()
    pg.wait_for_timeout(600)
    assert " ".join(cap.inner_text().split()).startswith("Living room lights on since ") and go.inner_text() == "Turn off"
    assert pg.evaluate("document.documentElement.scrollWidth <= innerWidth") and len(calls(pg)) == 1


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
def test_a_lock_that_does_not_answer_is_a_word_and_its_name_opens_its_own_page(page, engine):
    pg = page("A", engine=engine)
    pg.evaluate(SILENT, "lock.back_door")
    pg.evaluate("() => { const now = Date.now; Date.now = () => now() + 40 * 60000; card._tick(); }")  # forty minutes later
    pg.wait_for_timeout(600)
    assert said(pg) == "All seems well."
    word, slot = pg.locator("simple-status-card p.body [data-k='lock.back_door']"), pg.locator("simple-status-card .slot")
    assert word.inner_text() == "back door" and "The back door has not answered since 7:40 PM." in " ".join(pg.locator("simple-status-card p.body").inner_text().split())
    word.click()
    pg.wait_for_timeout(600)
    assert " ".join(slot.inner_text().split()) == "Back door not answering since 7:40 PM" and pg.locator("simple-status-card button.go").count() == 0
    slot.locator("[data-act=open]").click()
    assert pg.evaluate("window.lastMoreInfo") == "lock.back_door"
    # In what was checked the same name is the same word.
    pg.locator("simple-status-card [data-act=proof]").first.click()
    pg.wait_for_timeout(500)
    row = pg.locator("simple-status-card .list [data-k='lock.back_door']")
    assert row.inner_text() == "back door" and "back door not answering" in " ".join(pg.locator("simple-status-card .list").inner_text().split())
    assert pg.evaluate("document.documentElement.scrollWidth <= innerWidth") and calls(pg) == []


def test_what_can_wait_is_a_word_too_a_battery_and_a_camera_each_with_its_own_page(page):
    pg = page("B", width=466, height=678)
    pg.locator("simple-status-card [data-act=proof]").first.click()
    pg.wait_for_timeout(500)
    later = pg.locator("simple-status-card .list li", has_text="battery")
    assert " ".join(later.inner_text().split()) == "· Back door battery 8 % · Side camera offline since 3:00 PM"
    later.locator("[data-k='sensor.back_door_battery']").click()
    pg.wait_for_timeout(600)
    slot = pg.locator("simple-status-card .slot")
    assert " ".join(slot.inner_text().split()) == "Back door battery 8 %"
    slot.locator("[data-act=open]").click()
    assert pg.evaluate("window.lastMoreInfo") == "sensor.back_door_battery"
    later.locator("[data-k='camera.side']").click()
    pg.wait_for_timeout(600)
    assert " ".join(slot.inner_text().split()) == "Side camera offline since 3:00 PM"
    assert pg.evaluate("document.documentElement.scrollWidth <= innerWidth") and calls(pg) == []


def on_the_line(pg):
    """Where the line is, and where things stand on it (px from its left)."""
    return pg.evaluate("""() => { const r = document.querySelector('simple-status-card').shadowRoot, l = r.querySelector('.line').getBoundingClientRect();
      return { x: l.left, y: l.top + 36, w: l.width, at: [...r.querySelectorAll('.ev, .dot.came')].map((e) => { const b = e.getBoundingClientRect(); return b.left + b.width / 2 - l.left; }) }; }""")


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
@pytest.mark.parametrize("screen", ["phone", "folded"])
def test_a_thing_the_finger_passes_on_a_trip_stays_until_the_finger_moves_on(page, engine, screen):
    w, h = SCREENS[screen]
    pg = page("E", engine, width=w, height=h)
    pg.evaluate("window.ticks = []; window.addEventListener('haptic', (e) => window.ticks.push(e.detail))")
    g = on_the_line(pg)
    first, box = g["at"][0], g["at"][1]
    assert first > 60 and box - first > 115, g  # room for a quiet place before the first thing and between the two
    when = lambda: top(pg)
    pg.mouse.move(g["x"] + first - 50, g["y"])
    pg.mouse.down()
    pg.wait_for_timeout(150)
    assert past(pg) and said(pg) == "All quiet."
    pg.mouse.move(g["x"] + first + 55, g["y"])  # one move, and the finger is past it
    pg.wait_for_timeout(150)
    assert "10:24 AM" in when() and shown(pg) == "Someone walking a dog past", shown(pg)
    pg.wait_for_timeout(1300)  # the finger rests, well past the thing: it stays
    pg.mouse.move(g["x"] + first + 58, g["y"])
    pg.wait_for_timeout(150)
    assert shown(pg) == "Someone walking a dog past"
    pg.mouse.move(g["x"] + first + 100, g["y"])  # and moves on (the line is stretched under it by now, and the thing stands where it rested)
    pg.wait_for_timeout(150)
    assert past(pg) and pg.locator("simple-status-card .shot").count() == 0
    pg.mouse.up()
    pg.wait_for_timeout(400)
    pg.mouse.move(g["x"] + box - 45, g["y"])
    pg.mouse.down()
    pg.mouse.move(g["x"] + box - 10, g["y"])  # the next thing: there at once
    pg.wait_for_timeout(150)
    assert shown(pg) == "Driver leaving a box"
    pg.mouse.up()
    ticks = pg.evaluate("window.ticks")  # what the Home Assistant app turns into ticks under the finger
    assert ticks == ["medium", "medium"], ticks  # one for each thing the finger came to, and nothing for the line passing
    assert calls(pg) == []


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
@pytest.mark.parametrize("screen", ["phone", "folded"])
@pytest.mark.parametrize("moment", ["E", "K"])
def test_the_sentence_keeps_its_size_and_its_place_along_the_line(page, engine, screen, moment):
    w, h = SCREENS[screen]
    pg = page(moment, engine, width=w, height=h)
    if moment == "E":
        pg.wait_for_timeout(500)
        pg.locator("simple-status-card [data-act=seen]").click()  # what happened is put away: "All quiet."
        pg.wait_for_timeout(200)
    look = lambda: pg.evaluate("() => { const e = document.querySelector('simple-status-card').shadowRoot.querySelector('h1'); return [e.innerText, getComputedStyle(e).fontSize, Math.round(e.getBoundingClientRect().top)]; }")
    now, g = look(), on_the_line(pg)
    assert now[0] in ("All quiet.", "All is well.")
    for x in [0.03 * g["w"], 0.45 * g["w"]]:  # between the things on it
        pg.mouse.move(g["x"] + x, g["y"])
        pg.mouse.down()
        pg.wait_for_timeout(120)
        assert look() == [now[0].replace("is well", "was well"), *now[1:]], x
        pg.mouse.up()


CARD = "document.querySelector('simple-status-card')"


def zoom_of(pg):
    return pg.evaluate(f"() => {{ const z = {CARD}._zoom; return {{ on: z.on, k: z.k }}; }}")


def under(pg):
    """The words under the line that can be read, in order."""
    return pg.evaluate(f"() => [...{CARD}.shadowRoot.querySelectorAll('.hours span')].filter((e) => getComputedStyle(e).opacity > 0.9).map((e) => e.innerText.toLowerCase())")


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
@pytest.mark.parametrize("screen", ["phone", "folded"])
def test_a_finger_that_rests_on_the_line_stretches_it_and_moving_off_shrinks_it(page, engine, screen):
    w, h = SCREENS[screen]
    pg = page("I", engine, width=w, height=h)  # a week away: six things, some of them one picture with a count
    ring = lambda: pg.evaluate(f"() => {{ const r = {CARD}.shadowRoot, l = r.querySelector('.line').getBoundingClientRect(), b = r.querySelector('.ev.sel').getBoundingClientRect(); return b.left + b.width / 2 - l.left; }}")
    picked = lambda: pg.evaluate(f"() => {CARD}._pick")
    g, words = on_the_line(pg), under(pg)
    crowd = pg.evaluate(f"() => {{ const r = {CARD}.shadowRoot, l = r.querySelector('.line').getBoundingClientRect(), b = r.querySelector('.ev i').parentElement.getBoundingClientRect(); return b.left + b.width / 2 - l.left; }}")
    finger = crowd + 3
    pg.mouse.move(g["x"] + g["at"][0], g["y"])
    pg.mouse.down()
    pg.wait_for_timeout(1000)
    assert not zoom_of(pg)["on"] and picked() is not None  # at rest on a picture that stands by itself: nothing to tell apart
    pg.mouse.up()
    pg.mouse.move(g["x"] + finger, g["y"])
    pg.mouse.down()
    pg.wait_for_timeout(200)
    assert on_the_line(pg)["at"] == pytest.approx(g["at"], abs=1.5) and not zoom_of(pg)["on"]  # a touch alone moves nothing
    first = picked()
    assert first is not None
    pg.wait_for_timeout(900)  # it rests
    assert zoom_of(pg) == {"on": True, "k": 1}
    assert picked() == first and abs(ring() - finger) <= 1.5, (ring(), finger)  # what it holds stays under it
    assert pg.locator("simple-status-card .ev i").count() == 0  # each by itself
    fine = under(pg)
    assert fine != words and len(fine) >= 3 and any(t.endswith((" am", " pm")) for t in fine), fine
    boxes = pg.evaluate(f"() => [...{CARD}.shadowRoot.querySelectorAll('.hours span')].map((e) => {{ const b = e.getBoundingClientRect(); return [b.left, b.right]; }})")
    assert all(b[0] - a[1] > 6 for a, b in zip(boxes, boxes[1:])) and boxes[0][0] >= g["x"] - 1 and boxes[-1][1] <= g["x"] + g["w"] + 1, boxes  # none on another, none off the card
    pg.mouse.move(g["x"] + 30, g["y"], steps=12)
    pg.wait_for_timeout(100)
    assert zoom_of(pg)["on"]  # as far as the stretch goes
    pg.mouse.move(g["x"] + 3, g["y"], steps=4)  # off its end
    pg.wait_for_timeout(400)
    assert zoom_of(pg)["k"] == 0 and under(pg) == words
    assert on_the_line(pg)["at"] == pytest.approx(g["at"], abs=1.5) and "Thu" in top(pg)
    pg.wait_for_timeout(700)  # and resting there: a quiet first day, the line stays whole
    assert zoom_of(pg) == {"on": False, "k": 0}
    pg.mouse.up()
    pg.wait_for_timeout(400)
    assert zoom_of(pg) == {"on": False, "k": 0} and under(pg) == words
    assert calls(pg) == []


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
def test_the_day_line_is_stretched_under_a_finger_that_rests(page, engine):
    pg = page("M", engine)
    g, hours = on_the_line(pg), under(pg)
    gardener, gate = g["at"][1], g["at"][3]
    slot = pg.locator("simple-status-card .slot")
    pg.mouse.move(g["x"] + gardener, g["y"])
    pg.mouse.down()
    pg.wait_for_timeout(1100)
    assert zoom_of(pg) == {"on": False, "k": 0} and "Gardener" in words(pg)  # two dots, far enough apart
    pg.mouse.up()
    pg.locator("simple-status-card [data-act=now]").click()
    pg.wait_for_timeout(500)
    pg.mouse.move(g["x"] + gate, g["y"])
    pg.mouse.down()
    pg.wait_for_timeout(1100)
    assert zoom_of(pg) == {"on": True, "k": 1} and "side gate" in words(pg)  # the evening: who came by, now, and what comes next
    assert min(abs(x - gate) for x in on_the_line(pg)["at"]) <= 1.5 and abs(knob_of(pg)["x"] - gate) <= 1.5
    assert "8 pm" in under(pg), under(pg)
    pg.mouse.move(g["x"] + gate - 48, g["y"], steps=16)
    pg.wait_for_timeout(300)
    drawn(pg)
    assert top(pg).startswith("7:"), top(pg)  # 48 px are half an hour; on the whole line it is three hours
    pg.mouse.up()
    pg.wait_for_timeout(900)
    assert zoom_of(pg) == {"on": True, "k": 1} and under(pg)[-1] == "now", under(pg)  # what is shown stays to be seen, and the day ends at now
    pg.locator("simple-status-card [data-act=now]").click()
    pg.wait_for_timeout(900)
    assert zoom_of(pg) == {"on": False, "k": 0} and under(pg) == hours, under(pg)  # at now the whole day again
    assert calls(pg) == []


def drawn(pg):
    """What the finger did last is on the screen (a slow machine takes longer for a frame than a fixed wait)."""
    pg.evaluate("() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))))")


def knob_of(pg):
    """Where the knob is on the line, how wide its ring is, and whether it is the ring to look through."""
    return pg.evaluate(f"() => {{ const r = {CARD}.shadowRoot, l = r.querySelector('.line').getBoundingClientRect(), e = r.querySelector('.knob'), b = e.getBoundingClientRect(); return {{ x: b.left + b.width / 2 - l.left, w: b.width, lens: e.classList.contains('lens'), left: b.left - 2, right: b.right + 2 }}; }}")


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
@pytest.mark.parametrize("moment,screen", [("I", "folded"), ("I", "small"), ("M", "phone")])
def test_the_knob_slides_with_the_finger_and_clicks_into_place(page, engine, moment, screen):
    w, h = SCREENS[screen]
    pg = page(moment, engine, width=w, height=h)
    g, things = on_the_line(pg), pg.evaluate(f"() => ({CARD}._trip ? {CARD}._spots : {CARD}._dots).map((s) => s.x)")
    rest = knob_of(pg)
    assert not rest["lens"] and rest["w"] == pytest.approx(14, abs=0.5)
    pg.mouse.move(g["x"] + g["w"] - 3, g["y"])
    pg.mouse.down()
    pg.wait_for_timeout(350)
    end = knob_of(pg)
    assert end["lens"] and end["right"] <= w and abs(end["x"] - g["w"]) <= 4, end  # on the screen also at the line's end
    was = end["x"]
    for x in range(int(g["w"]) - 6, 4, -3):  # all the way back
        pg.mouse.move(g["x"] + x, g["y"])
        drawn(pg)
        k = knob_of(pg)["x"]
        assert abs(k - x) <= 13 and -0.6 <= was - k <= 10, (x, was, k)  # with the finger, no jump, never back
        if min(abs(t - x) for t in things) <= 1.5:
            assert min(abs(t - k) for t in things) <= 1, (x, k, things)  # it clicks into place
        was = k
    # Let go on a thing: the ring stays on it, and there is one ring.
    pg.mouse.move(g["x"] + things[-1] + 2, g["y"])
    pg.mouse.up()
    pg.wait_for_timeout(400)
    k, at = knob_of(pg), on_the_line(pg)["at"]  # (the line of the day ends at now by then)
    assert k["lens"] and min(abs(k["x"] - x) for x in at) <= 1, (k, at)  # (where its picture is)
    assert pg.locator("simple-status-card .ev.sel:not(.held)").count() == 0
    assert calls(pg) == []


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
def test_a_visit_the_finger_passes_on_the_day_line_stays_until_the_finger_moves_on(page, engine):
    pg = page("M", engine)
    g = on_the_line(pg)
    gardener = g["at"][1]  # 2:12 PM; the next dot is hours on
    assert g["at"][2] - gardener > 40, g
    slot = pg.locator("simple-status-card .slot")
    pg.mouse.move(g["x"] + gardener - 9, g["y"])
    pg.mouse.down()
    pg.wait_for_timeout(150)
    assert "Gardener" not in words(pg)  # a dot is found from 7 px
    pg.mouse.move(g["x"] + gardener + 20, g["y"])  # one move, and the finger is past it
    pg.wait_for_timeout(150)
    assert "Gardener raking by the fence" in words(pg)
    pg.wait_for_timeout(1300)
    pg.mouse.move(g["x"] + gardener + 23, g["y"])
    pg.wait_for_timeout(150)
    assert "Gardener raking by the fence" in words(pg)  # while the finger rests
    pg.mouse.move(g["x"] + gardener + 38, g["y"])
    pg.wait_for_timeout(150)
    assert "Gardener" not in words(pg) and past(pg)
    pg.mouse.up()
    assert calls(pg) == []


LINE = f"{CARD}.shadowRoot.querySelector('.line')"


def tall(pg):
    """A page that can be scrolled, with room over the card and under it; what the line hears of a finger is kept."""
    pg.evaluate(f"""() => {{ document.body.style.padding = '400px 0 1500px'; scrollTo(0, 300);
      window.heard = []; for (const t of ['pointerdown', 'pointercancel', 'pointerup']) {LINE}.addEventListener(t, () => heard.push(t)); }}""")
    pg.wait_for_timeout(200)
    return pg.evaluate(f"() => {{ const b = {LINE}.getBoundingClientRect(); return {{ x: b.left, y: b.top + 36, w: b.width, top: scrollY }}; }}")


@pytest.mark.parametrize("moment,screen", [("I", "folded"), ("I", "small"), ("M", "phone"), ("E", "unfolded")])
@pytest.mark.parametrize("way", [-1, 1])
def test_a_finger_on_the_line_never_scrolls_the_page_however_it_strays(page, moment, screen, way):
    w, h = SCREENS[screen]
    pg = page(moment, "chromium", width=w, height=h)  # (the one engine here whose fingers can be played for real)
    g = tall(pg)
    cdp = pg.context.new_cdp_session(pg)
    touch = lambda kind, x=0, y=0: cdp.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": [] if kind == "touchEnd" else [{"x": x, "y": y}]})
    # From the knob at now, first straight up or down and then along: as a thumb goes that swings from its root.
    x, y = g["x"] + (g["w"] + 6 if moment == "I" else knob_of(pg)["x"]), g["y"]
    touch("touchStart", x, y)
    for i in range(1, 13):
        touch("touchMove", x, y + way * i * 7)
        pg.wait_for_timeout(16)
    for i in range(1, 26):
        touch("touchMove", x - i * 6, y + way * (84 + i))
        pg.wait_for_timeout(16)
    pg.wait_for_timeout(120)
    assert pg.evaluate("scrollY") == g["top"] and pg.evaluate("heard") == ["pointerdown"]
    assert abs(knob_of(pg)["x"] - (x - 150 - g["x"])) <= 13  # the line has gone along
    touch("touchEnd")
    pg.wait_for_timeout(100)
    assert pg.evaluate("scrollY") == g["top"] and pg.evaluate("heard") == ["pointerdown", "pointerup"]
    # Beside the line the page scrolls as ever.
    up = pg.evaluate(f"() => {{ const b = {CARD}.shadowRoot.querySelector('h1').getBoundingClientRect(); return [b.left + 40, b.top + 10]; }}")
    touch("touchStart", *up)
    for i in range(1, 13):
        touch("touchMove", up[0], up[1] - i * 8)
        pg.wait_for_timeout(16)
    touch("touchEnd")
    pg.wait_for_timeout(200)
    assert pg.evaluate("scrollY") > g["top"] + 40
    assert calls(pg) == []


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
@pytest.mark.parametrize("moment,screen", [("I", "folded"), ("I", "small"), ("M", "phone"), ("I", "unfolded sideways")])
def test_the_line_is_taken_from_edge_to_edge_and_keeps_the_finger_for_itself(page, engine, moment, screen):
    w, h = SCREENS[screen]
    pg = page(moment, engine, width=w, height=h)
    g = tall(pg)
    assert pg.evaluate(f"getComputedStyle({LINE}).touchAction") == "none"
    on = lambda x, y: pg.evaluate(f"([x, y]) => {CARD}.shadowRoot.elementFromPoint(x, y)?.className", [x, y])
    for x in (g["x"] - 14, g["x"] + 5, g["x"] + g["w"] / 2, g["x"] + g["w"] - 5, g["x"] + g["w"] + 14):
        for y in (g["y"] - 34, g["y"], g["y"] + 34):
            assert on(x, y).split()[0] == "line", (x, y)
    assert on(g["x"] + g["w"] / 2, g["y"] + 44).split()[0] == "line"  # and a little under it (not in the corners: they are round)
    # What stands over it is still touched for itself, and nothing hangs over the card's edge.
    over = pg.evaluate(f"() => {{ const r = {CARD}.shadowRoot, s = r.querySelector('.slot').getBoundingClientRect(), c = r.querySelector('ha-card').getBoundingClientRect(); return {{ slot: s.height ? [s.left + s.width / 2, s.bottom - 4] : null, card: [c.left, c.right, c.bottom] }}; }}")
    assert over["slot"] is None or (on(*over["slot"]) or "").split()[:1] != ["line"]
    assert over["card"][0] <= g["x"] - 20 and over["card"][1] >= g["x"] + g["w"] + 20 and over["card"][2] >= g["y"] + 48
    assert pg.evaluate("document.documentElement.scrollWidth <= innerWidth")
    # Where a browser asks the page instead of the style: the finger's moves are kept from it while the line has the finger.
    kept = lambda: pg.evaluate(f"() => !{LINE}.dispatchEvent(new Event('touchmove', {{ bubbles: true, cancelable: true }}))")
    assert not kept()
    pg.mouse.move(g["x"] + g["w"] + 7, g["y"])  # the outer half of the knob at now
    pg.mouse.down()
    pg.mouse.move(g["x"] + g["w"] / 2, g["y"] - 60, steps=6)
    pg.wait_for_timeout(350)  # (after a jump the knob glides)
    assert kept() and abs(knob_of(pg)["x"] - g["w"] / 2) <= 13
    pg.mouse.up()
    assert not kept() and calls(pg) == []


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
@pytest.mark.parametrize("moment,put_away", [("E", True), ("E", False), ("I", False)])
def test_nothing_on_the_line_blinks_while_a_finger_goes_to_and_fro_over_it(page, engine, moment, put_away):
    pg = page(moment, engine, width=466, height=678)
    if put_away:
        pg.locator("simple-status-card .when .corner").click()
        pg.wait_for_timeout(700)
    g = on_the_line(pg)
    look = lambda: pg.evaluate(f"""() => [...{CARD}.shadowRoot.querySelectorAll('.line .ev')].map((e) => {{ const s = getComputedStyle(e), b = e.getBoundingClientRect();
      return {{ ink: s.backgroundColor, picture: !!e.querySelector('img'), rings: (s.boxShadow.match(/rgb/g) || []).length, w: b.width, base: e.offsetWidth, told: e.classList.contains('held') }}; }})""")
    spots = pg.evaluate(f"() => {CARD}._spots.map((s) => s.x)")
    x = spots[len(spots) // 2]
    pg.mouse.move(g["x"] + x - 55, g["y"])
    pg.mouse.down()
    pg.wait_for_timeout(200)
    first = look()
    told = 0
    for i in [*range(-54, 60, 6), *range(60, -60, -6)]:  # as a thumb does that looks for something
        pg.mouse.move(g["x"] + x + i, g["y"])
        drawn(pg)
        now = look()
        assert len(now) == len(first)
        for e, was in zip(now, first):
            assert (e["ink"], e["picture"], e["base"], e["rings"]) == (was["ink"], was["picture"], was["base"], 1), (i, e, was)  # one look, and no ring of its own
            assert e["base"] - 0.5 <= e["w"] <= e["base"] * 1.8 + 0.5, (i, e)
            told += e["told"]
    assert told > 12
    # Let go on it: the knob is the ring around it, and what it stands on fits in.
    pg.mouse.move(g["x"] + x, g["y"])
    pg.mouse.up()
    pg.wait_for_timeout(500)
    held = [e for e in look() if e["told"]]
    assert len(held) == 1 and held[0]["base"] < held[0]["w"] < 39 and knob_of(pg)["lens"], held
    assert calls(pg) == [] or put_away


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
@pytest.mark.parametrize("size", [(382, 678), (430, 800), (375, 667), (669, 951)])
@pytest.mark.parametrize("moment", "AEGIMTX")
def test_the_line_never_moves_under_the_finger_whatever_is_told_over_it(page, engine, size, moment):
    pg = page(moment, engine, width=size[0], height=size[1])
    g = on_the_line(pg)
    tops = set()
    pg.mouse.move(g["x"] + g["w"] - 4, g["y"])
    pg.mouse.down()
    for x in range(int(g["w"]) - 4, 4, -9):
        pg.mouse.move(g["x"] + x, g["y"])
        drawn(pg)
        tops.add(round(pg.evaluate(f"{LINE}.getBoundingClientRect().top")))
    pg.mouse.up()
    assert max(tops) - min(tops) <= 1 and abs(min(tops) + 36 - g["y"]) <= 1, tops
    assert calls(pg) == []


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
def test_a_button_that_comes_to_mean_something_else_under_the_finger_does_nothing(page, engine):
    pg = page("B", engine)
    go = pg.locator("simple-status-card button.go")
    b = go.bounding_box()
    pg.mouse.move(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2)
    pg.mouse.down()
    # The door is locked by hand meanwhile: "Lock up, lights off" becomes "Turn off the garage lights".
    pg.evaluate("""() => { const h = hassNow(); setHass({ ...h, states: { ...h.states, 'lock.back_door': { ...h.states['lock.back_door'], state: 'locked', last_changed: new Date(Date.now()).toISOString() } } }); }""")
    pg.wait_for_timeout(700)
    assert go.inner_text() != "Lock up, lights off"
    pg.mouse.up()
    pg.wait_for_timeout(500)
    assert calls(pg) == []


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
def test_a_word_that_is_written_anew_under_the_finger_is_still_touched(page, engine):
    pg = page("C", engine)
    word = pg.locator("simple-status-card p.body [data-k='vacuum.robot']")
    b = word.bounding_box()
    pg.mouse.move(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2)
    pg.mouse.down()
    pg.evaluate("""() => { const h = hassNow(), e = 'sensor.robot_progress'; setHass({ ...h, states: { ...h.states, [e]: { ...h.states[e], state: '63', last_changed: new Date(Date.now()).toISOString() } } }); }""")
    pg.wait_for_timeout(400)
    assert "63" in word.inner_text()
    pg.mouse.up()
    pg.wait_for_timeout(500)
    assert "Robot" in pg.locator("simple-status-card .slot").inner_text() and calls(pg) == []


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
@pytest.mark.parametrize("screen", ["phone", "folded", "small", "unfolded"])
def test_the_small_things_behind_one_dot_are_the_sentence_and_the_dot_keeps_its_face(page, engine, screen):
    w, h = SCREENS[screen]
    pg = page("X", engine, width=w, height=h)
    g = on_the_line(pg)
    faces = lambda: pg.evaluate(f"() => [...{CARD}.shadowRoot.querySelectorAll('.line .ev')].map((e) => e.className.replace(/ (sel|held)/g, '') + (e.querySelector('img')?.src || ''))")
    was, heard = faces(), []
    pg.mouse.move(g["x"] + g["w"] - 4, g["y"])
    pg.mouse.down()
    for x in range(int(g["w"]) - 4, 2, -3):
        pg.mouse.move(g["x"] + x, g["y"])
        drawn(pg)
        if not heard or heard[-1] != said(pg):
            heard.append(said(pg))
        assert faces() == was, x
    pg.mouse.up()
    told = " | ".join(heard)
    assert "Motion in the garage." in told and "A visit, music in the kitchen, TV in the living room." in told and "The TV was on in the living room 3 times." in told, told
    assert calls(pg) == [] and pg.evaluate("document.documentElement.scrollWidth <= innerWidth")


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
@pytest.mark.parametrize("moment", "AFKW")
def test_the_small_line_is_one_row_in_any_font_and_the_sentence_under_it_stays(page, engine, moment):
    pg = page(moment, engine, width=360, height=740)
    pg.evaluate(f"() => {{ const s = document.createElement('style'); s.textContent = '.when {{ letter-spacing: .14em }}'; {CARD}.shadowRoot.append(s); }}")  # (a wide font, as some phones have)
    look = lambda: pg.evaluate(f"() => {{ const r = {CARD}.shadowRoot, t = (q) => r.querySelector(q).getBoundingClientRect(); return [Math.round(t('.when').height), Math.round(t('h1').top - t('ha-card').top)]; }}")
    pg.wait_for_timeout(200)
    rest, g = look(), on_the_line(pg)
    assert rest[0] == 20, rest
    for x in (0.03, 0.2, 0.5):
        pg.mouse.move(g["x"] + x * g["w"], g["y"])
        pg.mouse.down()
        pg.wait_for_timeout(150)
        assert look() == rest, x
        pg.mouse.up()
    # What is seen of it is whole words, and the hour is among them.
    seen = pg.evaluate(f"() => {{ const r = {CARD}.shadowRoot, c = r.querySelector('.toks').getBoundingClientRect(); return [...r.querySelectorAll('.when .tk')].map((e) => {{ const b = e.getBoundingClientRect(); return [e.textContent, b.top < c.bottom, b.right <= c.right + 1]; }}); }}")
    assert seen[0][1] and all(whole for _, shown_, whole in seen if shown_), seen


# Every room lit from 4 PM to midnight, on each of the last ten days, as a home does it that lights itself while nobody is there.
EVENINGS = """() => { const h = hassNow(), was = h.callWS, day = 86400, l = Object.keys(h.states).filter((e) => e.startsWith('light.')), now = Date.now() / 1000;
  const at = (d, hour) => { const x = new Date((now - d * day) * 1000).toLocaleDateString('en-CA', { timeZone: 'America/Chicago' }); return Date.parse(x + 'T00:00:00-06:00') / 1000 + hour * 3600; };
  const rows = []; for (let d = 11; d >= 0; d--) rows.push([at(d, 16), 'on'], [at(d, 24), 'off']);
  const past = rows.filter((r) => r[0] <= now), last = past[past.length - 1], st = { ...h.states };
  for (const e of l) st[e] = { ...st[e], state: last[1], last_changed: new Date(last[0] * 1000).toISOString(), last_updated: new Date(last[0] * 1000).toISOString() };
  setHass({ ...h, states: st, callWS: async (m) => { const r = await was(m); if (m.type === 'history/history_during_period') { const a = Date.parse(m.start_time) / 1000; for (const e of m.entity_ids) if (l.includes(e)) r[e] = past.filter((x) => x[0] >= a).map((x) => ({ s: x[1], lu: x[0] })); } return r; } });
  card._read(); }"""
# The words of the small line that can be SEEN: a word that has no room is still on the page, on a row that is cut off. Ten rooms are lit: the widest it gets.
IN_SIGHT = """() => { const r = card.shadowRoot, l = [...r.querySelectorAll('.when .tk')];
  for (const e of l) { const t = e.querySelector('b, span, button'); if (/^\\d+ rooms? lit$/.test(t.textContent)) t.textContent = '10 rooms lit'; }
  const box = r.querySelector('.toks').getBoundingClientRect();
  return l.map((e) => { const b = e.getBoundingClientRect(); return [e.textContent.replace(/^·|›$/g, '').trim(), b.top < box.bottom - 6 && b.right <= box.right + 1.5]; }); }"""


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
@pytest.mark.parametrize("width", [320, 370, 466])
def test_how_many_rooms_were_lit_is_seen_at_every_moment_of_a_trip(page, engine, width):
    # (With yesterday written out, "9 rooms lit" fitted and "10 rooms lit" did not: no light seemed to be on then.)
    pg = page("I", engine=engine, width=width, height=678)
    pg.evaluate(EVENINGS)
    pg.wait_for_timeout(900)
    assert ["10 rooms lit", True] in pg.evaluate(IN_SIGHT)
    lit = []
    for half in range(1, 48 * 5):  # each half hour of the five days before, as a finger there finds it
        pg.evaluate("(t) => { card._scrub = Date.now() / 1000 - t; card._pick = null; card._render(); }", half * 1800)
        words = pg.evaluate(IN_SIGHT)
        assert words[0][1], words
        for text, seen in words[1:]:
            assert seen or ((width == 320 or words[0][0].startswith("By ")) and "°" in text), words  # (on the smallest phone the temperature is what gives way)
        lit += [words[0][0]] if any(text == "10 rooms lit" for text, _ in words) else []
    pg.evaluate("card._toNow()")
    assert len(lit) > 60 and len({t.removeprefix("By ").split(" ")[0] for t in lit if t.removeprefix("By ")[0].isalpha()}) >= 4, "the afternoons and evenings of each day"


PAGE = """() => { const r = card.shadowRoot, c = getComputedStyle(r.querySelector('ha-card')); return { page: getComputedStyle(document.querySelector('hui-view-background')).backgroundColor, card: c.backgroundColor, round: c.borderTopLeftRadius, ink: c.color, own: card.hasAttribute('own') }; }"""
PAPER, INK, RED, CLEAR = "rgb(245, 241, 232)", "rgb(18, 19, 21)", "rgb(158, 27, 18)", "rgba(0, 0, 0, 0)"


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
def test_on_a_page_of_its_own_the_page_is_the_paper(page, engine):
    for moment, tint in (("C", PAPER), ("A", INK), ("D", RED)):
        pg = page(moment, engine=engine, own=True)
        g = pg.evaluate(PAGE)
        assert g["own"] and g["page"] == tint and g["card"] == CLEAR and g["round"] == "0px", g
        assert pg.evaluate("document.documentElement.scrollWidth <= innerWidth")
    # Day comes while it is looked at; then the card leaves, and the page is as it was.
    pg.evaluate("() => { const h = hassNow(); setHass({ ...h, themes: { ...h.themes, darkMode: false }, states: { ...h.states, 'binary_sensor.kitchen_leak': { ...h.states['binary_sensor.kitchen_leak'], state: 'off' } } }); }")
    pg.wait_for_timeout(500)
    assert pg.evaluate(PAGE)["page"] in (PAPER, RED)
    pg = page("A", engine=engine, own=True)
    pg.evaluate("() => { const h = hassNow(); setHass({ ...h, themes: { ...h.themes, darkMode: false } }); }")
    pg.wait_for_timeout(500)
    assert pg.evaluate(PAGE)["page"] == PAPER
    pg.evaluate("card.remove()")
    assert pg.evaluate("getComputedStyle(document.querySelector('hui-view-background')).backgroundColor") == CLEAR


def test_a_page_with_a_background_of_its_own_keeps_it_and_the_card_its_frame(page):
    pg = page("A", own=True)
    pg.evaluate("() => { document.querySelector('hui-view-background').style.setProperty('--view-background', 'rgb(1, 2, 3)'); const at = card.parentNode; card.remove(); at.append(card); }")
    pg.wait_for_timeout(500)
    g = pg.evaluate(PAGE)
    assert not g["own"] and g["page"] == "rgb(1, 2, 3)" and g["card"] == INK and g["round"] == "28px", g


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
@pytest.mark.parametrize("width", [320, 370, 466])
def test_what_was_checked_is_behind_a_hairline_that_a_finger_finds(page, engine, width):
    pg = page("A", engine=engine, width=width, height=678, own=True)
    g = pg.evaluate("""() => { const m = card.shadowRoot.querySelector('.more'), b = m.getBoundingClientRect(), line = card.shadowRoot.querySelector('.when').getBoundingClientRect(), i = getComputedStyle(m, '::before'); return { left: b.left, right: b.right, top: b.top, end: line.right, ink: parseFloat(i.width), stroke: parseFloat(i.borderRightWidth), name: m.getAttribute('aria-label') }; }""")
    assert g["ink"] <= 6 and g["stroke"] <= 1.5 and g["name"] == "What was checked", g
    assert g["right"] >= g["end"] - 1 and g["right"] - g["left"] >= 22, "all that is left of the line is its button"
    hit = "([x, y]) => card.shadowRoot.elementFromPoint(x, y)?.closest('[data-act]')?.dataset.act || null"
    for x, y in ((g["left"] + 4, g["top"] - 10), (g["left"] + 6, g["top"] + 10), (g["left"] + 8, g["top"] + 26), (g["end"] - 4, g["top"] + 10)):
        assert pg.evaluate(hit, [x, y]) == "proof", (x, y)
    pg.mouse.click(g["end"] - 6, g["top"] + 8)
    pg.wait_for_timeout(500)
    assert "locked" in pg.locator("simple-status-card .list").inner_text() and pg.locator("simple-status-card .more").count() == 0
    pg.locator("simple-status-card .corner").click()
    pg.wait_for_timeout(500)
    assert pg.locator("simple-status-card .list").count() == 0 and pg.locator("simple-status-card .more").count() == 1 and calls(pg) == []


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
def test_on_an_open_foldable_held_sideways_a_picture_is_no_strip(page, engine):
    pg = page("E", engine=engine, width=660, height=520, own=True)
    for hour in (None, "ArrowLeft", "ArrowLeft"):
        if hour:
            pg.locator("simple-status-card .line").focus()
            pg.keyboard.press(hour)
            pg.wait_for_timeout(500)
        g = pg.evaluate("() => { const r = card.shadowRoot, b = (s) => r.querySelector(s).getBoundingClientRect(), s = b('.shot'), h = b('h1'), l = b('.line'); return { w: s.width, h: s.height, beside: h.right <= s.left, over: s.bottom <= l.top + 1 }; }")
        assert g["beside"] and g["over"] and g["h"] >= 0.7 * g["w"], g
