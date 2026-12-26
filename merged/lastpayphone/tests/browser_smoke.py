import functools, os, threading, tempfile
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def activity(page):
    click = page.click
    text = page.inner_text
    assert "8" == text("#lit")
    assert page.locator("#lamps .on").count() == 8
    assert "86.9%" in text("#difference")
    assert "1,250" in text("#reach")
    assert "LLD7" in text("#file")
    click("#swap")
    assert text("#lit") == "61" and "up 662.5%" in text("#difference")
    click("#ahead")
    assert "2014" in text("#sign")
    page.press("#scrub","End")
    assert "2025" in text("#sign")
    click("#run")
    click("#run")
    page.select_option("#from","2023")
    page.select_option("#to","2024")
    assert "1.1 × 10 = 11" in text("#proof") and "0.9 × 10 = 9" in text("#proof")
    page.reload()
    page.wait_for_selector("#town")
    assert page.input_value("#to") == "2024"
    click("#quick" if page.viewport_size["width"]<770 else "#challenge")
    assert "quiz=10" in page.url
    page.reload()
    page.wait_for_selector("#options button")
    seen=set()
    for i in range(5):
        assert not page.is_visible("#history")
        assert not page.is_visible("#details")
        mark=int(text("#prompt").split("below ")[1].split()[0])
        assert mark not in seen
        seen.add(mark)
        year={10:2024,20:2020,30:2018,40:2016,50:2015}[mark]
        page.locator("#options button").filter(has_text=str(year)).press("Enter")
        assert "Right!" in text("#feedback")
        assert str(year) in text("#sign") and str(year-1) in text("#proof")
        assert page.locator("#options button:disabled").count()==4
        if i==4:
            assert "5 out of 5" in text("#feedback")
        click("#next")
    assert "0 correct" in text("#score")
    click("#challenge")
    assert page.is_visible("#pair")
    click("[data-mode=count]")
    page.locator("#guesses button").filter(has_text="16").click()
    assert "Right!" in text("#answer")
    assert page.locator("#wall").evaluate("(w)=>w.getBoundingClientRect().right <= w.closest('.panel').getBoundingClientRect().right")
    assert "13,429" in text("#total")
    assert page.locator("#wall img:not(.off)").count() == 16
    click("[data-mode=revenue]")
    assert "$96.91" in text("#total")
    click("#play")
    click("#play")
    click("#history button:nth-child(3)")


def check():
    server = ThreadingHTTPServer(
        ("127.0.0.1", 0), functools.partial(Handler, directory=str(ROOT / "dist"))
    )
    threading.Thread(target=server.serve_forever, daemon=True).start()
    output = ROOT / "browser-checks"
    output.mkdir(exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path=os.getenv("CHROMIUM_PATH") or None, args=["--no-sandbox"]
        )
        for w in [360, 1280, 320]:
            page = browser.new_page(
                viewport={"width": w, "height": 900}, reduced_motion="reduce"
            )
            page.set_default_timeout(7000)
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.route(
                "**/assets/*.js",
                lambda route: route.fulfill(content_type="text/javascript", body=""),
            )
            page.goto("http://127.0.0.1:%s/" % server.server_port)
            page.wait_for_selector("#workspace", state="visible")

            def inspect():
                assert not errors, errors
                measured = page.evaluate("document.documentElement.scrollWidth")
                assert measured <= w + 1, (
                    measured,
                    w,
                    page.evaluate(
                        '[...document.querySelectorAll("*")].filter(x=>x.getBoundingClientRect().right>innerWidth+2).map(n=>n.tagName+"#"+n.id).slice(0,10)'
                    ),
                )

            inspect()
            page.screenshot(path=output / (str(w) + ".png"), full_page=True)
            activity(page)
            inspect()
            original = page.url
            page.reload()
            page.wait_for_selector("#workspace")
            assert page.url == original, (original, page.url)
            page.locator("#source-link").click()
            assert page.url == original
            inspect()
            # A new selection in the same tab must replace the displayed comparison.
            import json

            preset = json.loads((ROOT / "scripts/edition.json").read_text())["presets"][
                1
            ][1]
            if original.split("#")[-1] != preset:
                with page.expect_request("**/series.json"):
                    page.evaluate("(p) => { location.hash = p }", preset)
                page.wait_for_selector("#workspace")
                assert not errors
            page.close()
        browser.close()
    server.shutdown()
    print("Browser checks passed")


if __name__ == "__main__":
    check()
