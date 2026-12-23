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
    for lang in ['de-DE', 'uk-UA', 'fr-FR']:
        page = browser.new_page(locale=lang, viewport={'width': 390, 'height': 844})
        page.route('https://**', lambda route: route.abort())
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.set_default_timeout(3000)
        page.goto(url)
        assert page.locator('html').get_attribute('lang') == ('uk' if lang == 'uk-UA' else 'de'), errors
        page.click('#demo')
        page.wait_for_timeout(200)
        assert not errors, errors
        page.evaluate("goShop.click();quickName.value='Schule';quick.requestSubmit()")
        for code in ['uk','de','uk']:
            page.click('#settings')
            page.evaluate("languageSettings.open=true")
            page.select_option('#language', code)
            assert not errors, errors
            assert page.locator('#kind option').first.get_attribute('value') == 'Ausgabe'
            assert page.locator('#kind option').first.text_content() == ('Витрата' if code=='uk' else 'Ausgabe')
            assert page.locator('#mSlot option').first.get_attribute('value') == 'Frühstück'
            page.click('#profile .close')
            for button in ['goCal','goTasks','goShop','goFood','goRecipes','goMoney','goStart']:
                page.evaluate("id=>document.getElementById(id).click()",button)
                page.wait_for_timeout(30)
                assert not errors, errors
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
        assert not errors, errors
        print(lang, 'OK')
        page.close()
    page = browser.new_page(locale='de-DE')
    page.route('https://**', lambda route: route.abort())
    page.goto(url)
    assert page.evaluate("""async()=>{
      const {setupLanguage,tr}=await import('./i18n.js?v=150')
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
      delete familio_uk.Ausgabe
      return data.b==='uk'&&data.a==='uk'&&tr('Ausgabe')==='Ausgabe'
    }""")
    page.evaluate("""async()=>{
      localStorage.setItem('familio-offline-list',JSON.stringify([{id:'1',produkt:'Schule'}]))
      await navigator.serviceWorker.register('./familio-sw.js')
      await navigator.serviceWorker.ready
    }""")
    page.wait_for_function('!!navigator.serviceWorker.controller')
    page.context.set_offline(True)
    page.reload()
    assert page.locator('h1').inner_text() == 'Покупки (без мережі)'
    assert page.locator('#list').inner_text() == 'Schule'
    page.check('#list input')
    assert page.evaluate("localStorage.getItem('familio-offline-ticks')") == '["1"]'
    print('Konten, Fallback und Offline-Liste OK')
    browser.close()
server.shutdown()
