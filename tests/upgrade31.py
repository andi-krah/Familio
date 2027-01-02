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
        p.click('#settings');p.click('#layoutSettings summary');p.click('[data-show=add]')
        for width in [320,393,430,360]:
            p.set_viewport_size({'width':width,'height':800})
            assert p.eval_on_selector_all('#layoutList.adding32 .layoutRow',"""rows=>
                rows.length>0 && rows.every(row=>{
                    const button=row.querySelector('.showBlock')
                    return button.clientWidth>=row.clientWidth-8 &&
                        button.scrollWidth<=button.clientWidth+1 && button.offsetHeight<=72
                })"""),(lang,width)
        p.fill('#cardQuery','Докум' if lang=='uk-UA' else 'Doku')
        assert p.locator('#layoutList .layoutRow:visible').count()==1
        p.click('#docsHomeSwitch')
        p.fill('#cardQuery','');p.click('[data-show=selected]')
        p.click('#layoutList [data-block=calendar] .style31')
        p.click('#layoutList [data-block=calendar] .cardOptions button')
        p.click('#layoutList [data-block=docsHome] .style31')
        p.select_option('#layoutList [data-block=docsHome] select','mint')
        p.click('#layoutList [data-block=docsHome] .moveUp')
        p.click('[data-show=add]');p.click('#goWishSwitch');p.click('[data-show=templates]')
        p.fill('#layoutName','Test')
        p.click('#saveLayout')
        p.click('#layoutReset')
        p.click('#useLayout')
        p.click('#layoutDone')
        p.click('#settings')
        p.click('#navPrefs summary')
        p.locator('#navSlots select').first.select_option('goBaby')
        p.locator('#navModes button').nth(1).click();p.locator('#menuOrder button.showBlock').first.click();p.click('#prefBack')
        p.click('#extras22 summary')
        p.locator('#plusPrefs button').nth(1).click()
        p.reload()
        p.click('#demo')
        assert p.is_visible('#goBaby')
        assert p.evaluate("Array.from(dashBlocks.children).filter(e=>e.offsetWidth).every(e=>e.offsetWidth===dashBlocks.clientWidth)")
        p.click('#mini-calendar')
        assert p.is_visible('#home')
        p.click('#goStart')
        assert p.evaluate("document.querySelector('#dash-docsHome').matches('[data-color=mint]')")
        assert p.evaluate("document.querySelector('#newMenu .tileGrid').firstElementChild.id==='newTask'")
        p.click('#goBaby')
        assert p.is_visible('#baby') and p.is_visible('#tabs')
        assert p.get_attribute('#goBaby','aria-current')=='page'
        assert not p.locator('dialog[open]').count()
        p.click('#goStart')
        assert p.is_hidden('#baby') and p.is_visible('#start')
        p.click('#goMore')
        assert p.is_visible('#moreGrid h3')
        p.fill('#menuQuery','докум' if lang=='uk-UA' else 'Doku')
        p.click('#moreGrid button')
        p.click('#documents .back38')
        p.click('#dash-goWish button')
        p.click('#houseDlg .back38')
        p.set_viewport_size({'width':320,'height':650})
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
        p.evaluate('''() => {
          const key=Object.keys(localStorage).find(k=>k.startsWith('familio-home-v1:')&&k.endsWith(':demo'))
          localStorage.setItem(key,JSON.stringify({order:['shopping','calendar'],off:['calendar'],enabled:['docsHome'],week:false}))
        }''')
        p.reload()
        p.click('#demo')
        p.wait_for_selector('#docsHome')
        assert p.evaluate("Array.from(dashBlocks.children).filter(e=>e.offsetWidth).every(e=>e.offsetWidth===dashBlocks.clientWidth)")
        assert p.is_hidden('#dash-calendar') and p.is_hidden('#week')
        assert not errors,errors
        print(lang,'3.1 OK')
        p.close()
