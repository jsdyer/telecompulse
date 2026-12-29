"""Check the published call explorer on its own or from the regular browser suite."""
import csv
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def check(browser, base):
    page = browser.new_page(viewport={"width": 390, "height": 844})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_default_timeout(7000)
    layout = os.getenv("COOLCODE_ASSETS")
    if layout:
        # Use the generated hub toolbar under its expected path. Never contact production.
        from urllib.parse import urlsplit
        def local_deployment(route):
            path = urlsplit(route.request.url).path
            if path.startswith("/assets/"):
                target = Path(layout) / path.removeprefix("/assets/")
            elif path.startswith("/telecompulse/"):
                target = ROOT / "dist" / path.removeprefix("/telecompulse/")
            else:
                route.fulfill(status=204)
                return
            if target.is_dir():
                target = target / "index.html"
            if target.is_file():
                route.fulfill(path=str(target))
            else:
                route.fulfill(status=404)
        page.route("**/*", local_deployment)
        base = "https://coolcode.ca/telecompulse/"
    page.goto(base)
    page.locator("#long-distance-story").click()
    expect(page.locator("#route option")).to_have_count(38)
    expect(page.locator("#year option")).to_have_count(45)
    expect(page.locator("#price")).to_have_text("$6.70")
    expect(page.locator("#discount")).to_contain_text("$1.20")
    expect(page.locator("#trend polyline")).to_have_count(3)
    if layout:
        page.get_by_role("button", name="All tools", exact=False).first.wait_for()
    for width in (320, 390, 1280):
        page.set_viewport_size({"width":width, "height":844})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        assert page.locator("#price").bounding_box()["y"] < 550
        assert page.locator("#route").bounding_box()["y"] < 700
        if os.getenv("CHECK_CALL_SHOTS"):
            page.screenshot(path=str(ROOT / "dist/checks" / f"long-distance-{width}.png"))
    page.set_viewport_size({"width":320,"height":844})
    page.click("#compare-link")
    expect(page.locator("#carrier-lead")).to_contain_text("Sprint is lowest")
    expect(page.locator("#carrier-year")).to_have_value("1980")
    assert page.locator("#year").input_value() == "1950"
    if os.getenv("CHECK_CALL_SHOTS"):
        page.screenshot(path=str(ROOT / "dist/checks/carriers.png"))
    page.select_option("#carrier-year","1994")
    expect(page.locator("#carrier-results")).to_contain_text("+$0.001")
    expect(page.locator("#carrier-note")).to_contain_text("rounded to cents")
    page.select_option("#carrier-line","bus")
    expect(page.locator("#carrier-results .lowest")).to_have_count(2)
    page.select_option("#carrier-line","res")
    page.select_option("#carrier-year","1980")
    page.select_option("#carrier-period","evening")
    expect(page.locator("#carrier-results")).to_contain_text("Unlisted")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.select_option("#route","nyc-det")
    page.select_option("#carrier-period","day")
    page.select_option("#carrier-year","1993")
    expect(page.locator("#carrier-note")).to_contain_text("$2.00 in Table 7.4 and $2.40 in Table 7.1")
    page.select_option("#route","la-hou")
    expect(page.locator("#carrier-note")).to_contain_text("groups Dallas and Houston")
    page.select_option("#route","nyc-sf-la")
    page.select_option("#year","1950")
    page.click('[data-period="evening"]')
    expect(page.locator("#price")).to_have_text("No rate")
    page.click('[data-jump="1963"]')
    expect(page.locator("#price")).to_have_text("$4.90")
    page.locator("#dial").focus()
    page.keyboard.press("ArrowRight")
    expect(page.locator("#year")).to_have_value("1964")
    page.select_option("#year","1994")
    page.select_option("#line","bus")
    page.select_option("#route","bos-hou")
    page.click('[data-period="day"]')
    page.select_option("#minutes","5")
    page.reload()
    expect(page.locator("#line")).to_have_value("bus")
    expect(page.locator("#price")).to_have_text("$1.49")
    expect(page.locator("#reference")).to_contain_text("US$1.4875")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.click("#show-row")
    expect(page.locator("#rows tbody tr")).to_have_count(47)
    expect(page.locator("#rows tr[aria-current] .cell")).to_have_text("1.4875")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    with page.expect_download() as downloaded:
        page.click("#selected")
    with open(downloaded.value.path(),encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
    assert len(rows) == 47 and all(row["route"]=="bos-hou" for row in rows)
    assert rows[0]["evening10"] == "" and rows[-2]["day5"]=="1.4875"
    page.locator("#choices button").first.click()
    expect(page.locator("#reveal a")).to_have_count(2)
    page.locator("#reveal a").first.click()
    expect(page.locator("#rows tr[aria-current] .cell")).not_to_have_text("—")
    page.click("#next")
    expect(page.locator("#choices button").first).to_be_enabled()
    page.locator("#carrier-stories a").first.press("Enter")
    expect(page.locator("#carrier-note")).to_contain_text("five minutes cost $4.34 and ten cost $2.57")
    expect(page.locator("#carrier-note")).to_contain_text("$1.344 in Table 7.1")
    page.reload()
    expect(page.locator("#carrier-year")).to_be_focused()
    assert page.locator("#carrier-heading").bounding_box()["y"] < 260
    page.locator("#carrier-stories a").nth(1).click()
    expect(page.locator("#carrier-note")).to_contain_text("$2.40 in Table 7.1")
    page.locator("#carrier-stories a").last.click()
    expect(page.locator("#carrier-lead")).to_contain_text("$0.001")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert not errors, errors
    page.close()


if __name__ == "__main__":
    server=ThreadingHTTPServer(("127.0.0.1",0),partial(SimpleHTTPRequestHandler, directory=ROOT/"dist"))
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as play:
            path = os.getenv("CHROMIUM_PATH")
            browser = play.chromium.launch(executable_path=path) if path else play.chromium.launch(channel="chrome")
            check(browser, f"http://127.0.0.1:{server.server_port}/")
            browser.close()
    finally:
        server.shutdown()
