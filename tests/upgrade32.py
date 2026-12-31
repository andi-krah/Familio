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
    from pathlib import Path
    from datetime import date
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
        p.click('#settings')
        p.click('#navPrefs summary')
        assert p.is_hidden('#menuOrder') and p.is_hidden('#layoutSettings')
        p.click('#prefBack')
        p.click('#layoutSettings summary')
        for k in ['tasks','meals']:
            p.click('#'+k+'Switch')
        p.click('#layoutDone')
        assert p.locator('#hiddenHome,#editHome,#start #note').count()==0
        assert p.is_hidden('#dash-tasks') and p.is_hidden('#dash-meals')
        p.reload()
        p.click('#demo')
        assert p.is_hidden('#dash-tasks') and p.is_hidden('#dash-meals')
        p.click('#settings')
        p.click('#layoutSettings summary')
        while p.locator('#layoutList .showBlock').count():
            p.locator('#layoutList .showBlock').first.click()
        p.click('#layoutDone')
        assert not p.inner_text('#start').strip() and not p.locator('#dashBlocks > div:visible').count()
        p.click('#settings')
        p.click('#layoutSettings summary')
        p.click('[data-show=add]')
        p.click('#shoppingSwitch')
        p.click('#layoutDone')
        assert p.locator('#dashBlocks > div:visible').count()==1
        assert p.is_visible('#dash-shopping')
        assert not errors,errors
        print(lang,'3.2 OK')
        p.close()
