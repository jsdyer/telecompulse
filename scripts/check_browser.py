"""Check paired regional surveys, coverage and detailed offers in Chrome."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright, expect
from check_long_distance import check as check_long_distance


def main():
    directory = Path(__file__).resolve().parents[1] / "dist"
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=directory))
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as play:
            import os
            path=os.getenv('CHROMIUM_PATH')
            browser = play.chromium.launch(executable_path=path) if path else play.chromium.launch(channel="chrome")
            page = browser.new_page(viewport={"width": 390, "height": 844})
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            base = f"http://127.0.0.1:{server.server_port}/"
            page.goto(base + "areas/")
            page.fill("#area-search", "Nova Scotia")
            expect(page.locator("#areas li:visible")).to_have_count(1)
            page.locator("#areas li:visible a").click()
            page.fill("#area-search", "1211012")
            expect(page.locator("#areas li:visible")).to_have_count(1)
            expect(page.locator("#areas li:visible")).to_contain_text("Oxford")
            page.goto(base + "?example=oxford")
            page.locator("#oxford-note").wait_for()
            assert page.locator('link[rel=icon]').get_attribute('href') == './phone.svg'
            assert page.locator('.identity img').evaluate('img => img.naturalWidth > 0')
            assert "1211012" in page.locator("#place option:checked").inner_text()
            assert "Gigabit" in page.locator("#stats").inner_text()
            page.get_by_role('button',name='Inspect 2024 provider offers and regional prices').click()
            assert page.locator('#rank-year').input_value()=='2024'
            page.locator("#report-year").select_option("2024")
            page.get_by_text("Starlink", exact=True).first.wait_for()
            assert "Wedgeport" in page.locator("#report-rows").inner_text()
            page.locator("#report-year").select_option("2025")
            page.get_by_text("Xplore", exact=True).first.wait_for()
            assert "City Wide" in page.locator("#report-rows").inner_text()
            page.locator("#metric").select_option("lte")
            page.locator("#oxford-note").wait_for(state="hidden")
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            assert page.locator('#metric option').count()==17
            assert page.locator('#coverage-chart svg').count()==1
            assert page.locator('#price-chart svg').count()==1
            assert page.locator('#ranking progress').count()>1
            page.locator('#metric').select_option('any50')
            page.locator('#other').select_option('BC')
            page.locator('#search-other').fill('5915001')
            page.locator('#compare').select_option('5915001-rural')
            page.locator('#rank-year').select_option('2024')
            href=page.locator('#share').get_attribute('href')
            assert 'compare=5915001-rural' in href
            page.goto(f"http://127.0.0.1:{server.server_port}/"+href)
            page.locator('#coverage-chart svg').wait_for()
            expect(page.locator('#compare')).to_have_value('5915001-rural')
            assert page.locator('#metric').input_value()=='any50'
            assert page.locator('#rank-year').input_value()=='2024'
            assert '2021A00055915001' in page.locator('#census').get_attribute('href')
            with page.expect_download() as dl:
                page.locator('#export').click()
            import csv
            with open(dl.value.path()) as f:
                records=list(csv.DictReader(f))
            assert records and all(r['Second code']=='5915001' for r in records)
            page.set_viewport_size({'width':320,'height':800})
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            page.locator('#local-history').click()
            assert '/areas/ns/1211012/' in page.url
            assert page.locator('link[rel=icon]').get_attribute('href') == '../../../phone.svg'
            assert page.locator('.identity img').evaluate('img => img.naturalWidth > 0')
            page.get_by_role('link',name='Compare this area, more speeds and survey prices').first.click()
            expect(page.locator('#place option:checked')).to_contain_text('1211012')
            page.set_viewport_size({'width':1280,'height':900})
            page.get_by_role('link',name='Rural and urban Halifax',exact=False).click()
            expect(page.locator('#compare')).to_have_value('1209034-large')
            assert '2025' in page.inner_text('#difference')
            expect(page.locator('#price-chart .series')).to_have_count(3)
            assert 'Nova Scotia · Rural' in page.inner_text('#price-chart')
            page.click('#swap')
            expect(page.locator('#market')).to_have_value('Urban')
            expect(page.locator('#compare')).to_have_value('1209034-rural')
            expect(page.locator('#price-chart')).to_contain_text('Canada · Urban')
            page.click('#swap')
            expect(page.locator('#market')).to_have_value('Rural')
            expect(page.locator('#compare')).to_have_value('1209034-large')
            page.select_option('#peer-market','same')
            expect(page.locator('#price-chart .series')).to_have_count(2)
            page.goto(f"http://127.0.0.1:{server.server_port}/?province=BC&area=5915001-large&other=NS&compare=1209034-large&market=Urban&plan=50%2F10+Mbps&report-year=2025")
            expect(page.locator('#sample')).to_contain_text('Victoria')
            expect(page.locator('#sample')).to_contain_text('Halifax')
            assert 'Langley Township' in page.inner_text('#first-name')
            assert 'Halifax' in page.inner_text('#second-name')
            assert 'Nova Scotia' in page.inner_text('#price-head')
            row=page.locator('#pricing tr').filter(has_text='2025')
            assert row.locator('td').all_text_contents()==['$59.80','$74.97','$76.79']
            assert '$15.17' in page.inner_text('#price-gap')
            public_url=page.locator('#share').get_attribute('href')
            expect(page.locator('#quote-reference')).to_contain_text('Victoria')
            page.click('#quote-example')
            expect(page.locator('#month-gap')).to_contain_text('Offer A saves $12.00')
            page.focus('#month')
            for _ in range(3):
                page.keyboard.press('ArrowRight')
            expect(page.locator('#month-gap')).to_contain_text('same over 15 months')
            page.keyboard.press('ArrowRight')
            expect(page.locator('#month-gap')).to_contain_text('Offer B saves $4.00 over 16 months')
            expect(page.locator('#quote-term')).to_have_value('12')
            expect(page.locator('#bill-A')).to_contain_text('$65.00/mo')
            expect(page.locator('#bill-A')).to_contain_text('From month 7, $70.00/mo')
            expect(page.locator('#bill-A')).to_contain_text('$0.20/mo above')
            expect(page.locator('#quote-winner')).to_contain_text('Offer B saves $36.00 over 24 months')
            assert page.locator('#quote-issues').get_attribute('href')=='/ccts-ledger/?place=British+Columbia&line=Internet#issues'
            page.select_option('#quote-region',index=1)
            expect(page.locator('#quote-reference')).to_contain_text('Halifax')
            expect(page.locator('#bill-A')).to_contain_text('$14.97/mo below')
            page.fill('#quote-regular-A','70.00')
            expect(page.locator('#match-A')).not_to_be_checked()
            expect(page.locator('#quote-example')).to_be_disabled()
            page.check('#match-A')
            expect(page.locator('#bill-A')).to_contain_text('$14.97/mo below')
            page.uncheck('#match-A')
            expect(page.locator('#bill-A')).not_to_contain_text('survey average')
            page.select_option('#quote-term','24')
            expect(page.locator('#bill-A')).to_contain_text('$1,620.00')
            page.fill('#quote-fee-A','1.15')
            page.fill('#quote-credit-A','12.55')
            expect(page.locator('#bill-A')).to_contain_text('$1,635.05')
            assert page.locator('#share').get_attribute('href')==public_url
            assert page.evaluate('localStorage.length===0 && sessionStorage.length===0')
            with page.expect_download() as download: page.click('#quote-export')
            import json
            terms=json.loads(download.value.path().read_text())
            assert terms['months']==24 and terms['version']==1
            assert terms['offers'][0]==dict(name='Offer A',monthly=71.15,promo=51.15,promoMonths=6,setup=60,credit=12.55,creditMonth=1)
            assert page.locator('#quote-transfer a').get_attribute('href')=='/plancost/#import-terms'
            page.set_viewport_size({'width':320,'height':800})
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            page.fill('#quote-duration-A','1.5')
            expect(page.locator('#quote-winner')).to_be_hidden()
            expect(page.locator('#quote-export')).to_be_disabled()
            page.fill('#quote-duration-A','6')
            page.set_viewport_size({'width':1280,'height':900})
            page.check('#zoom')
            assert 'zoom=1' in page.locator('#share').get_attribute('href')
            page.click('#sample a')
            expect(page.locator('#report-rows')).to_contain_text('Bell Canada')
            expect(page.locator('#report-rows')).to_contain_text('TekSavvy')
            with page.expect_download() as dl: page.click('#export')
            with open(dl.value.path()) as f:
                obs=next(r for r in csv.DictReader(f) if r['Year']=='2025')
            assert obs['Second province CAD/month']=='74.97' and obs['Canada CAD/month']=='76.79'
            page.fill('#search-other','nonexistent-area')
            expect(page.locator('#price-chart .series')).to_have_count(2)
            assert 'Nova Scotia' not in page.inner_text('#price-head')
            page.fill('#search-other','1209034')
            page.select_option('#compare','1209034-large')
            page.select_option('#service','Mobile')
            expect(page.locator('#match-B')).not_to_be_checked()
            expect(page.locator('#bill-B')).not_to_contain_text('survey average')
            expect(page.locator('#quote-issues')).to_contain_text('Wireless')
            page.select_option('#speed','Lowest price')
            expect(page.locator('#quote-match')).to_be_hidden()
            page.click('#quote-clear')
            expect(page.locator('#quote-regular-A')).to_have_value('')
            expect(page.locator('#quote-transfer')).to_be_hidden()
            expect(page.locator('#schedule')).to_be_hidden()
            for measure, plan, tier in [('100plus','100/15 Mbps',''), ('lte','20GB','LTE'), ('nr','20GB','5G')]:
                button = page.locator(f'[data-metric="{measure}"]')
                button.click()
                expect(button).to_have_attribute('aria-pressed','true')
                expect(page.locator('#metric')).to_have_value(measure)
                expect(page.locator('#plan')).to_have_value(plan)
                expect(page.locator('#speed')).to_have_value(tier)
            page.context.grant_permissions(['clipboard-write','clipboard-read'])
            page.click('#copy')
            expect(page.locator('#share-status')).to_contain_text('link copied')
            assert page.evaluate('navigator.clipboard.readText()') == page.locator('#share').evaluate('a => a.href')
            expect(page.locator('#price-chart .series')).to_have_count(3)
            page.set_viewport_size({'width':320,'height':800})
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            page.click('#world-link')
            page.wait_for_selector('#world-plot svg')
            assert page.locator('#domestic').is_hidden()
            page.select_option('#world-year','2024')
            assert '1.12 percentage points' in page.inner_text('#world-gap')
            page.select_option('#indicator','mobile')
            page.wait_for_selector('#world-plot svg')
            page.select_option('#world-a','BRA')
            page.select_option('#world-b','ZAF')
            page.select_option('#world-year','2018')
            assert 'subscriptions per 100' in page.inner_text('#world-gap')
            assert 'year=2018' in page.locator('#world-share').get_attribute('href')
            assert '%' not in page.inner_text('#world-plot')
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            page.click('#local-link')
            expect(page.locator('#domestic')).to_be_visible()
            assert page.input_value('#service')=='Mobile'
            page.click('#world-link')
            page.wait_for_selector('#world-plot svg')
            assert page.input_value('#world-year')=='2018'
            page.click('#world-swap')
            expect(page.locator('#world-a')).to_have_value('ZAF')
            expect(page.locator('#world-b')).to_have_value('BRA')
            expect(page.locator('#world-year')).to_have_value('2018')
            page.click('#quotes-link')
            # hashchange runs after the click. Wait for the view switch in Chrome.
            expect(page.locator('#quotes-link')).to_have_attribute('aria-current', 'page')
            expect(page.locator('#quotes')).to_be_visible()
            expect(page.locator('#international')).to_be_hidden()
            page.goto(base)
            page.set_viewport_size({"width": 320, "height": 860})
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            page.click("#payphone-quiz")
            page.wait_for_selector("#options button")
            assert "#year=2013&mode=homes&from=2013&quiz=10" in page.url
            assert page.locator("body").get_attribute("data-tool-id") == "lastpayphone"
            page.locator("#options button").filter(has_text="2024").click()
            expect(page.locator("#feedback")).to_contain_text("Right!")
            page.goto(base)
            page.click("#payphone-story")
            page.wait_for_selector("#lamps .on")
            assert page.locator("#lamps .on").count() == 8
            stamp = page.locator(".lead .eyebrow span").bounding_box()
            assert stamp["x"] + stamp["width"] <= page.locator(".lead img").bounding_box()["x"]
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            page.select_option("#to", "2019")
            expect(page.locator("#mobile-year")).to_contain_text("2019")
            page.click("#mobile-year")
            expect(page.locator("#world-year")).to_have_value("2019")
            expect(page.locator("#indicator")).to_have_value("mobile")
            page.select_option("#world-year", "2024")
            page.click("#payphone-year")
            expect(page.locator("#to")).to_have_value("2024")
            assert page.locator("#lamps .on").count() == 9
            assert not errors, errors
            check_long_distance(browser, base)
            browser.close()
    finally:
        server.shutdown()


if __name__ == "__main__":
    main()
