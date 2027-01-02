"""The looks: each says the same home in its own form, on every screen, and a finger never does more than it meant to."""
import pytest

LOOKS = ["one-line", "pages", "one-thing", "margin"]
SIZES = {"small": (320, 568), "folded": (370, 560), "zoomed": (285, 430), "open": (669, 951), "sideways": (951, 669)}
ALL = pytest.mark.parametrize("look", LOOKS)
OWN = pytest.mark.parametrize("own", [True, False], ids=["page", "card"])

# Every word and every control that is on the screen: inside the card, not cut off by it, and nothing lying on a button.
OUT = """() => { const r = card.shadowRoot, box = r.querySelector('ha-card').getBoundingClientRect(), out = [], seen = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const w = document.createTreeWalker(r.querySelector('.screen'), NodeFilter.SHOW_TEXT);
  while (w.nextNode()) { const p = w.currentNode.parentElement; if (!w.currentNode.data.trim() || p.closest('.aloud, [inert], .list, .toks') || !seen(p)) continue;
    if (p.closest('.corner') && p.closest('.corner').getBoundingClientRect().width < 3) continue;
    const g = document.createRange(); g.selectNodeContents(w.currentNode); const b = g.getBoundingClientRect(); if (b.width < 2) continue;
    if (b.left < box.left - 1 || b.right > box.right + 1 || b.top < box.top - 1 || b.bottom > box.bottom + 1) out.push(w.currentNode.data.trim()); }
  for (const b of r.querySelectorAll('.go, .gl-slab, .gl-quiet, .shot')) { if (!seen(b)) continue; b.scrollIntoView({ block: 'nearest' }); const q = b.getBoundingClientRect(), at = r.elementFromPoint(q.x + q.width / 2, q.y + q.height / 2); if (q.height < 40 || !(at === b || b.contains(at))) out.push('button ' + (b.innerText || b.className)); }
  if (document.documentElement.scrollWidth > innerWidth) out.push('wider than the screen'); return out; }"""
SAID = "() => { const r = card.shadowRoot; return [r.querySelector('h1').textContent.trim(), (r.querySelector('.und, .when, .gl-hour')?.textContent || '').trim()]; }"
CALLS = "() => hassNow().calls.map((c) => c[1])"


def said(pg):
    return pg.evaluate(SAID)


def read(pg):
    return [" ".join(x.split()) for x in said(pg)]


def move(pg, *path, hold=0, lift=True):
    """A finger, from one place to the next, in shares of the page."""
    size = pg.viewport_size
    xy = [(x * size["width"], y * size["height"]) for x, y in path]
    pg.mouse.move(*xy[0])
    pg.mouse.down()
    for x, y in xy[1:]:
        pg.mouse.move(x, y, steps=12)
    pg.wait_for_timeout(hold)
    if lift:
        pg.mouse.up()
        pg.wait_for_timeout(700)


@ALL
@OWN
@pytest.mark.parametrize("size", SIZES)
def test_all_that_is_said_is_in_sight(page, look, own, size):
    w, h = SIZES[size]
    for moment in "ABDEFHIMOQRSTUVX":
        pg = page(moment, engine="webkit", width=w, height=h, own=own, look=look)
        pg.wait_for_timeout(500)
        assert pg.evaluate(OUT) == [], moment
        assert said(pg)[0]
        pg.context.close()


@ALL
def test_home_again_the_end_of_the_trip_s_line_is_now(page, look):
    pg = page("G", engine="webkit", width=370, height=640, own=True, look=look)
    pg.wait_for_timeout(600)
    live, now = read(pg), lambda: pg.evaluate("() => card._scrub === null && card._pick === null")
    x, y, w, h = pg.evaluate("() => { const b = Element.prototype.getBoundingClientRect.call(card.shadowRoot.querySelector('.line')); return [b.left, b.top, b.width, b.height]; }")
    at = (lambda f: (x + w - 8, y + 4 + f * (h - 10))) if look == "margin" else (lambda f: (x + f * w, y + 35))
    pg.mouse.move(*at(0.5))
    pg.mouse.down()
    for i in range(50, 36, -1):
        pg.mouse.move(*at(i / 100))
        pg.wait_for_timeout(16)
    pg.wait_for_timeout(900)
    assert not now(), "back on the line: what was then"
    for i in range(36, 101, 2):
        pg.mouse.move(*at(min(0.995, i / 100)))
        pg.wait_for_timeout(16)
    pg.wait_for_timeout(1000)
    assert now(), "its end is now, not the minute before they came home"
    pg.mouse.up()
    pg.wait_for_timeout(700)
    assert now() and read(pg) == live and pg.evaluate(CALLS) == []


# Each face on the day's line: where its middle is, how wide it is drawn, whether its picture is there, whether it is the one that is shown; and the knob.
FACES = """() => { const r = card.shadowRoot, l = r.querySelector('.line').getBoundingClientRect(), mid = (e) => { const b = e.getBoundingClientRect(); return [Math.round(b.left + b.width / 2 - l.left), Math.round(b.width)]; };
  return { faces: [...r.querySelectorAll('.ev.face')].map((e) => [...mid(e), !!e.querySelector('img')?.naturalWidth, e.matches('.held')]), dots: card._dots.map((d) => Math.round(d.x)), knob: mid(r.querySelector('.knob')), images: r.querySelectorAll('.line img').length }; }"""


@pytest.mark.parametrize("look", ["one-line", "pages", "one-thing"])
def test_who_came_by_has_a_face_on_the_line_of_the_day(page, look):
    pg = page("M", engine="webkit", width=370, height=640, own=True, look=look)
    pg.wait_for_timeout(900)
    rest = pg.evaluate(FACES)
    assert rest["images"] == 0 and rest["faces"] == [] and len(rest["dots"]) == 4, "a page that is opened asks for no picture"
    x, y = pg.evaluate("() => { const b = card.shadowRoot.querySelector('.line').getBoundingClientRect(); return [b.left, b.top + 35]; }")
    a, b = rest["dots"][3], rest["dots"][2]
    pg.mouse.move(x + a + 14, y)
    pg.mouse.down()
    pg.wait_for_timeout(260)
    for i in range(1, 41):
        pg.mouse.move(x + a + 14 + (b - a - 14) * i / 40, y)
        pg.wait_for_timeout(16)
        if pg.evaluate("() => card._held !== null && card._held === card._dots[2]?.key"):
            break
    pg.wait_for_timeout(260)
    at = pg.evaluate(FACES)
    assert [f[0] for f in at["faces"]] == rest["dots"], "each at its own hour, where its dot was: none is lost in a pile"
    assert all(f[2] for f in at["faces"]) and [f[3] for f in at["faces"]] == [False, False, True, False]
    assert [f[1] for f in at["faces"]] == [28, 28, 34, 28], "the one that is shown is as large as on a time out"
    assert abs(at["knob"][0] - at["faces"][2][0]) <= (3 if look == "one-line" else 6) and at["knob"][1] >= 39, "and the ring is around it"
    pg.mouse.up()
    pg.wait_for_timeout(500)
    assert len(pg.evaluate(FACES)["faces"]) == 4 and pg.evaluate(CALLS) == []


TAKEN_IN = "() => { const h = card._hass, id = 'binary_sensor.package', at = new Date(h.states[id].last_changed).getTime() + 6e4; card.hass = { ...h, states: { ...h.states, [id]: { ...h.states[id], state: 'off', last_changed: new Date(at).toISOString(), last_updated: new Date(at).toISOString() } } }; }"


def test_one_line_no_row_of_the_grey_line_begins_with_a_comma(page):
    pg = page("Q", engine="webkit", width=370, height=640, own=True, look="one-line")
    pg.evaluate(TAKEN_IN)
    pg.wait_for_timeout(900)
    assert ", a package today," in said(pg)[1]
    for width in range(230, 420, 4):
        pg.set_viewport_size({"width": width, "height": 640})
        pg.wait_for_timeout(60)
        bad = pg.evaluate("""() => { const u = card.shadowRoot.querySelector('.und'), left = u.getBoundingClientRect().left, w = document.createTreeWalker(u, NodeFilter.SHOW_TEXT), out = [];
          while (w.nextNode()) for (let i = 0; i < w.currentNode.data.length; i++) { if (w.currentNode.data[i] !== ',') continue; const g = document.createRange(); g.setStart(w.currentNode, i); g.setEnd(w.currentNode, i + 1); if (g.getBoundingClientRect().left - left < 4) out.push(w.currentNode.data); } return out; }""")
        assert bad == [], width


# A finger made by hand: it comes down on the line, goes where it is sent, and is lifted only when that is said.
TOUCH = """([id, what, x, y]) => { const l = card.shadowRoot.querySelector('.line'); l.dispatchEvent(new PointerEvent('pointer' + what, { pointerId: id, pointerType: 'touch', isPrimary: true, bubbles: true, composed: true, cancelable: true, clientX: x, clientY: y })); }"""


@ALL
def test_a_finger_whose_lift_is_never_told_does_not_leave_the_card_in_the_past(page, look):
    pg = page("G", engine="webkit", width=370, height=640, own=True, look=look)
    pg.wait_for_timeout(600)
    live, now = read(pg), lambda: pg.evaluate("() => card._scrub === null && card._pick === null && card._drag === null")
    x, y, w, h = pg.evaluate("() => { const b = Element.prototype.getBoundingClientRect.call(card.shadowRoot.querySelector('.line')); return [b.left, b.top, b.width, b.height]; }")
    at = (lambda f: [x + w - 8, y + 4 + f * (h - 10)]) if look == "margin" else (lambda f: [x + f * w, y + 35])

    def slide(finger, a, b):
        pg.evaluate(TOUCH, [finger, "down", *at(a)])
        pg.wait_for_timeout(250)  # (Pages: a finger that rests on the dots takes the line)
        for i in range(1, 21):
            pg.evaluate(TOUCH, [finger, "move", *at(a + (b - a) * i / 20)])
            pg.wait_for_timeout(16)
        pg.wait_for_timeout(900)

    slide(7, 0.6, 0.36)
    assert not now()
    pg.evaluate("() => { const p = performance.now.bind(performance), d = Date.now; performance.now = () => p() + 61000; Date.now = () => d() + 61000; card._tick(); }")
    pg.wait_for_timeout(900)
    assert now() and read(pg)[0] == live[0], "a minute without a word of it: now"
    slide(8, 0.6, 0.36)
    assert not now()
    pg.evaluate("() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); delete document.hidden; }")
    assert pg.evaluate("() => card._drag === null"), "the app was swiped away: no finger stays"
    slide(9, 0.6, 0.36)
    assert not now()
    slide(10, 0.5, 0.995)  # the next finger is taken, though the one before was never lifted
    pg.evaluate(TOUCH, [10, "up", *at(0.995)])
    pg.wait_for_timeout(700)
    assert now() and read(pg)[0] == live[0] and pg.evaluate(CALLS) == []


@ALL
def test_a_finger_that_only_rests_changes_nothing(page, look):
    pg = page("B", engine="webkit", width=370, height=560, own=True, look=look)
    before = said(pg)
    move(pg, (0.12, 0.2) if look == "one-thing" else (0.4, 0.45), hold=1200)
    assert said(pg) == before and pg.evaluate("() => card._scrub === null && card._pick === null")
    assert pg.evaluate(CALLS) == []


@pytest.mark.parametrize("look", ["one-line", "pages"])
def test_a_flick_puts_away_what_is_new_and_only_on_a_page_of_its_own(page, look):
    pg = page("E", engine="webkit", width=370, height=560, own=True, look=look)
    pg.wait_for_timeout(600)
    move(pg, (0.5, 0.5), (0.5, 0.47))
    assert said(pg)[0].startswith("2 visits"), "a little way is no flick"
    move(pg, (0.5, 0.5), (0.5, 0.05))
    pg.wait_for_timeout(400)
    assert said(pg)[0].startswith("All quiet") and pg.evaluate(CALLS) == ["set_value"]
    pg = page("E", engine="webkit", width=370, height=560, look=look)
    move(pg, (0.5, 0.5), (0.5, 0.05))
    assert said(pg)[0].startswith("2 visits") and pg.evaluate(CALLS) == [], "among other cards a finger going up scrolls"
    pg.get_by_role("button", name="Clear", exact=True).click()
    pg.wait_for_timeout(500)
    assert said(pg)[0].startswith("All quiet")


@pytest.mark.parametrize("look", ["one-line", "pages"])
def test_news_without_a_picture_is_flicked_by_its_words(page, look):
    pg = page("E", engine="webkit", width=370, height=560, own=True, look=look)
    pg.evaluate("() => { card._picOf = () => null; card._refresh(); }")
    pg.wait_for_timeout(300)
    assert pg.locator("simple-status-card .shot").count() == 0
    move(pg, (0.4, 0.13), (0.4, 0.01))
    move(pg, (0.4, 0.13), (0.4, 0.01)) if said(pg)[0].startswith("2 visits") else None
    pg.wait_for_timeout(400)
    assert said(pg)[0].startswith("All quiet")


def test_one_line_slides_anywhere_from_now(page):
    pg = page("E", engine="webkit", width=370, height=560, own=True, look="one-line")
    pg.wait_for_timeout(500)
    move(pg, (0.3, 0.6), (0.25, 0.6), lift=False)
    x = pg.evaluate("() => { const r = card.shadowRoot, k = r.querySelector('.knob').getBoundingClientRect(), l = r.querySelector('.line').getBoundingClientRect(); return (k.x + k.width / 2 - l.x) / l.width; }")
    assert x > 0.6, "wherever the finger came down, the day begins at now"
    pg.mouse.up()
    pg.wait_for_timeout(300)
    move(pg, (0.8, 0.6), (0.42, 0.6))
    head, line = said(pg)
    assert not head.endswith(".") and line.removeprefix("By ")[0].isdigit(), "the full stop has gone down to the line, and the grey line begins with the hour"
    pg.mouse.click(60, 40)
    pg.wait_for_timeout(500)
    assert said(pg)[0].startswith("2 visits"), "a tap on the words is now again"


def test_one_line_opens_and_closes_at_the_caret(page):
    pg = page("A", engine="webkit", width=370, height=560, own=True, look="one-line")
    more = pg.locator("simple-status-card .more")
    more.click()
    pg.wait_for_timeout(500)
    text = pg.evaluate("() => card.shadowRoot.querySelector('.list').innerText")
    assert "doors locked" in text and "The lights dim at 9:30" in text
    more.click()
    pg.wait_for_timeout(500)
    assert pg.locator("simple-status-card .list").count() == 0


def test_one_line_turns_the_tv_off_in_two_taps(page):
    pg = page("A", engine="webkit", width=370, height=560, own=True, look="one-line")
    pg.locator("simple-status-card .und button", has_text="TV").click()
    pg.wait_for_timeout(700)
    pg.get_by_role("button", name="Turn off", exact=True).click()
    pg.wait_for_timeout(700)
    assert "turn_off" in pg.evaluate(CALLS)


def test_pages_turn_in_order_and_come_back(page):
    pg = page("I", engine="webkit", width=370, height=560, own=True, look="pages")
    pg.wait_for_timeout(600)
    times = []
    for _ in range(4):
        move(pg, (0.3, 0.5), (0.95, 0.5))
        times.append(pg.evaluate("() => card._events.find((e) => e.key === card._pick)?.t ?? card._scrub"))
    assert times == sorted(times, reverse=True) and len(set(times)) == 4
    for _ in range(4):
        move(pg, (0.9, 0.5), (0.2, 0.5))
    assert pg.evaluate("() => card._pick === null && card._scrub === null")
    move(pg, (0.9, 0.5), (0.2, 0.5))
    assert pg.evaluate(CALLS) == [], "pushed too far, nothing is put away"


def test_one_thing_remembers_what_was_put_away(page):
    pg = page("E", engine="webkit", width=370, height=560, own=True, look="one-thing")
    pg.wait_for_timeout(600)
    first = said(pg)[0]
    assert "box" in first, "the parcel first, not the newest"
    b = pg.locator("simple-status-card .gl-card").first.bounding_box()
    y = (b["y"] + b["height"] / 2) / 560
    move(pg, (0.5, y), (0.97, y))
    second = said(pg)[0]
    assert second != first and pg.evaluate(CALLS) == []
    pg.reload()
    pg.wait_for_selector("simple-status-card h1")
    pg.wait_for_timeout(900)
    assert said(pg)[0] == second
    top = pg.locator("simple-status-card .gl-card[role=button]")
    assert top.count() == 1, "one picture is a button"


def test_one_thing_says_what_is_wrong(page):
    pg = page("H", engine="webkit", width=370, height=560, own=True, look="one-thing")
    assert "unlocked" in pg.evaluate("() => card.shadowRoot.querySelector('h1').innerText")


def test_margin_reaches_last_friday(page):
    pg = page("A", engine="webkit", width=370, height=560, own=True, look="margin")
    b = pg.locator("simple-status-card .line").bounding_box()
    x, top = (b["x"] + b["width"] - 6) / 370, b["y"] / 560
    move(pg, (x, top + b["height"] * 0.8 / 560), (x, top + 36 / 560))
    assert said(pg)[1].lstrip("·").startswith("Fri")


@ALL
def test_another_look_in_the_editor_is_a_new_page_on_the_same_card(page, look):
    pg = page("E", engine="webkit", width=370, height=560, own=True, look=look)
    first = said(pg)
    other = LOOKS[(LOOKS.index(look) + 1) % 4]
    for name in (other, "timeline", look):
        pg.evaluate("(look) => { card.setConfig({ ...card._opts, look, wide: true, height: '530px' }); card.hass = hassNow(); }", name)
        pg.wait_for_timeout(1200)
        assert pg.evaluate("() => card.getAttribute('look')") == (None if name == "timeline" else name)
        assert pg.evaluate(OUT) == [], name
    assert said(pg)[0] == first[0]
    pg.locator("simple-status-card h1 button, simple-status-card .more, simple-status-card .gl-caret").first.click()
    pg.wait_for_timeout(500)
    assert pg.evaluate("() => card._view.open") == "checked", "one tap is one tap: nothing is listened to twice"


def test_one_line_says_the_day_of_the_one_thing_it_shows(page):
    pg = page("X", engine="webkit", width=370, height=560, own=True, look="one-line")
    pg.wait_for_timeout(600)
    for key, all_ in pg.evaluate("() => card._spots.filter((s) => s.dot).map((s) => [s.key, s.dot])"):
        pg.evaluate("([k, all]) => card._choose(k, all)", [key, all_])
        pg.wait_for_timeout(150)
        line = said(pg)[1]
        assert line[:4] in ("Sun ", "Mon ", "Tue ", "Wed ", "Thu ", "Fri ", "Sat ") or line[0].isdigit(), line
        old = pg.evaluate("(k) => { const e = card._events.find((x) => x.key === k); return Date.now() / 1000 - e.t > 86400; }", key)
        assert not old or not line[0].isdigit(), line


HINT = """() => { const r = card.shadowRoot, on = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }), k = r.querySelector('.knob'), b = k.getBoundingClientRect(), l = r.querySelector('.line').getBoundingClientRect(), s = r.querySelector('.slot > *')?.getBoundingClientRect();
  return { dot: on(k) && +getComputedStyle(r.querySelector('.marks')).opacity === 1, at: Math.round(((b.x + b.width / 2 - l.x) / l.width) * 100), marks: [...r.querySelectorAll('.marks > *:not(.tmdot)')].filter(on).length, size: b.width, slot: s ? [s.top, s.bottom] : null, y: b.top }; }"""


@OWN
@pytest.mark.parametrize("size", ["small", "folded", "open", "sideways"])
def test_one_line_hints_that_the_page_slides_and_nothing_moves_when_it_does(page, own, size):
    w, h = SIZES[size]
    for moment, at in (("F", 100), ("E", 100), ("A", None), ("M", None), ("O", None), ("B", None), ("H", 100), ("R", None)):
        pg = page(moment, engine="webkit", width=w, height=h, own=own, look="one-line")
        pg.wait_for_timeout(700)
        rest = pg.evaluate(HINT)
        assert rest["dot"] and rest["size"] < 10 and (rest["marks"] > 3 if moment in "EH" else rest["marks"] == 1), (moment, rest)  # a point, and only the line itself beside it; with news of a time out, all that stands on it
        assert at is None or rest["at"] == at, (moment, rest)
        assert rest["slot"] is None or rest["slot"][1] < rest["y"], "nothing lies on it"
        if moment == "E":
            tall = pg.evaluate("() => card.shadowRoot.querySelector('.wide').clientHeight")
            move(pg, (0.6, 0.45), (0.42, 0.45), lift=False)
            pg.wait_for_timeout(500)
            then = pg.evaluate(HINT)
            assert then["marks"] > 3 and (then["slot"] is None or then["slot"][1] < then["y"] + 4), then  # the whole line, and it lies on nothing
            assert pg.evaluate("() => card.shadowRoot.querySelector('.wide').clientHeight") == tall and pg.evaluate("() => getComputedStyle(card.shadowRoot.querySelector('.wide')).paddingBottom") == "66px", "its room was there already"
            pg.mouse.up()
        pg.context.close()


def test_one_line_has_no_hint_in_danger(page):
    pg = page("D", engine="webkit", width=370, height=560, own=True, look="one-line")
    pg.wait_for_timeout(600)
    assert not pg.evaluate(HINT)["dot"]


@pytest.mark.parametrize("theme", ["paper", "night"])
@pytest.mark.parametrize("look", LOOKS)
def test_only_what_does_not_answer_has_the_colour_of_a_warning(page, look, theme):
    """What was checked, opened: the name and "not answering" are gold (amber), heavier than the rest, and the good news beside them is not."""
    pg = page("J", width=370, height=678, look=look, own=True)
    pg.goto(f"{pg.url}&theme={theme}")
    pg.wait_for_selector("simple-status-card h1")
    pg.wait_for_timeout(600)
    pg.locator("simple-status-card [data-act=proof]").first.click()
    pg.wait_for_timeout(600)
    row, bad = pg.locator("simple-status-card .list li.no"), pg.locator("simple-status-card .list li.no .amiss")
    assert bad.count() == 1 and " ".join(bad.inner_text().split()) == "back door not answering" and "front door locked" in row.inner_text()
    look_of = "e => { const c = getComputedStyle(e); return [c.color, +c.fontWeight]; }"
    late = pg.evaluate("() => { const h = card.shadowRoot.querySelector('ha-card'), p = document.createElement('i'); p.style.color = 'var(--late)'; h.append(p); const c = getComputedStyle(p).color; p.remove(); return c; }")
    good = pg.locator("simple-status-card .list li:not(.no) > span").first.evaluate(look_of)
    assert bad.evaluate(look_of) == [late, 600] and bad.locator("button").evaluate(look_of) == [late, 600]
    assert row.locator("> span").evaluate(look_of)[0] != late and good[0] != late and good[1] < 600


@ALL
@pytest.mark.parametrize("size", ["folded", "open", "sideways"])
def test_a_package_at_the_door_is_its_picture_and_a_touch_goes_there(page, look, size):
    w, h = SIZES[size]
    pg = page("Q", engine="webkit", width=w, height=h, own=True, look=look)
    pg.wait_for_timeout(600)
    pic = pg.locator("simple-status-card .shot, simple-status-card .gl-card").first
    assert said(pg)[0].startswith("All is well") and pg.locator("simple-status-card img").first.get_attribute("src") == "/demo/porch.svg"
    box, line = pic.bounding_box(), pg.evaluate("() => { const l = Element.prototype.getBoundingClientRect.call(card.shadowRoot.querySelector('.line')); return [l.top, l.left]; }")  # (Margin's line stands upright, and answers for itself)
    assert box["height"] > 125 and pg.get_by_role("button", name="See the package").count() == 0
    assert box["y"] + box["height"] < line[0] + 40 or box["x"] + box["width"] <= line[1] + 1, "it does not lie on the line"
    pic.click()
    pg.wait_for_timeout(300)
    assert pg.url.endswith("/demo/?clip=1") and pg.evaluate(CALLS) == []


@pytest.mark.parametrize("look", ["one-line", "pages", "one-thing"])
def test_the_picture_of_a_package_is_put_away_until_the_next_one(page, look):
    pg = page("Q", engine="webkit", width=370, height=560, own=True, look=look)
    pg.wait_for_timeout(600)
    pics = pg.locator("simple-status-card .shot, simple-status-card .gl-card")
    assert pics.count() == 1
    b = pics.first.bounding_box()
    y = (b["y"] + b["height"] / 2) / 560
    if look != "one-thing":  # (there it is a touch, and opens the camera)
        move(pg, (0.5, y), (0.5, y - 0.03))
        assert pics.count() == 1, "a little way is no flick"
    move(pg, (0.5, y), (0.98, y) if look == "one-thing" else (0.5, 0.1))
    pg.wait_for_timeout(600)
    assert pics.count() == 0 and said(pg)[0].startswith("All is well") and pg.evaluate(CALLS) == ["set_value"]
    assert pg.evaluate("() => card._scrub === null && !card._shut")
    pg.wait_for_timeout(500)
    pg.evaluate("() => { card._refresh(); }")
    assert pics.count() == 0 and pg.evaluate(CALLS) == ["set_value"], "written once, and it stays away"
    if look == "one-line":
        pg.locator("simple-status-card .und button", has_text="ackage").first.click()
        pg.wait_for_timeout(500)
        assert pics.count() == 1, "its word still shows it"
        pg.locator("simple-status-card .und button", has_text="ackage").first.click()
        pg.wait_for_timeout(500)
        assert pics.count() == 0
    pg.evaluate("() => { card._world.parcels.push({ t: card._clock() - 1, what: 'A small box' }); card._refresh(); }")
    pg.wait_for_timeout(500)
    assert pics.count() == 1, "another package is news"


def test_one_line_a_flick_beside_a_button_puts_no_package_away(page):
    pg = page("Q", engine="webkit", width=370, height=560, own=True, look="one-line")
    pg.wait_for_timeout(600)
    pg.evaluate("() => { const was = card._offerNow; card._offerNow = function (...a) { was.apply(this, a); this._lay = false; return { say: '', keys: [{ label: 'Lights off', move: 'script.x', ask: true, quiet: true }] }; }; card._refresh(); }")
    pg.wait_for_timeout(300)
    assert pg.locator("simple-status-card .shot").count() == 0
    move(pg, (0.4, 0.13), (0.4, 0.01))
    assert pg.evaluate("() => !card._boxed") and pg.evaluate(CALLS) == []


def test_one_line_puts_the_package_away_behind_the_caret_too(page):
    pg = page("Q", engine="webkit", width=370, height=560, look="one-line")
    pg.wait_for_timeout(600)
    move(pg, (0.5, 0.4), (0.5, 0.05))
    assert pg.locator("simple-status-card .shot").count() == 1, "among other cards a finger going up scrolls"
    pg.locator("simple-status-card .more").click()
    pg.wait_for_timeout(600)
    pg.get_by_role("button", name="Put the picture of the package away").click()
    pg.wait_for_timeout(600)
    assert pg.locator("simple-status-card .shot").count() == 0 and pg.evaluate(CALLS) == ["set_value"]


def test_one_line_the_package_word_and_the_caret_beside_its_picture(page):
    pg = page("Q", engine="webkit", width=370, height=560, own=True, look="one-line")
    words = lambda: pg.evaluate("() => { const r = card.shadowRoot, u = r.querySelector('.und').getBoundingClientRect(), s = r.querySelector('.slot').getBoundingClientRect(); return [r.querySelector('.und').textContent, u.bottom <= s.top]; }")
    line, clear = words()
    assert clear and "ackage at the front door since 8:56" in line and "3 visits today" in line, "the package is said once, and not counted again"
    pg.locator("simple-status-card .und button", has_text="ackage").first.click()
    pg.wait_for_timeout(600)
    assert words()[1] and pg.locator("simple-status-card .shot").count() == 1 and pg.locator("simple-status-card .cap").count() == 0
    pg.locator("simple-status-card .more").click()
    pg.wait_for_timeout(600)
    assert pg.locator("simple-status-card .shot").count() == 0 and pg.get_by_role("button", name="See the package").count() == 1


def test_one_line_visits_and_packages_are_words_of_their_own(page):
    pg = page("Q", engine="webkit", width=370, height=560, own=True, look="one-line")
    pg.evaluate(TAKEN_IN)
    pg.wait_for_timeout(900)
    word = lambda t: pg.locator("simple-status-card .und button", has_text=t)
    assert "3 visits, a package today" in said(pg)[1], "taken in: it is one of those that came today"
    word("a package").click()
    pg.wait_for_timeout(600)
    head, line = said(pg)
    assert "boxes" in head and line.startswith("8:55 PM") and word(" of ").count() == 0, "the only one: nothing to go on to"
    pg.locator("simple-status-card h1").click(position={"x": 5, "y": 5})
    pg.wait_for_timeout(600)
    word("3 visits").click()
    seen = []
    for i in (1, 2, 3, 1):
        pg.wait_for_timeout(600)
        seen.append(said(pg)[0])
        assert said(pg)[1].endswith(f"{i} of 3")
        word(" of 3").click()
    assert len(set(seen[:3])) == 3 and seen[3] == seen[0] and not any("boxes" in x for x in seen), "each visit in turn, from the last one back, and no package among them"
    move(pg, (0.7, 0.45), (0.5, 0.45))
    pg.wait_for_timeout(500)
    assert word(" of ").count() == 0, "a finger on the day goes its own way"


def test_one_line_a_slide_finds_who_brought_it(page):
    pg = page("Q", engine="webkit", width=370, height=560, own=True, look="one-line")
    pg.wait_for_timeout(600)
    pg.mouse.move(250, 300)
    pg.mouse.down()
    for i in range(1, 25):
        pg.mouse.move(250 - i, 300)
        pg.wait_for_timeout(40)
    pg.wait_for_timeout(500)
    head, line = said(pg)
    assert head.startswith("Two brown boxes by the door") and line.startswith("8:55 PM") and "driver" in pg.locator("simple-status-card .shot img").get_attribute("src")
    pg.mouse.up()


HERE = "() => { const c = card, r = c.shadowRoot, l = r.querySelector('.line').getBoundingClientRect(), e = r.querySelector('.here')?.getBoundingClientRect(); return [c._scrub === null, e ? e.x + e.width / 2 : null, l.y + l.height / 2]; }"


def slide(pg, xs, y):
    for x in xs:
        pg.mouse.move(x, y)
        pg.wait_for_timeout(16)


@pytest.mark.parametrize("engine", ["webkit", "chromium"])
@pytest.mark.parametrize("ahead", [True, False], ids=["what comes", "what was"])
def test_one_line_the_way_back_to_now_needs_no_aim(page, engine, ahead):
    pg = page("A", engine=engine, width=370, height=560, own=True, look="one-line")
    pg.wait_for_timeout(600)
    s = 1 if ahead else -1
    assert pg.evaluate(HERE)[:2] == [True, None]
    pg.mouse.move(180, 300)
    pg.mouse.down()
    slide(pg, range(180, 180 + s * 70, s * 3), 300)
    away, here, y = pg.evaluate(HERE)
    assert not away and here, "now can be seen while another moment is shown"
    slide(pg, range(180 + s * 70, 180 + s * 13, -s * 3), 300)
    assert pg.evaluate(HERE)[0], "it stopped a good way before it, and it is now"
    pg.mouse.up()
    pg.wait_for_timeout(600)
    assert pg.evaluate(HERE)[:2] == [True, None] and said(pg)[0].startswith("All is well")
    # And from wherever it was let go: a tap on the empty page, or on the point that is now.
    for tap in ("page", "point"):
        move(pg, (0.5, 0.55), (0.5 + s * 0.2, 0.55))
        away, here, y = pg.evaluate(HERE)
        assert not away
        pg.mouse.click(*((200, 260) if tap == "page" else (here - 5, y)))
        pg.wait_for_timeout(500)
        assert pg.evaluate(HERE)[0], tap
    assert pg.evaluate(CALLS) == []


# Where the line ends, where now stands on it, and how many of the things on it are still to come.
ENDS = """() => { const r = card.shadowRoot, line = r.querySelector('.line').getBoundingClientRect(), on = (e) => { const b = e.getBoundingClientRect(); return b.x + b.width / 2 < line.right + 2; };
  const here = r.querySelector('.here')?.getBoundingClientRect(); return { now: card._scrub === null, end: line.right, here: here ? here.x + here.width / 2 : null, ahead: [...r.querySelectorAll('.marks .dot:not(.was)')].filter(on).length }; }"""


@pytest.mark.parametrize("size", ["folded", "open"])
@pytest.mark.parametrize("word", ["3 visits", "a package"])
def test_one_line_from_what_a_word_opened_all_the_way_to_the_right_is_now(page, size, word):
    w, h = SIZES[size]
    pg = page("Q", engine="webkit", width=w, height=h, own=True, look="one-line")
    pg.evaluate(TAKEN_IN)
    pg.wait_for_timeout(900)
    for start in (0.25, 0.6):  # wherever the finger comes down
        pg.locator("simple-status-card .und button", has_text=word).click()
        pg.wait_for_timeout(600)
        at = pg.evaluate(ENDS)
        assert not at["now"] and abs(at["here"] - at["end"]) < 2 and at["ahead"] == 0, "the line ends at now: nothing that is still to come"
        move(pg, (start, 0.45), (0.99, 0.45))
        assert pg.evaluate(ENDS)["now"] and pg.locator("simple-status-card[day]").count() == 0, "and the page is as it was"
    move(pg, (0.4, 0.45), (0.75, 0.45))
    at = pg.evaluate(ENDS)
    assert not at["now"] and at["ahead"] > 0, "a slide that sets out from now still goes on to what comes next"


# Who came last came eight minutes after the one before: on the line of a day one lies over the other.
CLOSE_BY = """() => { const l = card._dayMarks(card._clock()).map((m) => ({ ...m })), n = l.length; l[n - 1].on = l[n - 1].t = l[n - 2].on + 480; card._dayMarks = () => l; card._refresh(); }"""
SHOWN = """() => { const l = card.shadowRoot.querySelector('.line').getBoundingClientRect(), k = card.shadowRoot.querySelector('.knob').getBoundingClientRect(), x = k.left + k.width / 2 - l.left, o = card._dots.filter((d) => d.key !== card._held).map((d) => Math.abs(d.x - x)); return { x: Math.round(x), width: Math.round(l.width), near: Math.round(Math.min(...o)), open: card._zoom.on, k: card._zoom.k }; }"""


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
@pytest.mark.parametrize("size", ["folded", "open"])
def test_one_line_what_a_word_opened_is_seen_on_the_line(page, size, engine):
    w, h = SIZES[size]
    pg = page("M", engine=engine, width=w, height=h, own=True, look="one-line")
    pg.evaluate(CLOSE_BY)
    pg.wait_for_timeout(900)
    word = lambda t: pg.locator("simple-status-card .und button", has_text=t)
    words = pg.locator("simple-status-card .und [data-act=fresh]").first
    words.click()
    pg.wait_for_timeout(900)
    now = pg.evaluate(SHOWN)
    assert now["open"] and now["k"] == 1 and now["near"] >= 30, f"the line is stretched around it, by itself: {now}"
    assert 8 <= now["x"] <= now["width"] - 8
    told = said(pg)
    pg.wait_for_timeout(1500)
    assert pg.evaluate(SHOWN) == now and said(pg) == told, "and stands still"
    word("1 of").click()
    pg.wait_for_timeout(1100)
    one = pg.evaluate(SHOWN)
    assert said(pg)[0] != told[0] and one["near"] >= 30 and 8 <= one["x"] <= one["width"] - 8, f"the one before it as well: {one}"
    word("2 of").click()
    pg.wait_for_timeout(1100)
    assert pg.evaluate(SHOWN)["near"] >= 24, "and one that stands further off"
    move(pg, (0.3, 0.45), (0.99, 0.45))
    pg.wait_for_timeout(700)
    end = pg.evaluate("() => [card._scrub, card._zoom.on, card._zoom.k]")
    assert end == [None, False, 0], f"all the way to the right it is now, and the line is whole: {end}"
    assert pg.evaluate(CALLS) == []


@ALL
def test_let_go_in_the_past_the_line_ends_at_now_and_did_not_move_under_the_finger(page, look):
    pg = page("A", engine="webkit", width=370, height=560, own=True, look=look)
    pg.wait_for_timeout(900)
    box, tall = pg.locator("simple-status-card .line").bounding_box(), look == "margin"
    at = lambda f: (box["x"] + box["width"] / 2, box["y"] + box["height"] * f) if tall else (box["x"] + box["width"] * f, box["y"] + box["height"] / 2)
    pg.mouse.move(*at(0.57))
    pg.mouse.down()
    for f in range(56, 29, -1):
        pg.mouse.move(*at(f / 100))
        pg.wait_for_timeout(16)
    drawn = "() => [...card.shadowRoot.querySelectorAll('.marks > *:not(.tmdot)')].map((e) => e.getBoundingClientRect()).map((b) => Math.round(b.x + b.y)).join()"
    under = pg.evaluate(drawn)
    pg.wait_for_timeout(250)
    assert pg.evaluate(drawn) == under
    pg.mouse.up()
    pg.wait_for_timeout(900)
    assert pg.evaluate("() => card._scrub !== null && card._range(card._clock()).end - card._clock() < 1")
    assert pg.evaluate(ENDS)["ahead"] == 0
    for f in range(40, 101, 3):
        pg.mouse.move(*at(f / 100))
        if f == 40:
            pg.mouse.down()
        pg.wait_for_timeout(16)
    assert pg.evaluate("() => card._scrub") is None
    pg.mouse.up()
    pg.wait_for_timeout(900)
    assert pg.evaluate("() => card._scrub === null && card._range(card._clock()).end > card._clock() + 3600"), "and at now the day is whole again"
    assert pg.evaluate(CALLS) == []


def test_one_line_a_slide_sets_out_from_now_without_a_jump(page):
    pg = page("A", engine="webkit", width=370, height=560, own=True, look="one-line")
    pg.wait_for_timeout(600)
    pg.mouse.move(180, 300)
    pg.mouse.down()
    slide(pg, range(179, 164, -1), 300)
    assert 5 <= pg.evaluate("() => (card._clock() - card._scrub) / 60") < 60, "the last hour can be read"
    for far in (110, 290):  # however far it went, and to which side: back where it came down, the dot is back at now
        slide(pg, range(164, far, 3 if far > 164 else -3), 300)
        slide(pg, range(far, 180, 3 if far < 180 else -3), 300)
        pg.mouse.move(180, 300)
        pg.wait_for_timeout(60)
        assert pg.evaluate(HERE)[0], far
    pg.mouse.up()


EVIL = "<img src=x class=evil>"
# The made-up home with markup in everything that has a name or is written by somebody: people, things, rooms, captions, the options' own words.
NAMED = """
  const evil = " %s"; for (const s of Object.values(states)) if (s.attributes.friendly_name) s.attributes = { ...s.attributes, friendly_name: s.attributes.friendly_name + evil };
  for (const a of Object.values(areas)) a.name += evil;
  for (const s of Object.values(states)) if (s.attributes.entries) s.attributes.entries = s.attributes.entries.map((e) => ({ ...e, n: e.n + evil, c: e.c ? e.c + evil : e.c }));
  for (const x of ev.seen || []) if (x.said) x.said += evil;
  if (states["binary_sensor.package"].attributes.what) states["binary_sensor.package"].attributes.what += evil;
  if (!OPTIONS.evil) { OPTIONS.evil = 1; OPTIONS.package.where += evil; for (const s of OPTIONS.schedule) s.say += evil; for (const m of Object.values(OPTIONS.moves)) { m.say += evil; m.does += evil; } }
  return { hass, now, ev, log };
""" % EVIL
# Each screen a finger can bring up: at rest, opened, every word touched, a message, and each thing on the line. -> [where markup became an element, how often it was seen as text]
WALK = """async () => { const r = card.shadowRoot, v = card._view, bad = [], told = (w) => { card._render(); if (r.querySelector('.evil')) bad.push(w); if (r.querySelector('.screen').textContent.includes('<img')) seen++; }; let seen = 0;
  const clear = () => { v.sel = null; v.open = null; v.note = ''; v.more = null; card._scrub = null; card._held = null; card._pick = null; card._with = null; };
  told('at rest'); const words = [...new Set([...r.querySelectorAll('[data-act=word]')].map((b) => b.dataset.k))];
  for (const o of ['checked', 'list']) { clear(); v.open = o; card._render(); await new Promise((d) => setTimeout(d, 120)); told('opened ' + o); for (const b of r.querySelectorAll('[data-act=word]')) words.push(b.dataset.k); }
  for (const k of new Set(words)) { clear(); if (/^didnt/.test(k)) v.open = 'checked'; v.sel = k; told('touched ' + k); }
  clear(); v.note = 'Living room TV %s off.'; told('a message'); v.open = 'checked'; told('a message, opened');
  for (const m of card._marks) { clear(); card._scrub = m.on; card._held = m.key; told('mark ' + m.key); }
  for (const e of card._events) { clear(); card._pick = e.key; told('event ' + e.key); }
  for (const s of card._next?.soon || []) { clear(); card._scrub = s.t; told('ahead ' + s.say); }
  for (let h = 1; h < 24; h += 2) { clear(); card._scrub = card._clock() - h * 3600; told('back ' + h); }
  clear(); card._render(); return [bad, seen]; }""" % EVIL


@ALL
def test_a_name_is_never_markup(page, browsers, look, monkeypatch):
    import pathlib
    home = pathlib.Path("demo/home.js").read_text()
    end = "  return { hass, now, ev, log };\n"
    assert home.count(end) == 1
    from playwright.sync_api import BrowserContext
    fresh = BrowserContext.new_page

    def new_page(ctx):
        pg = fresh(ctx)
        pg.route("**/demo/home.js", lambda r: r.fulfill(body=home.replace(end, NAMED), content_type="text/javascript"))
        return pg
    monkeypatch.setattr(BrowserContext, "new_page", new_page)
    wrong, seen = [], 0
    for moment in "ABDEFGHIKMNOPQUVWX":
        pg = page(moment, engine="chromium", width=370, height=560, own=True, look=look)
        bad, n = pg.evaluate(WALK)
        wrong += [f"{moment}: {b}" for b in bad]
        seen += n
        pg.context.close()
    assert wrong == []
    assert seen > 50, "the names were on the screen, as they are written"


@ALL
def test_a_room_without_power_is_the_sentence_and_the_rest_is_under_what_was_checked(page, look):
    pg = page("R", engine="webkit", width=370, height=560, own=True, look=look)
    pg.wait_for_timeout(500)
    assert said(pg)[0].startswith("The garage may have lost power")
    everything = pg.evaluate("() => card._checked(card._said).replace(/<[^>]*>/g, '')")
    assert "Not answering: Bedroom fan" in everything and "Workbench" not in everything
    pg.evaluate("() => { card._view.sel = 'power:garage'; card._refresh(); }")
    pg.wait_for_timeout(400)
    words = pg.evaluate("() => card.shadowRoot.querySelector('.screen').textContent")
    assert "Workbench outlet" in words and "Snooze until 6 AM" in words
    assert pg.evaluate(OUT) == [] and pg.evaluate(CALLS) == []
    # Snoozed: what and until when, and the further answer is a button with an edge, a finger high, all of it in sight.
    pg.wait_for_timeout(600)
    pg.locator("simple-status-card .slot button", has_text="Snooze until 6 AM").click()
    pg.wait_for_timeout(700)
    assert "Garage snoozed until 6 AM" in pg.evaluate("() => card.shadowRoot.querySelector('.screen').textContent").replace("\u00a0", " ")
    b = pg.locator("simple-status-card .slot button[data-act=always]")
    assert b.inner_text() == "Always snooze in the evening" and b.bounding_box()["height"] >= 44
    assert b.evaluate("(e) => getComputedStyle(e).boxShadow") != "none" and pg.evaluate(OUT) == []


AWAY = """() => { const r = card.shadowRoot, on = (e) => !!e && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }), box = (q) => { const e = r.querySelector(q), b = on(e) && e.getBoundingClientRect(); return b ? [b.left, b.top, b.right, b.bottom].map(Math.round) : null; };
  return { shot: box('.slot .shot'), go: box('.slot .go'), line: box('.line .track'), und: box('.und'), pics: [...r.querySelectorAll('.marks .ev')].filter(on).map((e) => { const b = e.getBoundingClientRect(); return [Math.round(b.x + b.width / 2), Math.round(b.y + b.height / 2)]; }) }; }"""


@OWN
@pytest.mark.parametrize("size", SIZES)
def test_one_line_away_shows_who_came_also_over_what_was_left(page, own, size):
    """A door left unlocked does not push the visits off the screen: the newest large, all of them on the line, the button in its place."""
    w, h = SIZES[size]
    pg = page("H", engine="webkit", width=w, height=h, own=own, look="one-line")
    pg.wait_for_timeout(700)
    rest = pg.evaluate(AWAY)
    head, line = read(pg)
    assert head == "The back door is still unlocked" and line.startswith("For 5 h 55 min. 2:12") and "raking" in line
    assert len(rest["pics"]) == 3 and rest["shot"] and rest["go"], rest
    (l, t, r, b), go = rest["shot"], rest["go"]
    assert min(r - l, b - t) >= (80 if size == "zoomed" else 100) and t >= rest["und"][3] - (999 if size == "sideways" else 0), "the picture is one, and lies on no word"
    assert go[3] <= rest["line"][1] - 10 and (go[1] >= b or go[0] >= r) and go[3] - go[1] >= 44, "the button lies on nothing"
    # A finger that slides finds each of them, and what stands there stays as large as it was.
    move(pg, (0.6, 0.55), (0.45, 0.55), lift=False)
    pg.wait_for_timeout(500)
    then = pg.evaluate(AWAY)
    assert then["line"] == rest["line"] and then["go"] is None
    if then["shot"]:
        assert then["shot"][2] - then["shot"][0] == r - l and then["shot"][3] == b, (rest, then)
    pg.mouse.up()
    pg.wait_for_timeout(300)
    assert pg.evaluate(CALLS) == []


def test_one_line_away_a_touch_on_the_line_shows_what_stands_there(page):
    pg = page("H", engine="webkit", width=370, height=700, own=True, look="one-line")
    pg.wait_for_timeout(700)
    pics = pg.evaluate(AWAY)["pics"]
    pg.mouse.click((pics[0][0] + pics[1][0]) / 2, pics[0][1])
    pg.wait_for_timeout(400)
    assert read(pg)[0].startswith("The back door"), "between them a touch means nothing"
    pg.mouse.click(*pics[0])
    pg.wait_for_timeout(500)
    first = read(pg)
    assert first[1].startswith("10:24 AM Someone walking a dog past")
    pg.mouse.click(*pics[1])
    pg.wait_for_timeout(500)
    assert read(pg)[1].startswith("12:41")
    pg.mouse.click(60, 20)
    pg.wait_for_timeout(500)
    assert read(pg)[0].startswith("The back door") and pg.evaluate(CALLS) == []


@pytest.mark.parametrize("pictures", [True, False])
def test_one_line_away_a_flick_puts_the_news_away_and_not_what_was_left(page, pictures):
    pg = page("H", engine="webkit", width=370, height=700, own=True, look="one-line")
    if not pictures:
        pg.evaluate("() => { card._picOf = () => null; card._refresh(); }")
    pg.wait_for_timeout(700)
    was = pg.evaluate(AWAY)
    x1, y1, x2, y2 = was["shot"] or was["und"]
    x, y = (x1 + x2) / 2 / 370, (y1 + y2) / 2 / 700
    assert bool(was["shot"]) == pictures
    move(pg, (was["go"][0] / 370 + 0.05, (was["go"][1] + 9) / 700), (0.5, 0.05))
    assert pg.evaluate(AWAY)["shot"] == was["shot"] and pg.evaluate(CALLS) == [], "from the button up is no flick"
    move(pg, (x, y), (x, 0.01))
    pg.wait_for_timeout(600)
    now = pg.evaluate(AWAY)
    assert read(pg) == ["The back door is still unlocked", "For 5 h 55 min"] and now["shot"] is None and now["go"] and now["pics"] == []
    assert pg.evaluate(CALLS) == ["set_value"]
    pg.wait_for_timeout(1000)
    pg.get_by_role("button", name="Lock the back door").click()
    pg.wait_for_timeout(900)
    pg.get_by_role("button", name="Tap again to lock the back door").click()
    pg.wait_for_timeout(300)
    assert pg.evaluate(CALLS) == ["set_value", "lock"]


def test_one_line_away_the_news_is_cleared_by_a_word_where_the_card_shares_its_page(page):
    pg = page("H", engine="webkit", width=370, height=700, look="one-line")
    pg.wait_for_timeout(700)
    pg.get_by_role("button", name="Clear", exact=True).click()
    pg.wait_for_timeout(600)
    assert read(pg)[0].startswith("The back door") and pg.evaluate(AWAY)["shot"] is None and pg.evaluate(CALLS) == ["set_value"]
    pg = page("H", engine="webkit", width=370, height=700, own=True, look="one-line")
    pg.wait_for_timeout(700)
    assert pg.get_by_role("button", name="Clear", exact=True).count() == 0
    pg.locator("simple-status-card .more").click()
    pg.wait_for_timeout(600)
    assert pg.evaluate(AWAY)["shot"] is None and pg.get_by_role("button", name="2 visits, a package").count() == 1
    pg.get_by_role("button", name="Clear what is new").click()
    pg.wait_for_timeout(600)
    assert pg.evaluate(AWAY)["shot"] is None and pg.evaluate(CALLS) == ["set_value"]


def test_one_line_away_and_nothing_new_stays_empty(page):
    pg = page("F", engine="webkit", width=370, height=700, own=True, look="one-line")
    pg.wait_for_timeout(700)
    now = pg.evaluate(AWAY)
    assert now["shot"] is None and now["go"] is None and now["pics"] == [] and pg.evaluate(HINT)["marks"] == 1


CAME = """(hours) => { const h = card._hass, id = 'sensor.camera_timeline', s = h.states[id], first = s.attributes.entries[0], now = card._clock();
  const entries = hours.map(([ago, k]) => ({ ...first, t: now - ago * 3600, k: [k], c: k === 'package' ? 'Driver leaving a box' : 'Neighbour at the front door' }));
  const at = new Date(now * 1000).toISOString(); card.hass = { ...h, states: { ...h.states, [id]: { ...s, state: '9', attributes: { ...s.attributes, entries }, last_changed: at, last_updated: at } } }; card._drawn = null; card._refresh(); }"""


def test_one_line_who_came_last_night_did_not_come_today(page):
    pg = page("P", engine="webkit", width=370, height=640, own=True, look="one-line")  # 6:41 AM: the line begins at 6 PM
    assert "omeone rang last night" in said(pg)[1] and "today" not in said(pg)[1]
    word = lambda t: pg.locator("simple-status-card .und button", has_text=t)
    pg.evaluate(CAME, [[10, "package"], [8.4, "person"]])  # 8:41 and 10:17 PM
    pg.wait_for_timeout(900)
    assert "visit, a package last night" in said(pg)[1] and "today" not in said(pg)[1]
    pg.evaluate(CAME, [[10, "package"], [9, "package"], [8.4, "person"], [0.5, "person"]])
    pg.wait_for_timeout(900)
    assert "visit today, a visit and 2 packages last night" in said(pg)[1]
    word("2 packages").click()
    pg.wait_for_timeout(600)
    assert "Tue 9:41 PM" in said(pg)[1] and "1 of 2" in said(pg)[1], "the last of last night's packages"
    word("1 of 2").click()
    pg.wait_for_timeout(600)
    assert "8:41 PM" in said(pg)[1] and "2 of 2" in said(pg)[1]


@ALL
@pytest.mark.parametrize("size", SIZES)
def test_what_did_not_happen_is_told_with_its_reason_and_done_by_hand(page, look, size):
    w, h = SIZES[size]
    pg = page("U", engine="webkit", width=w, height=h, own=True, look=look)
    rows = "() => [...card.shadowRoot.querySelectorAll('.list li')].map((e) => e.textContent.replace(/\\s+/g, ' '))"
    pg.locator("simple-status-card [data-act=proof]").last.click()
    pg.wait_for_timeout(700)
    told = [r for r in pg.evaluate(rows) if "stayed" in r or "usually on by now" in r]
    assert [t.lstrip("!· ") for t in told] == ["Living room lights are usually on by now: the automation is switched off", "Office lights stayed off: Guest mode was on"]
    # Only what failed has the colour of a warning, and no word of it is cut off at the side.
    ink = pg.evaluate("() => Object.fromEntries([...card.shadowRoot.querySelectorAll('.list [data-k^=didnt]')].map((e) => [e.textContent, [!!e.closest('.amiss'), e.scrollWidth <= e.clientWidth + 1 && e.getBoundingClientRect().right <= innerWidth]]))")
    assert ink == {"Living room lights": [True, True], "Office lights": [False, True]}
    # Both are seen without scrolling: it is what the finger came for.
    assert pg.evaluate("() => { const l = card.shadowRoot.querySelector('.list').getBoundingClientRect(), end = Math.min(innerHeight, l.bottom); return [...card.shadowRoot.querySelectorAll('.list [data-k^=didnt]')].every((e) => { const b = e.closest('li').getBoundingClientRect(); return b.top >= l.top - 1 && b.top < end - 14; }); }")
    pg.locator("simple-status-card .list button", has_text="Office lights").click()
    pg.wait_for_timeout(700)
    words = pg.evaluate("() => card.shadowRoot.querySelector('.screen').textContent").replace("\u00a0", " ")
    assert "Office lights on motion" in words and "utomation stopped at 7:37 PM" in words
    on = pg.locator("simple-status-card button", has_text="Turn the office lights on")
    on.scroll_into_view_if_needed()
    assert on.bounding_box()["height"] >= 40 and pg.evaluate(CALLS) == []
    pg.locator("simple-status-card [data-k='automation.office_lights']").first.click()
    assert pg.evaluate("window.lastMoreInfo") == "automation.office_lights"
    pg.wait_for_timeout(500)
    on.click()
    pg.wait_for_timeout(1200)
    assert pg.evaluate(CALLS) == ["turn_on"]
    words = pg.evaluate("() => card.shadowRoot.querySelector('.screen').textContent").replace("\u00a0", " ")
    assert "Office lights on, 7:40" in words and "Office lights stayed off" not in words
