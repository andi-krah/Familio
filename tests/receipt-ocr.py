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
    page = browser.new_page(locale='de-DE')
    page.route('https://**', lambda route: route.abort())
    page.goto(url)
    result = page.evaluate("""async()=>{
      const {recognizePage,receiptLines}=await import('./scan.js?v=172')
      const {parseReceipt,enhanceReceipt}=await import('./receipt.js?v=172')
      const paper=document.createElement('canvas')
      paper.width=800
      paper.height=650
      const ctx=paper.getContext('2d')
      ctx.fillStyle='white'
      ctx.fillRect(0,0,800,650)
      ctx.fillStyle='#999'
      ctx.font='bold 44px monospace'
      const rows=['REWE','Datum 14.06.2026','Milch       2,50','Brot        3,00','SUMME       5,50']
      rows.forEach((text,i)=>ctx.fillText(text,100,100+i*100))
      const items=await recognizePage(enhanceReceipt(paper),new AbortController().signal,()=>{})
      return parseReceipt(receiptLines(items))
    }""")
    print(result)
    assert result['amount']=='5,50' and result['date']=='2026-06-14'
    browser.close()
server.shutdown()
