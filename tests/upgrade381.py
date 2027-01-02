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
        def gesture(selector,dx,dy=0,hold=False):
            el=p.locator(selector).first
            el.evaluate("e=>e.scrollIntoView({block:'center'})")
            p.wait_for_timeout(200)
            box=el.bounding_box()
            x=box['x']+box['width']/2
            y=box['y']+box['height']/2
            if browser.browser_type.name=='chromium':
                session=p.context.new_cdp_session(p)
                def touch(event,x,y):
                    session.send('Input.dispatchTouchEvent',dict(type=event,touchPoints=[] if event=='touchEnd' else [dict(x=x,y=y)]))
                touch('touchStart',x,y)
                if hold:p.wait_for_timeout(520)
                for i in range(1,6):touch('touchMove',x+dx*i/5,y+dy*i/5)
                touch('touchEnd',x+dx,y+dy)
                session.detach()
            else:
                p.mouse.move(x,y)
                p.mouse.down()
                if hold:p.wait_for_timeout(520)
                p.mouse.move(x+dx,y+dy,steps=6)
                p.mouse.up()
            p.wait_for_timeout(200)
        def setup():
            p.evaluate("document.getElementById('goBaby').click()")
            p.click('#babyBody .primary')
            p.fill('#babyForm input[type=text]','Test')
            p.fill('#babyForm input[type=date]','2026-01-01')
            p.click('#babyForm button')
            p.wait_for_selector('[data-baby-view=sleep]')
        setup()
        keys=lambda:p.locator('[data-baby-view]').evaluate_all('els=>els.map(e=>e.dataset.babyView)')
        original=keys()
        assert len(original)==14
        gesture('[data-baby-view=sleep]',0,-80)
        assert keys()==original
        gesture('[data-baby-view=sleep]',145,0,True)
        assert keys()[:3]==['food','sleep','growth'],keys()
        p.click('.editBabyMenu')
        p.wait_for_selector('#babyOrder38 input')
        assert p.evaluate("profile.scrollWidth<=profile.clientWidth+1")
        gesture('[data-baby-key=food] .babyGrip',0,120)
        settings=lambda:p.locator('[data-baby-key]').evaluate_all('els=>els.map(e=>e.dataset.babyKey)')
        assert settings()[:3]==['sleep','growth','food'],settings()
        p.uncheck('[data-baby-key=growth] input')
        p.click('#profile > .row .close')
        assert keys()[:3]==['sleep','food','health'],keys()
        p.click('#goNew')
        assert p.locator('#babyTiles button').count()==8
        p.click('#babyMenu .close')
        gesture('[data-baby-view=sleep]',145,0,True)
        assert keys()[:2]==['food','sleep']
        p.reload()
        p.click('#demo')
        setup()
        assert keys()[:3]==['food','sleep','health'] and len(keys())==13
        p.click('.editBabyMenu')
        p.click('#babyShowAll')
        assert settings()[:3]==['food','growth','sleep']
        p.click('#babyReset38')
        assert settings()==original
        p.click('#profile > .row .close')
        assert keys()==original
        p.click('.editBabyMenu')
        p.eval_on_selector_all('#babyOrder38 input','boxes=>boxes.forEach(b=>b.click())')
        p.click('#profile > .row .close')
        assert not keys() and p.is_hidden('#goNew')
        p.click('.editBabyMenu')
        p.click('#babyShowAll')
        p.click('#profile > .row .close')
        assert keys()==original and p.is_visible('#goNew')
        assert not errors,errors
        print(lang,'3.8.1 OK')
        p.close()
    browser.close()
server.shutdown()
