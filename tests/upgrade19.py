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
    import fitz
    import tempfile
    from pathlib import Path
    with tempfile.TemporaryDirectory() as output:
        for lang,width,scheme in [('de-DE',390,'light'),('uk-UA',320,'dark')]:
            p=browser.new_page(locale=lang,viewport={'width':width,'height':844},color_scheme=scheme)
            p.route('https://**',lambda route:route.abort())
            p.set_default_timeout(9000)
            errors=[]
            p.on('pageerror',lambda error:errors.append(str(error)))
            p.on('console',lambda msg:print(msg.text[:240]) if msg.type=='error' else None)
            p.on('dialog',lambda dialog:(print(dialog.message),dialog.dismiss()))
            p.goto(url)
            p.click('#demo')
            p.click('#settings')
            p.click('#layoutSettings summary');p.click('[data-show=design]')
            p.click('#accents [data-tone=berry]')
            p.uncheck('#showGreeting')
            p.select_option('#homeSpace','wide')
            p.reload()
            p.click('#demo')
            p.wait_for_selector('html[data-tone=berry]')
            assert p.is_hidden('#greet')
            assert p.locator('#dashBlocks').get_attribute('data-space')=='wide'
            p.click('#goNew')
            assert p.evaluate('newMenu.scrollWidth<=newMenu.clientWidth+1')
            p.click('#newReceipt')
            p.wait_for_selector('#receiptDlg[open]')
            assert p.is_visible('#pickReceipt') and p.is_visible('#takeReceipt')
            p.click('#receiptDlg .close')
            p.click('#addMoney')
            p.fill('#moneyTitle','Київ · Öl & Brot')
            p.fill('#category','Їжа')
            p.fill('#amount','12,34')
            p.fill('#moneyDay','2026-03-15')
            p.click('#saveMoney')
            p.wait_for_selector('#moneyDlg',state='hidden')
            def export(button,filename,title):
                p.click(button)
                with p.expect_download() as download:
                    p.click('#pdfDownload')
                path=Path(output)/filename
                download.value.save_as(path)
                doc=fitz.open(path)
                text=' '.join(page.get_text() for page in doc)
                assert title in text and '12,34' in text,text
                for page in doc:
                    assert all(b[2]<590 and b[3]<837 for b in page.get_text('blocks'))
                if button=='#pdfMonth':
                    assert 'Київ' in text and 'Їжа' in text,text
                p.click('#pdfDialog .close')
            export('#pdfMonth','month.pdf','Monatsabrechnung' if width==390 else 'Місячний звіт')
            p.click('#report > summary')
            export('#pdfPeriod','year.pdf','Jahresübersicht' if width==390 else 'Річний огляд')
            p.select_option('#reportRange','3')
            export('#pdfPeriod','quarter.pdf','Finanzbericht' if width==390 else 'Фінансовий звіт')
            pages=p.evaluate("""async()=>{
              const {financePDF}=await import('./pdf/export.js?v=350')
              const sections=[{name:'Buchungen',labels:['Artikel','Betrag'],widths:[360,153],
                rows:Array.from({length:120},(_,i)=>['Київ '+i+' '+ 'Ö'.repeat(65),'12,34 €'])}]
              const blob=await financePDF({title:'Test',period:'2026',sections,stamp:'2026',
                totals:{income:1,expenses:2,saved:0,net:-1},tr:t=>t,euro:String})
              return Array.from(new Uint8Array(await blob.arrayBuffer()))
            }""")
            multi=fitz.open(stream=bytes(pages),filetype='pdf')
            assert len(multi)>3
            assert 'Київ 119' in multi[-1].get_text()
            assert all('Buchungen' in page.get_text() for page in multi)
            assert not errors,errors
            print(lang,'1.9 OK')
            p.close()
    browser.close()
server.shutdown()
