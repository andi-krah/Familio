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
    for lang in ['de-DE','uk-UA']:
        p=browser.new_page(locale=lang,viewport={'width':320,'height':750})
        p.set_default_timeout(10000)
        p.route('https://**',lambda route:route.abort())
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.goto(url)
        p.click('#demo')
        p.click('#settings')
        p.click('#familyAccess summary')
        p.fill('#inviteEmail','test@example.org')
        p.click('#inviteForm button')
        assert 'test@example.org' in p.inner_text('#memberList')
        p.click('#memberList button')
        assert 'test@example.org' not in p.inner_text('#memberList')
        p.click('#profile > .row .close')
        p.click('#moneyLink')
        p.click('#fuelPanel summary')
        def save():
            p.click('#saveMoney')
            p.wait_for_selector('#moneyDlg',state='hidden')
        for n in range(2):
            p.click('#newFuel')
            p.fill('#moneyTitle','Tank '+str(n))
            p.fill('#amount',str(40+10*n))
            p.fill('#carName','Auto')
            p.fill('#carKm',str(10000+n*500))
            p.fill('#carLiters','30')
            p.select_option('#carFull','yes')
            save()
        assert '6 l/100 km' in p.inner_text('#fuelLog'),p.inner_text('#fuelLog')
        p.click('#pricePanel summary')
        p.wait_for_selector('#prices details summary')
        assert '1,333' in p.inner_text('#prices'),p.inner_text('#prices')
        p.click('#prices details summary')
        assert p.locator('#prices details h3').count()==2
        p.click('#archivePanel summary')
        p.fill('#findReceipt','Tank 1')
        assert p.locator('#archive button').count()==1
        p.click('#archive button')
        assert p.input_value('#carKm')=='10500'
        category=p.input_value('#category')
        p.click('#moneyDlg .close')
        p.click('#addMoney')
        p.select_option('#kind','Budget')
        p.fill('#moneyTitle','Limit')
        p.fill('#category',category)
        p.fill('#amount','100')
        save()
        assert '80 %' in p.inner_text('#budgetAlerts')
        p.click('#addMoney')
        p.fill('#moneyTitle','Bus')
        p.fill('#category',category)
        p.fill('#amount','10')
        save()
        assert '100 %' in p.inner_text('#budgetAlerts')
        assert '100 %' in p.text_content('#alertList')
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
        for n in range(1,5):
            p.click('#addMoney')
            p.fill('#moneyTitle','Test')
            p.fill('#moneyDay',f'2024-0{n}-02')
            p.fill('#category','Test')
            p.fill('#amount',str(n*10))
            save()
        p.click('#analysisPanel > summary')
        assert '+20,00' in p.inner_text('#trends'),p.inner_text('#trends')
        assert not errors,errors
        print(lang,'1.8 OK')
        p.close()
    browser.close()
server.shutdown()
