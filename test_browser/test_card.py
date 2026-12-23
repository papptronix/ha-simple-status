"""The card in a real browser, on the demo's made-up home."""
import json

import pytest


def said(pg):
    return " ".join(pg.locator("simple-status-card h1").inner_text().split())


def calls(pg):
    return pg.evaluate("hassNow().calls")


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
@pytest.mark.parametrize("moment, words", [("A", "All is well"), ("B", "unlocked"), ("C", "package"), ("D", "Water")])
def test_each_moment_is_one_sentence_and_nothing_sticks_out(page, engine, moment, words):
    pg = page(moment, engine=engine)
    assert words.lower() in said(pg).lower()
    assert pg.evaluate("document.documentElement.scrollWidth <= innerWidth")


def test_a_calm_home_has_no_button_to_press(page):
    pg = page("A")
    assert pg.locator("simple-status-card button.go").count() == 0 and calls(pg) == []


def test_locking_up_asks_once_more_and_then_does_exactly_what_it_said(page):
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


def test_a_double_tap_counts_once(page):
    pg = page("B")
    pg.locator("simple-status-card button.go").dblclick()
    pg.wait_for_timeout(300)
    assert calls(pg) == []


def test_what_was_checked_opens_and_closes(page):
    pg = page("A")
    pg.locator("simple-status-card [data-act=proof]").first.click()
    pg.wait_for_timeout(500)
    shown = pg.locator("simple-status-card .screen").inner_text()
    assert "leak sensors" in shown and "10" not in said(pg), shown
    pg.locator("simple-status-card [data-act=proof], simple-status-card [data-act=shut]").first.click()
    pg.wait_for_timeout(500)
    assert "leak sensors" not in pg.locator("simple-status-card .screen").inner_text() and "All is well" in said(pg)


def test_the_card_knows_its_version_and_has_an_editor(page):
    pg = page("A")
    names = pg.evaluate("customElements.get('simple-status-card').getConfigForm().schema.map((s) => s.name)")
    assert names == ["theme", "height", "exclude", "may_be_offline", "water_valve", "low_battery", "learn_moves", "store"]
    assert pg.evaluate("window.customCards.find((c) => c.type === 'simple-status-card').name") == "HA Simple Status"
    version = json.load(open("package.json"))["version"]
    assert open("dist/ha-simple-status.js").read(80).startswith(f"/*! HA Simple Status {version} ")
