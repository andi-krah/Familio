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
        p=browser.new_page(locale=lang,viewport={'width':320 if lang=='de-DE' else 390,'height':800},color_scheme='dark' if lang=='de-DE' else 'light')
        p.set_default_timeout(10000)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.clock.set_fixed_time('2026-05-10T10:00:00Z')
        p.route('https://**',lambda route:route.abort())
        p.route('https://openholidaysapi.org/**',lambda r:r.fulfill(json=[{'name':[{'text':'Christi Himmelfahrt'}],'startDate':'2026-05-14','endDate':'2026-05-14'}] if 'PublicHolidays' in r.request.url else []))
        p.goto(url)
        p.on('dialog',lambda d:d.accept())
        p.click('#demo')
        p.click('#goMore')
        p.locator('#moreGrid button').filter(has_text='Babyplaner' if lang=='de-DE' else 'Планер малюка').click()
        p.click('#babyBody .primary')
        p.fill('#babyForm input[type=text]','Test')
        p.fill('#babyForm input[type=date]','2026-01-01')
        p.select_option('#babyForm select','boys')
        p.set_input_files('#babyForm input[type=file]','familio-180.png')
        p.click('#babyForm button')
        p.wait_for_selector('#babyHome .babyPortrait',state='attached')
        assert p.locator('#babyBody .tileGrid button svg').count()==14
        assert p.eval_on_selector('#babyBody .tileGrid','''grid=>{
            const tiles=[...grid.children]
            const plus=babyPlus.getBoundingClientRect(),body=babyBody.getBoundingClientRect()
            return plus.top>=body.bottom && Math.abs(body.right-innerWidth)<1 &&
                Math.abs(plus.right-grid.getBoundingClientRect().right)<1 &&
                babyBody.scrollWidth<=babyBody.clientWidth+1 && tiles.every((tile,i)=>tile.scrollWidth<=tile.clientWidth+1 &&
                tile.offsetTop===tiles[i^1].offsetTop)
        }''')
        p.click('[data-baby-view=profile]')
        p.click('#babyEdit .close')
        p.click('.babyTimer button')
        p.wait_for_selector('#babyBody .babyClock')
        p.clock.set_fixed_time('2026-05-10T11:00:00Z')
        p.click('.babyTimer button')
        p.wait_for_selector('#babyBody article')
        assert '01:00:00' in p.inner_text('#babyBody')
        def tab(n):
            p.locator('#babyBody .tileGrid button').nth(n).click()
        def add(n):
            p.click('#babyPlus')
            p.locator('#babyTiles button').nth(n).click()
        def submit():
            p.click('#babyForm button')
            p.wait_for_selector('#babyEdit',state='hidden')
        for n in range(1,9):
            add(n)
            if n==2:
                p.locator('#babyForm input[type=number]').first.fill('6.8')
            elif n!=5:
                p.locator('#babyForm input[type=text]').first.fill('Test'+str(n))
            if n==4:
                p.locator('#babyForm input[type=text]').nth(1).fill('Test')
            if n in [6,7,8]:
                p.set_input_files('#babyForm input[type=file]','familio-180.png')
            submit()
        import base64
        portrait={'name':'portrait.png','mimeType':'image/png','buffer':base64.b64decode(p.evaluate('''() => {
            const c=document.createElement('canvas')
            c.width=600;c.height=1000
            c.getContext('2d').fillRect(0,0,600,1000)
            return c.toDataURL().split(',')[1]
        }'''))}
        def check_photo(selector):
            p.locator(selector).first.scroll_into_view_if_needed()
            img=p.locator(selector+' img').first
            img.scroll_into_view_if_needed()
            img.evaluate('e=>e.decode()')
            assert img.evaluate('''img=>{
                const card=img.closest('.monthMoment'), actions=card.nextElementSibling
                const photo=img.getBoundingClientRect(), box=card.getBoundingClientRect()
                return photo.height>100 && photo.bottom<=box.bottom &&
                    photo.top>=img.previousElementSibling.getBoundingClientRect().bottom &&
                    actions.getBoundingClientRect().top>=box.bottom &&
                    actions.nextElementSibling.getBoundingClientRect().top>=actions.getBoundingClientRect().bottom
            }''')
        for n in range(9):
            tab(n)
            assert p.locator('#babyDlg').evaluate('(d)=>d.scrollWidth<=d.clientWidth+1')
            assert p.evaluate('''() => {
              const title=babyTitle.getBoundingClientRect(),dlg=babyDlg.getBoundingClientRect()
              return Math.abs(title.x+title.width/2-dlg.x-dlg.width/2)<1 && babyBack.offsetWidth===44
            }''')
            if n in [7,8]:
                assert p.locator('#babyBody .monthMoment').count()==4
                assert 'Test7' in p.inner_text('#babyBody')
                assert ('4 Monate' if lang=='de-DE' else '4 місяці') in p.inner_text('#babyBody')
            if n==7:
                past='#babyBody > .monthMoment'
                upcoming='.futureMonths .monthMoment'
                p.click(past)
                p.locator('#babyForm input[type=text]').first.fill('Memory')
                p.set_input_files('#babyForm input[type=file]',portrait)
                submit()
                p.wait_for_selector(past+' img')
                p.click(past)
                p.locator('#babyForm input[type=text]').last.fill('Note')
                submit()
                p.wait_for_selector(past+' img')
                check_photo(past)
                p.locator(past).nth(1).click()
                p.set_input_files('#babyForm input[type=file]','familio-180.png')
                submit()
                p.set_input_files(past+' + .albumActions input',['familio-180.png','familio-192.png'])
                p.wait_for_selector(past+' + .albumActions button:has-text("3")')
                p.click(past+' + .albumActions button')
                p.click('.babyGallery .albumActions button:last-child')
                assert p.inner_text('.babyGallery span')=='2 / 3'
                p.click('.babyGallery section > button')
                p.wait_for_selector(past+' + .albumActions button:has-text("2")')
                p.click('.futureMonths summary')
                p.click(upcoming)
                p.locator('#babyForm input[type=text]').first.fill('Future')
                p.set_input_files('#babyForm input[type=file]','familio-180.png')
                submit()
                p.wait_for_selector(upcoming+' img')
                check_photo(upcoming)
                p.click('.futureMonths summary')
            if n==8:
                assert 'Memory' in p.inner_text('#babyBody') and 'Note' in p.inner_text('#babyBody')
                assert 'Future' not in p.inner_text('#babyBody')
                check_photo(past)
                p.click('.galleryOpen')
                assert p.inner_text('.babyGallery span')=='1 / 5'
                p.keyboard.press('ArrowRight')
                assert p.inner_text('.babyGallery span')=='2 / 5'
                p.click('.babyGallery .close')
                p.click('.compareOpen')
                p.wait_for_function("document.querySelectorAll('.photoPair img[src]').length===2")
                assert p.eval_on_selector('.babyGallery','d=>d.scrollWidth<=d.clientWidth')
                assert p.locator('.photoPair select').first.input_value()!=p.locator('.photoPair select').last.input_value()
                p.locator('.photoPair select').last.select_option(index=0)
                assert p.locator('.photoPair span').last.inner_text()=='1 / 4'
                p.locator('.photoPair section').last.locator('button').nth(1).click()
                assert p.locator('.photoPair span').last.inner_text()=='2 / 4'
                assert p.locator('.photoPair span').first.inner_text()=='1 / 4'
                p.click('.babyGallery .close')
            if n==2:
                assert p.locator('#babyBody canvas').count()==3
                p.locator('#babyBody canvas').first.click()
                assert '6,8' in p.inner_text('.growthValues')
            if n in [3,8]:
                p.locator('#babyBody button').filter(has_text='PDF').click()
                with p.expect_download() as downloaded:p.click('#babyBody a[download]')
                assert downloaded.value.path().read_bytes().startswith(b'%PDF')
                if n==8 and shutil.which('pdftotext'):
                    import subprocess
                    text=subprocess.check_output(['pdftotext',str(downloaded.value.path()),'-'],text=True)
                    assert 'Memory' in text and 'Note' in text and 'Future' not in text and 'Test6' not in text
            p.click('#babyBack')
        def section(name):
            p.click(f'[data-baby-view="{name}"]')
            assert p.eval_on_selector('#babyDlg','d=>d.scrollWidth<=d.clientWidth+1')
        section('ideas')
        assert p.locator('#babyBody .dayExtra').count()==2
        p.click('#babyBack')
        section('teeth')
        assert p.locator('[data-tooth]').count()==20
        for n in [51,61]:
            p.click(f'[data-tooth="{n}"]')
            p.fill('#babyForm input[type=text]','Zahn'+str(n))
            submit()
            p.click(f'[data-tooth="{n}"]')
            assert 'Zahn'+str(n) in p.inner_text('.toothDetail')
        assert '2 / 20' in p.inner_text('#babyBody')
        p.click('#babyBack')
        section('firsts')
        assert p.locator('#babyBody article').count()==1
        p.click('#babyBody .primary')
        p.locator('#babyForm input[type=text]').first.fill('Schwimmen')
        assert p.is_checked('#babyForm input[type=checkbox]')
        submit()
        assert 'Schwimmen' in p.inner_text('#babyBody') and 'Test7' not in p.inner_text('#babyBody')
        p.click('#babyBack')
        section('recap')
        p.select_option('.recapMonth','2026-04')
        p.select_option('.recapMonth','2026-05')
        p.click('.recapResult button')
        with p.expect_download() as downloaded:p.click('.recapResult a')
        assert downloaded.value.suggested_filename=='Familio-2026-05.pdf'
        if shutil.which('pdftotext'):
            text=subprocess.check_output(['pdftotext',str(downloaded.value.path()),'-'],text=True)
            assert all(x in text for x in ['Schwimmen','Memory','6,8','Zahn51'])
            assert all(x not in text for x in ['Test6','Test4','Future'])
        p.click('#babyBack')
        tab(8)
        p.click('.slideOpen')
        p.wait_for_function("document.querySelector('.babyGallery span').textContent==='2 / 3'",timeout=9000)
        p.click('.slideToggle')
        p.click('.babyGallery .close')
        p.clock.set_fixed_time('2027-05-10T10:00:00Z')
        p.click('#babyBack')
        p.click('.yearAgo')
        assert p.inner_text('.babyGallery span')=='1 / 2'
        p.click('.babyGallery .close')
        p.click('#babyDlg .close')
        p.clock.set_fixed_time('2026-06-01T10:00:00Z')
        p.click('#babyHome')
        tab(8)
        assert 'Future' in p.inner_text('#babyBody')
        p.wait_for_selector('#babyBody .monthMoment img')
        p.click('#babyBody .monthMoment')
        p.check('#babyForm input[type=checkbox]')
        submit()
        assert p.locator('#babyBody .monthMoment').first.locator('img').count()==0
        p.click('#babyDlg .close')
        p.click('#babyHome')
        assert not errors,errors
        print(lang,'Baby OK')
        p.close()
