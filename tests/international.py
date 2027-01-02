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
    for lang,width in [('de-DE',320),('uk-UA',375),('fr-FR',390),('uk-UA',430)]:
        page = browser.new_page(locale=lang, viewport={'width': width, 'height': 844})
        page.route('https://**', lambda route: route.abort())
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.set_default_timeout(3000)
        page.emulate_media(color_scheme='dark' if width in (320,375) else 'light')
        page.goto(url)
        assert page.locator('html').get_attribute('lang') == ('uk' if lang == 'uk-UA' else 'de'), errors
        page.click('#demo')
        page.wait_for_timeout(200)
        assert not errors, errors
        if width==375:
            assert page.evaluate("dashBlocks.querySelector('[id^=dash-]:is(#dash-calendar,#dash-meals,#dash-shopping,#dash-finance,#dash-tasks)').id==='dash-calendar'")
            page.click('#boardShortcut')
            page.click('#addPost')
            page.fill('#postBody','Schule <b>Familie</b>')
            page.check('#postPinned')
            page.click('#familySave')
            assert 'Schule <b>Familie</b>' in page.inner_text('#boardPosts')
            page.click('#familyHub .back38')
            assert page.is_visible('#familyToday .board')
            page.click('#birthdayShortcut')
            page.click('#addBirthday')
            page.fill('#birthName','Anna')
            day=page.evaluate('birthDate.max')
            page.fill('#birthDate','2000'+day[4:])
            page.click('#familySave')
            assert str(int(day[:4])-2000) in page.inner_text('#birthdays')
            assert 'Anna' in page.text_content('#list')
            assert 'Anna' in page.text_content('#alertList')
            page.click('#familyHub .back38')
            assert 'Anna' in page.inner_text('#familyToday')
            page.click('#alertShortcut')
            page.click('#alertOptions')
            page.select_option('#birthdayLead','-1')
            page.click('#profile .close')
            assert 'Anna' not in page.text_content('#alertList')
            assert page.evaluate("""async()=>{
              const f=await import('./family.js?v=390')
              return f.nextBirthday('2000-02-29','2027-01-01')==='2027-02-28'&&f.nextBirthday('2000-02-29','2027-03-01')==='2028-02-29'
            }""")
            assert 'Anna' not in page.inner_text('#familyToday')
            page.click('#familyToday .board')
            page.click('#markBoard')
            assert not page.is_visible('#familyToday .board')
            page.click('#boardPosts button')
            page.fill('#postBody','Änderung')
            page.click('#familySave')
            assert 'Änderung' in page.inner_text('#boardPosts')
            page.click('#boardPosts button')
            page.once('dialog',lambda dialog:dialog.accept())
            page.click('#familyDelete')
            assert 'Änderung' not in page.inner_text('#boardPosts')
            page.click('#familyHub .back38')
        page.evaluate("goShop.click();quickName.value='Schule';quick.requestSubmit()")
        for code in ['uk','de','uk']:
            page.click('#settings')
            page.evaluate("languageSettings.open=true")
            page.select_option('#language', code)
            assert not errors, errors
            assert page.evaluate('profile.scrollWidth<=profile.clientWidth+1'), (width,code)
            assert page.locator('#kind option').first.get_attribute('value') == 'Ausgabe'
            assert page.locator('#kind option').first.text_content() == ('Витрата' if code=='uk' else 'Ausgabe')
            assert page.locator('#mSlot option').first.get_attribute('value') == 'Frühstück'
            page.click('#profile .close')
            for button in ['goCal','goTasks','goShop','goFood','goRecipes','goMoney','goStart']:
                page.evaluate("id=>document.getElementById(id).click()",button)
                page.wait_for_timeout(30)
                assert not errors, errors
                assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'), (width,button,code)
            assert 'Schule' in page.locator('#groups').text_content()
            assert ('Спагеті' in page.locator('#samples').text_content()) == (code=='uk')
            assert ('Здати склотару' in page.locator('#taskList').text_content()) == (code=='uk')
        page.click('#goTasks')
        page.click('#taskAdd')
        page.fill('#taskTitle','Test 123')
        page.select_option('#taskPriority','Hoch')
        page.click('#taskForm .primary')
        assert 'Test 123' in page.inner_text('#taskList')
        page.click('#goCal')
        page.click('#add')
        page.fill('#title','Schule')
        page.check('#allDay')
        page.select_option('#eventKind','Schule')
        page.click('#event .primary')
        assert 'Школа' in page.inner_text('#list') and 'Schule' in page.inner_text('#list')
        page.evaluate("location.hash='kasse=35+Euro+bei+Lidl'")
        page.wait_for_selector('#moneyDlg[open]')
        assert page.input_value('#category')=='Продукти'
        assert page.input_value('#kind')=='Ausgabe'
        page.click('#saveMoney')
        page.wait_for_selector('#moneyDlg',state='hidden')
        assert '35,00' in page.inner_text('#balance')
        page.click('#report summary')
        page.wait_for_selector('.periodRow')
        assert page.locator('.periodRow').count()==12
        assert '35,00' in page.inner_text('#reportTotals')
        for length in (3,6,12):
            page.select_option('#reportRange',str(length))
            assert page.locator('.periodRow').count()==length
        page.click('#reportPrev')
        page.click('#reportNext')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        page.locator('.periodRow').last.click()
        if width==375:
            page.click('#goals summary')
            page.click('#newGoal')
            page.fill('#moneyTitle','Urlaub')
            page.fill('#category','Reise')
            page.fill('#amount','500')
            page.click('#saveMoney')
            page.click('.goalDeposit')
            assert page.input_value('#category')=='Reise'
            page.fill('#amount','125')
            page.click('#saveMoney')
            page.wait_for_function("document.querySelector('.goalCard progress')?.value===12500")
            assert '25' in page.inner_text('.goalCard strong')
            page.click('#contracts > summary')
            page.click('#newContract')
            page.fill('#moneyTitle','Testvertrag')
            page.fill('#provider','Anbieter')
            page.fill('#amount','50')
            page.fill('#category','Verträge')
            from datetime import date,timedelta
            start=date.fromisoformat(page.input_value('#moneyDay'))
            page.fill('#deadline',str(start+timedelta(days=14)))
            page.click('#saveMoney')
            page.click('.deadlineButton')
            assert page.input_value('#taskDate')==str(start+timedelta(days=7))
            assert page.input_value('#taskLead')=='0'
            assert 'Anbieter' not in page.input_value('#taskTitle')
            page.click('#taskDialog .close')
            assert '30' in page.text_content('#alertList')
            page.click('#goStart')
            page.click('#alertShortcut')
            page.click('#alertList button')
            page.wait_for_selector('#contractList')
            # Seit 3.8 öffnet der Hinweis die separate Vertragsansicht.
            assert page.is_hidden('#report')
            page.click('#goMore')
            page.locator('#moreGrid button').filter(has_text='Фінанси').click()
            page.click('#report > summary')
            page.wait_for_function("document.querySelector('#reportTotals').innerText.includes('210,00')")
        assert not errors, errors
        print(lang, 'OK')
        page.close()
    page = browser.new_page(locale='de-DE')
    page.route('https://**', lambda route: route.abort())
    page.goto(url)
    assert page.evaluate("""async()=>{
      const {setupLanguage,tr,countLabel}=await import('./i18n.js?v=390')
      const data={a:'uk'}
      const db={from:()=>({
        select:()=>({eq:(_,id)=>({maybeSingle:async()=>({data:data[id]?{language:data[id]}:null})})}),
        upsert:async row=>{data[row.user_id]=row.language;return {}}
      })}
      await setupLanguage(db,'a')
      if(language.value!=='uk')return false
      await setupLanguage(db,'b')
      if(language.value!=='de'||data.b!=='de')return false
      language.value='uk'
      await language.onchange()
      const labels=[1,2,5,11,21].map(n=>countLabel(n,'Tag'))
      if(labels.join('/')!=='1 день/2 дні/5 днів/11 днів/21 день')return false
      delete familio_uk.Ausgabe
      return data.b==='uk'&&data.a==='uk'&&tr('Ausgabe')==='Ausgabe'
    }""")
    page.evaluate("""async()=>{
      const store=await import('./offline-store.js?v=390')
      const a=store.activate('a',true)
      await store.sync(a,[{id:'1',produkt:'Schule'}])
      const b=store.activate('b',false)
      if(store.snapshot(a).items.length||store.snapshot(b).items.length||store.toggle(b,'1',true))throw Error('Kontentrennung')
      store.activate('a',true)
      await caches.open('familio-offline-v150')
      await navigator.serviceWorker.register('./familio-sw.js')
      await navigator.serviceWorker.ready
    }""")
    page.wait_for_function('!!navigator.serviceWorker.controller')
    assert not page.evaluate("caches.has('familio-offline-v150')")
    page.context.set_offline(True)
    page.reload()
    assert page.locator('h1').inner_text() == 'Покупки (без мережі)'
    assert page.locator('#list').inner_text() == 'Schule'
    page.check('#list input')
    assert page.evaluate("""async()=>{const s=await import('./offline-store.js?v=390');return s.snapshot(s.current()).ticks}""") == ['1']
    assert page.evaluate("""async()=>{
      const s=await import('./offline-store.js?v=390')
      const owner=s.current(), list=[{id:'1',produkt:'Schule'}]
      try{await s.sync(owner,list,async()=>{throw Error('offline')})}catch{}
      if(!s.snapshot(owner).ticks.includes('1'))return false
      let sent=[]
      await s.sync(owner,list,async ids=>sent.push(...ids))
      if(sent.join()!=='1'||s.snapshot(owner).ticks.length||s.snapshot(owner).items.length)return false
      s.disconnect(owner)
      return !s.current()
    }""")
    print('Konten, Fallback und Offline-Liste OK')
    browser.close()
server.shutdown()
