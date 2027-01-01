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
    # Nur die OCR-Antwort simulieren. Der Rest läuft durch den echten Dateidialog.
    from pathlib import Path
    script = Path('scan.js').read_text().replace('export function recognizePage(canvas,signal,onReady){','''export async function recognizePage(){
      return ['JET','Kaffee 3,50 EUR','Super E10 Zapfpunkt: 02','本 20,00 Liter 36,00 EUR',
       '1,800 EUR pro Liter','Gesamt Brutto 39,50 EUR','14.06.2026'].map((text,i)=>({
       text,score:1,poly:[[0,i*40],[400,i*40+20]]}))
    }
    function original(canvas,signal,onReady){''')
    for lang in ['de-DE','uk-UA']:
        page=browser.new_page(locale=lang,viewport={'width':320,'height':750})
        page.set_default_timeout(4000)
        page.route('https://**',lambda route:route.abort())
        page.route('**/scan.js?*',lambda route:route.fulfill(body=script,content_type='text/javascript'))
        page.goto(url)
        page.click('#demo')
        def scan(home=False):
            if home:
                page.click('#goNew')
                page.click('#newReceipt')
            else:
                page.click('#receiptStart')
            page.set_input_files('#receiptFile','familio-180.png')
            page.wait_for_selector('#moneyDlg[open]')
        scan(home=True)
        assert page.is_checked('#splitBon')
        assert page.locator('.bonItem input').nth(2).input_value()=='Super E10 · 20,00 Liter'
        for width in [320,390,430]:
            page.set_viewport_size({'width':width,'height':750})
            assert page.evaluate('''() => {
                const label=document.querySelector('#splitLabel')
                const panel=document.querySelector('#bonPanel')
                return label.scrollWidth<=label.clientWidth+1 && panel.scrollWidth<=panel.clientWidth+1 &&
                  document.querySelector('#splitBon').offsetWidth<=24
            }''')
        page.set_viewport_size({'width':320,'height':750})
        assert '1,800' in page.inner_text('#fuelInfo')
        assert page.locator('.bonItem select').evaluate_all('els=>els.map(e=>e.value)')==['Lebensmittel','Mobilität']
        page.locator('.bonItem select').first.select_option('Freizeit')
        page.fill('#amount','40,00')
        page.click('#saveMoney')
        assert page.is_visible('#moneyDlg')
        page.click('#useBonSum')
        assert page.input_value('#amount')=='39,50'
        page.click('#saveMoney')
        page.wait_for_selector('#moneyDlg',state='hidden')
        page.click('#stats summary')
        stats=page.inner_text('#breakdown')
        assert '36,00' in stats and '3,50' in stats,stats
        assert '39,50' in page.inner_text('#balance')
        scan()
        assert page.inner_text('#bonDupe')
        page.uncheck('#splitBon')
        page.fill('#amount','40,00')
        page.once('dialog',lambda dialog:dialog.accept())
        page.click('#saveMoney')
        page.wait_for_selector('#moneyDlg',state='hidden')
        assert '79,50' in page.inner_text('#balance')
        print(lang,'OK')
        page.close()
    browser.close()
server.shutdown()
