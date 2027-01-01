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
url = f'http://127.0.0.1:{server.server_port}/'
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
    from pathlib import Path
    from datetime import date
    for lang in ['de-DE','uk-UA']:
        p=browser.new_page(locale=lang,viewport={'width':360,'height':800},color_scheme='dark')
        p.set_default_timeout(10000)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.route('https://**',lambda route:route.abort())
        p.route('https://openholidaysapi.org/**',lambda r:r.fulfill(json=[{'name':[{'text':'Christi Himmelfahrt'}],'startDate':'2026-05-14','endDate':'2026-05-14'}] if 'PublicHolidays' in r.request.url else []))
        p.goto(url)
        p.click('#demo')
        p.click('#settings')
        p.click('#layoutSettings summary');p.click('[data-show=add]')
        for widget in ['docsHome','reviewHome']:
            p.click('#'+widget+'Switch')
        p.click('#profile > .row .close')
        p.reload()
        p.click('#demo')
        p.click('#docsHome')
        p.click('#docNew summary')
        assert p.input_value('#docScope')=='private'
        p.set_input_files('#docFile','familio-180.png')
        p.click('#docSave')
        p.click('#docRows article button:first-of-type')
        with p.expect_download() as download:
            p.click('#docRows a')
        assert download.value.path().read_bytes()==Path('familio-180.png').read_bytes()
        p.once('dialog',lambda d:d.accept())
        p.click('#docRows button:last-child')
        p.wait_for_selector('#docRows article',state='detached')
        p.click('#documents .back38')
        p.click('#reviewHome')
        p.wait_for_selector('#reviewData strong')
        p.click('#reviewNext')
        assert p.is_disabled('#reviewNext')
        p.click('#reviewDlg .back38')
        p.click('#goMore')
        p.locator('#moreGrid button').filter(has_text='Wetter' if lang=='de-DE' else 'Погода').click()
        p.fill('#regionYear','2026')
        p.select_option('#region20','NI')
        p.click('#bridgeList button')
        assert p.locator('#grid [aria-pressed=true]').get_attribute('aria-label').startswith('2026-05-15')
        assert '🌉' in p.inner_text('#list')
        assert not errors,errors
        print(lang,'2.1 OK')
        p.close()
    browser.close()
server.shutdown()
