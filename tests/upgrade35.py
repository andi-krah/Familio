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
        p=browser.new_page(locale=lang,viewport={'width':360,'height':800},color_scheme='dark')
        p.set_default_timeout(10000)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.clock.set_fixed_time('2026-05-10T10:00:00Z')
        p.route('https://**',lambda route:route.abort())
        p.route('https://openholidaysapi.org/**',lambda r:r.fulfill(json=[{'name':[{'text':'Christi Himmelfahrt'}],'startDate':'2026-05-14','endDate':'2026-05-14'}] if 'PublicHolidays' in r.request.url else []))
        p.goto(url)
        p.click('#demo')
        assert p.is_hidden('#dash-weekAhead')
        p.click('#settings')
        p.click('#layoutSettings summary')
        p.click('[data-show=add]')
        p.click('#weekAheadSwitch')
        p.click('#layoutDone')
        assert p.locator('.aheadDay').count()==3
        p.locator('.aheadDay').first.click()
        p.click('#add')
        p.fill('#time','16:00')
        assert p.is_visible('#calendarConflicts')
        p.select_option('#person','3')
        assert p.is_hidden('#calendarConflicts')
        p.check('#allDay')
        assert p.is_visible('#calendarConflicts')
        p.once('dialog',lambda dialog:dialog.accept())
        p.click('#edit .close')
        p.click('#goShop')
        p.fill('#quickName','Hafermilch')
        p.click('#quick button')
        p.fill('#quickName','Hafemilch')
        p.click('#similarItems button')
        assert p.input_value('#productName')=='Hafermilch'
        p.click('#product .close')
        p.click('#goMore')
        p.fill('#menuQuery','Finazen' if lang=='de-DE' else 'Фінаси')
        p.press('#menuQuery','Enter')
        p.click('#report summary')
        p.select_option('#reportRange','3')
        p.click('#priorReport summary')
        assert p.locator('#priorTotals .moneyLine').count()==4
        assert p.eval_on_selector('#report','e=>e.scrollWidth<=e.clientWidth+1')
        p.reload()
        p.click('#demo')
        p.wait_for_selector('#dash-weekAhead')
        assert not errors,errors
        print(lang,'3.5 OK')
        p.close()
