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
        def prefs(key):
            p.click('#settings')
            p.click('#'+key+' summary')
        def close():
            p.click('#profile > .row .close')
        prefs('actions38')
        p.locator('#homeSlots38 select').first.select_option('newTask')
        p.locator('#homeSlots38 select').nth(1).select_option('newReceipt')
        p.locator('#babySlots38 select').first.select_option('moment')
        close()
        prefs('order38')
        p.locator('#babyOrder38 button').nth(1).click()
        close()
        prefs('layoutSettings')
        p.click('[data-show=design]')
        p.fill('#color38','#c756a3')
        p.click('#custom38')
        close()
        p.reload()
        p.click('#demo')
        p.wait_for_selector('#quick38 button')
        assert p.evaluate("document.documentElement.dataset.tone==='custom' && color38.value==='#c756a3'")
        assert p.locator('#quick38 button').count()==2
        p.locator('#quick38 button').first.click()
        p.click('#taskDialog .close')
        assert p.is_visible('#tasks')
        p.click('#tasks .back38')
        for nav in ['goMore','goContracts','goCal','goTasks','goShop','goFood','goRecipes','goMoney','goWeek','goVacation','goRegion','goWaste','goEnergy','goWish','goSearch','goDocs','goBoard','goBirth','goAlerts','goReview','goBaby']:
            p.evaluate('id=>document.getElementById(id).click()',nav)
            p.wait_for_selector('main>section:not([hidden]) .head38')
            assert p.evaluate('''() => {
                const title=document.querySelector('main>section:not([hidden]) .head38 h1').getBoundingClientRect()
                return !document.querySelector('dialog[open]') && tabs.offsetWidth && Math.abs(title.x+title.width/2-innerWidth/2)<1 && document.documentElement.scrollWidth<=innerWidth+1
            }'''),(lang,nav)
            if nav=='goContracts':
                p.wait_for_selector('#newContract')
                assert p.is_hidden('#balance')
            if nav=='goBaby':
                p.click('#babyBody .primary')
                p.fill('#babyForm input[type=text]','Test')
                p.fill('#babyForm input[type=date]','2026-01-01')
                p.click('#babyForm button')
                p.wait_for_selector('[data-baby-view=food]')
                assert p.locator('[data-baby-view]').first.get_attribute('data-baby-view')=='food'
            p.click('main>section:not([hidden]) .head38 button')
            p.wait_for_selector('#start')
        p.locator('#babyQuick button').first.click()
        p.wait_for_selector('#babyEdit')
        assert p.is_visible('#babyForm input[type=text]')
        assert not errors,errors
        print(lang,'3.8 OK')
        p.close()
    browser.close()
server.shutdown()
