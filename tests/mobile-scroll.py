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
    for width,height in [(320,700),(393,852),(844,390)]:
        page=browser.new_page(viewport={'width':width,'height':height},has_touch=True,is_mobile=True)
        page.route('https://**',lambda route:route.abort())
        page.goto(url)
        page.click('#demo')
        # Lange Beispielinhalte zum Prüfen der tatsächlichen Scrollflächen.
        result=page.evaluate("""()=>{
          const failures=[]
          function check(el){
            const r=el.getBoundingClientRect()
            if(Math.abs(r.right-innerWidth)>1 || el.scrollWidth>el.clientWidth+1 ||
               el.scrollHeight<=el.clientHeight || r.height<1) failures.push([el.id,r.right,r.height,el.scrollWidth-el.clientWidth])
          }
          for(const d of document.querySelectorAll('dialog')){
            if(d.id==="scanDlg")document.getElementById("goFood").click()
            if(d.open)d.close()
            d.style.animation='none'
            d.showModal()
            const list=d.querySelector('#babyBody,#moreGrid,#checks')
            const target=list && !(list.id==='checks'&&innerHeight<=520)?list:d
            const filler=document.createElement('div')
            filler.style.cssText='height:2000px;flex-shrink:0'
            target.append(filler)
            check(target)
            for(const inner of d.querySelectorAll("#receiptText,#wastePreview")){
              const wrapper=inner.parentElement
              wrapper.hidden=false;wrapper.open=true
              inner.textContent="Termin ".repeat(600)
              check(inner)
            }
            filler.remove()
            d.close()
          }
          return failures
        }""")
        assert not result,(width,result)
        print(width,'Dialoge OK')
        page.close()
    browser.close()
server.shutdown()
