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
        p.click('#settings')
        p.click('#layoutSettings summary')
        p.click('[data-show=add]')
        for k in ['docsHome','goWish']:
            p.click('#'+k+'Switch')
        p.click('[data-show=selected]')
        for k in ['docsHome','goWish','calendar','shopping']:
            row='#layoutList [data-block='+k+']'
            p.click(row+' .style31')
            p.select_option(row+' .width36','half')
        p.click('#layoutDone')
        for width in [320,390,430]:
            p.set_viewport_size({'width':width,'height':800})
            assert p.evaluate("""()=>{
                const doc=document.querySelector('#dash-docsHome').getBoundingClientRect()
                const wish=document.querySelector('#dash-goWish').getBoundingClientRect()
                return doc.top===wish.top && doc.right<wish.left && doc.width<innerWidth/2 &&
                    document.documentElement.scrollWidth<=innerWidth
            }""")
        p.reload()
        p.click('#demo')
        p.wait_for_selector('#dash-calendar.half36 .mini31')
        p.click('#goCal')
        p.click('#calendarWeek')
        assert p.locator('.timelineDay').count()==7
        assert p.locator('.timelineEvent').count()==2
        p.click('#weekTimeline .row button:last-child')
        p.wait_for_selector('.timelineEvent')
        p.click('#weekTimeline .row button:nth-child(2)')
        p.click('#goNew')
        assert p.eval_on_selector('#newMenu .tileGrid','e=>e.firstElementChild.id')=='newEvent'
        p.click('#newEvent')
        p.fill('#title','Test')
        p.once('dialog',lambda d:d.dismiss())
        p.click('#edit .close')
        assert p.input_value('#title')=='Test' and p.is_visible('#edit')
        p.once('dialog',lambda d:d.accept())
        p.keyboard.press('Escape')
        p.wait_for_selector('#edit',state='hidden')
        p.click('#calendarMonth')
        assert p.is_visible('#grid')
        p.click('#goShop')
        p.click('#goNew')
        assert p.eval_on_selector('#newMenu .tileGrid','e=>e.firstElementChild.id')=='newItem'
        p.click('#newMenu .close')
        p.fill('#quickName','Hafermilch')
        p.click('#shopPrices')
        p.wait_for_selector('#findPrice')
        assert p.input_value('#findPrice')=='Hafermilch'
        p.click('#goNew')
        assert p.eval_on_selector('#newMenu .tileGrid','e=>e.firstElementChild.id')=='newMoney'
        p.click('#newMenu .close')
        p.click('#goStart')
        p.click('#goNew')
        assert p.eval_on_selector('#newMenu .tileGrid','e=>e.firstElementChild.id')=='newEvent'
        assert not errors,errors
        print(lang,'3.6 OK')
        p.close()
