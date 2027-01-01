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
        p=browser.new_page(has_touch=True,locale=lang,viewport={'width':360,'height':800},color_scheme='dark')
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
        cards='#dashBlocks > div:visible'
        order=lambda:p.locator(cards).evaluate_all("els=>els.map(e=>e.id)")
        before=order()
        a,b=[p.locator(cards).nth(i).bounding_box() for i in (0,1)]
        gesture('#'+before[0],0,b['y']+b['height']*.8-a['y']-a['height']/2,True)
        assert order()[:2]==[before[1],before[0]],(before,order())
        p.reload()
        p.click('#demo')
        assert order()[:2]==[before[1],before[0]]
        p.click('#goShop')
        items=p.locator('#groups .lineItem')
        n=items.count()
        gesture('#groups .lineItem',0,-75)
        assert items.count()==n and not p.is_visible('#product')
        gesture('#groups .lineItem',100)
        assert items.count()==n-1 and not p.is_visible('#product')
        gesture('#checked .lineItem',100)
        assert items.count()==n
        gesture('#groups .lineItem',-100)
        p.click('#product .close')
        p.click('#goTasks')
        gesture('#taskList .taskRow',-100)
        p.click('#taskDialog .close')
        n=p.locator('#taskList .taskRow').count()
        gesture('#taskList .taskRow',100)
        assert p.locator('#taskList .taskRow').count()==n-1
        p.click('#goMore')
        p.locator('#moreGrid button').filter(has_text='Babyplaner' if lang=='de-DE' else 'Планер малюка').click()
        p.click('#babyBody .primary')
        p.fill('#babyForm input[type=text]','Test')
        p.fill('#babyForm input[type=date]','2026-01-01')
        p.select_option('#babyForm select','boys')
        p.click('#babyForm button')
        p.click('[data-baby-view=sleep]')
        assert p.inner_text('.sleepSummary37 strong')=='—'
        for start,end in [('07','08'),('10','11')]:
            p.click('#babyBody .primary')
            times=p.locator('#babyForm input[type=datetime-local]')
            times.first.fill('2026-05-09T'+start+':00')
            times.last.fill('2026-05-09T'+end+':00')
            p.click('#babyForm button')
            p.wait_for_selector('#babyEdit',state='hidden')
        assert p.inner_text('.sleepSummary37 strong')=='02:00:00'
        p.select_option('.sleepPeriod37','14')
        assert p.locator('#babyBody progress').count()==14
        p.click('#babyBack')
        p.click('[data-baby-view=growth]')
        for i in [1,2]:
            p.click('#babyBody .primary')
            p.fill('#babyForm input[type=datetime-local]',f'2026-01-0{i}T12:00')
            p.locator('#babyForm input[type=number]').first.fill(str(3+i/10))
            p.click('#babyForm button')
            p.wait_for_selector('#babyEdit',state='hidden')
        assert '+0,1' in p.inner_text('.growthChange37')
        p.click('.growthNav37 button:first-child')
        assert p.input_value('.growthValues')=='0'
        p.uncheck('#babyBody input[type=checkbox]')
        assert p.input_value('.growthValues')=='0'
        p.click('.growthNav37 button:last-child')
        assert p.input_value('.growthValues')=='1'
        assert p.locator('.growthPlots37 canvas').count()==1
        assert p.evaluate('babyBody.scrollWidth<=babyBody.clientWidth+1')
        assert p.get_attribute('#goMore','aria-current')=='page'
        p.click('#goNew')
        p.click('#babyMenu .close')
        p.click('#goCal')
        assert p.is_hidden('#baby') and p.is_visible('#home')
        assert p.locator('#babyBody > *').count()==0
        p.click('#goNew')
        p.wait_for_selector('#newMenu')
        assert not errors,errors
        print(lang,'3.7 OK')
        p.close()
    browser.close()
server.shutdown()
