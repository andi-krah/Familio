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
    from datetime import date,timedelta
    today=date(2027,1,1)
    tomorrow=today+timedelta(days=1)
    for lang in ['de-DE','uk-UA']:
        p=browser.new_page(locale=lang,viewport={'width':375,'height':820})
        p.set_default_timeout(6500)
        p.clock.set_fixed_time('2027-01-01T10:00:00Z')
        errors=[]
        p.on('pageerror',lambda e: errors.append(str(e)))
        p.route('https://**',lambda route:route.abort())
        p.route('https://geocoding-api.open-meteo.com/**',lambda r:r.fulfill(json={'results':[{'name':'Berlin','latitude':52,'longitude':13}]}))
        p.route('https://api.open-meteo.com/**',lambda r:r.fulfill(json={'current':{'temperature_2m':12,'weather_code':0},'daily':{'time':[str(today)],'weather_code':[0],'temperature_2m_min':[3],'temperature_2m_max':[11],'precipitation_probability_max':[42]}}))
        p.route('https://openholidaysapi.org/**',lambda r:r.fulfill(json=[{'name':[{'text':'Neujahr'}],'startDate':str(today),'endDate':str(today)}] if 'PublicHolidays' in r.request.url else []))
        p.goto(url)
        p.click('#demo')
        def more(title):
            p.click('#goMore')
            p.locator('#moreGrid button').filter(has_text=title).click()
        uk=lang=='uk-UA'
        more('Погода' if uk else 'Wetter')
        p.fill('#placeName','Berlin')
        p.click('#findPlace button')
        p.click('#places button')
        p.wait_for_selector('#weatherWeek button')
        p.select_option('#region20','NI')
        p.wait_for_selector('#regionDates button')
        p.click('#regionDlg .back38')
        assert 'Berlin' in p.inner_text('#weatherHome')
        assert ('Новий рік' if uk else 'Neujahr') in p.inner_text('#daysHome')
        more('бажань' if uk else 'Wunschlisten')
        p.click('#houseAdd')
        assert p.input_value('#houseScope')=='private'
        p.fill('#houseName','Zitronenpresse')
        p.click('#houseForm .primary')
        p.click('#houseRows article button:first-of-type')
        assert '✓' in p.inner_text('#houseRows')
        p.click('#houseDlg .back38')
        p.click('#globalSearch')
        p.fill('#lookupQ','Zitronenprese')
        p.click('#lookupResults button')
        p.click('#houseDlg .back38')
        more('Енергія' if uk else 'Energie')
        for n in range(2):
            p.click('#houseAdd')
            p.fill('#houseName','Haus')
            p.fill('#houseDay',f'2026-01-0{n+1}')
            p.fill('#houseReading',str(300+n*10))
            p.fill('#housePrice','0,30')
            p.click('#houseForm .primary')
        assert '10 kWh' in p.inner_text('#houseRows') and '3,00' in p.inner_text('#houseRows')
        p.click('#houseDlg .back38')
        more('сміття' if uk else 'Müllabfuhr')
        content=f'BEGIN:VCALENDAR\nVERSION:2.0\nBEGIN:VEVENT\nUID:bin\nDTSTART;VALUE=DATE:{tomorrow:%Y%m%d}\nSUMMARY:Altpapier\nRRULE:FREQ=WEEKLY;COUNT=3\nEND:VEVENT\nEND:VCALENDAR'
        p.set_input_files('#wasteFile',{'name':'test.ics','mimeType':'text/calendar','buffer':content.encode()})
        p.click('#wasteSave')
        assert p.locator('#houseRows article').count()==3
        p.locator('#houseRows article button').first.click()
        assert p.input_value('#taskDate')==str(today)
        p.click('#taskDialog .close')
        p.click('#houseDlg .back38')
        assert 'Altpapier' in p.inner_text('#wasteHome')
        assert 'Altpapier' in p.text_content('#alertList')
        assert not errors,errors
        print(lang,'2.0 OK')
        p.close()
    browser.close()
server.shutdown()
