"""Lokale Regressionstests mit Playwright und Chromium."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
import shutil


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
Thread(target=server.serve_forever, daemon=True).start()
url = f'http://localhost:{server.server_port}/'
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
    for lang in ['de-DE','uk-UA']:
        p=browser.new_page(has_touch=True,locale=lang,viewport={'width':320,'height':800},color_scheme='dark' if lang=='de-DE' else 'light')
        p.set_default_timeout(10000)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.clock.set_fixed_time('2026-05-10T10:00:00Z')
        p.route('https://**',lambda route:route.abort())
        p.route('https://openholidaysapi.org/**',lambda r:r.fulfill(json=[{'name':[{'text':'Christi Himmelfahrt'}],'startDate':'2026-05-14','endDate':'2026-05-14'}] if 'PublicHolidays' in r.request.url else []))
        p.goto(url)
        p.click('#demo')
        def size():
            assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),lang
        p.evaluate("document.getElementById('goVacation').click()")
        p.click('.trip39 summary')
        fields=p.locator('.tripNew39 input')
        fields.first.fill('Reise')
        fields.last.fill('1250,50')
        p.click('.tripNew39 button')
        p.fill('.pack39 input','Koffer')
        p.click('.pack39 button')
        p.click('.line39 input')
        p.wait_for_selector('.line39 input:checked')
        p.locator('.cost39 input').first.fill('Hotel')
        p.locator('.cost39 input').last.fill('550,50')
        p.click('.cost39 button')
        p.wait_for_function("document.querySelector('.tripTotals39').innerText.includes('700,00')")
        size()
        p.click('#goStart')
        p.evaluate("document.getElementById('goVacation').click()")
        p.wait_for_selector('.line39 input:checked')
        p.click('#goStart')
        p.evaluate("document.getElementById('goBaby').click()")
        p.click('#babyBody .primary')
        p.fill('#babyForm input[type=text]','Test')
        p.fill('#babyForm input[type=date]','2026-01-31')
        p.click('#babyForm button')
        p.click('.dashboardEdit39')
        p.uncheck('[data-dash-key=week] input')
        p.locator('[data-dash-key=menu] button').first.click()
        p.click('#profile > .row .close')
        assert not p.is_visible('.babyWeek')
        p.click('[data-baby-view=food]')
        p.click('.foodPlan39 summary')
        p.fill('.foodNew39 input[type=text]','Apfel')
        p.click('.foodNew39 button')
        p.locator('.foodPlan39 .line39 button').first.click()
        assert p.locator('#babyForm input[type=text]').first.input_value()=='Apfel'
        p.click('#babyForm button')
        p.wait_for_selector('.foods39')
        assert 'Apfel' in p.inner_text('.foods39')
        size()
        p.click('#babyBack')
        p.click('[data-baby-view=sleep]')
        p.click('#babyBody .primary')
        times=p.locator('#babyForm input[type=datetime-local]')
        times.first.fill('2026-05-09T22:00')
        times.last.fill('2026-05-10T07:00')
        p.click('#babyForm button')
        p.wait_for_selector('.track39 span')
        assert p.locator('.track39 span').count()==2
        assert '07:00:00' in p.inner_text('.sleepDay39')
        size()
        p.click('#babyBack')
        p.click('[data-baby-view=album]')
        p.click('.calendar39 summary')
        p.wait_for_selector('.months39>div')
        assert p.locator('.months39>div').count()==4
        p.locator('.months39>div').first.locator('button').last.click()
        p.set_input_files('#babyForm input[type=file]','familio-180.png')
        p.click('#babyForm button')
        p.wait_for_selector('#babyEdit',state='hidden')
        p.click('.calendar39 summary')
        p.wait_for_selector('.months39 img')
        p.locator('.months39 button').first.click()
        p.wait_for_selector('.memory39 img')
        assert '31.1.2026' in p.inner_text('.book39').replace('.0','.')
        size()
        assert not errors,errors
        print(lang,'3.9 OK')
        p.close()
    browser.close()
server.shutdown()
