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
        def more(title):
            p.click('#goMore')
            p.locator('#moreGrid button').filter(has_text=title).click()
        uk=lang=='uk-UA'
        p.click('#settings')
        p.click('#extras22 summary')
        p.click('#plusPrefs label:first-child input')
        p.click('#profile > .row .close')
        p.click('#goNew')
        assert p.is_hidden('#newEvent') and p.is_visible('#newReceipt')
        p.click('#newMenu .close')
        more('бажань' if uk else 'Wunschlisten')
        p.click('#houseAdd')
        p.fill('#houseName','Buch')
        p.fill('#wishURL','https://example.org')
        p.set_input_files('#wishFile','familio-180.png')
        p.click('#houseForm .primary')
        p.wait_for_selector('#houseRows img')
        assert p.get_attribute('#houseRows a','href').startswith('https://example.org')
        p.click('#houseDlg .back38')
        more('Огляд тижня' if uk else 'Wochenübersicht')
        p.wait_for_selector('#planBody button')
        assert p.locator('#planBody button').count()==7
        p.click('#plan22 .back38')
        more('Документи' if uk else 'Dokumente')
        p.click('#docNew summary')
        p.set_input_files('#docFile','familio-180.png')
        p.fill('#docTitle','Pluto')
        p.click('#docSave')
        p.wait_for_selector('#docRows article')
        p.click('#documents .back38')
        p.click('#globalSearch')
        p.fill('#lookupQ','Pluto')
        p.click('#lookupResults button')
        assert p.input_value('#docQuery')=='Pluto'
        p.click('#documents .back38')
        p.evaluate("localStorage.setItem('familio-region-demo',JSON.stringify({state:'NI'}))")
        p.reload()
        p.click('#demo')
        more('Планування відпустки' if uk else 'Urlaubsplaner')
        p.fill('#planBody input[type=number]','1')
        p.wait_for_function("document.querySelector('#planBody button')?.textContent.includes('14')")
        p.select_option('#planBody select',index=1)
        p.wait_for_selector('#planBody button')
        p.click('#plan22 .back38')
        p.evaluate("localStorage.setItem('familio22:demo:sun','1')")
        p.reload()
        p.click('#demo')
        p.wait_for_selector('#planBody button')
        assert '11' in p.inner_text('#planBody button:first-child')
        p.click('#plan22 .back38')
        c=p.context.new_cdp_session(p)
        c.send('WebAuthn.enable')
        c.send('WebAuthn.addVirtualAuthenticator',{'options':{'protocol':'ctap2','transport':'internal','hasResidentKey':True,'hasUserVerification':True,'isUserVerified':True}})
        p.evaluate("async()=>{await (await import('./gate.js?v=381')).gate('tester')}")
        p.click('#settings')
        p.on('dialog',lambda d:d.accept())
        p.click('#security32 summary');p.click('#protect')
        p.wait_for_function("localStorage.getItem('familio-gate:tester')!==null")
        p.evaluate("window.dispatchEvent(new Event('pagehide'))")
        p.click('#unlock22')
        p.wait_for_selector('#gate22',state='hidden')
        assert not errors,errors
        print(lang,'2.2 OK')
        p.close()
