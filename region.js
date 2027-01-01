import {bridges} from './review.js?v=360'
import {tr,locale,onLanguageChange} from './i18n.js?v=360'
const $=id=>document.getElementById(id)
const states={BW:'Baden-Württemberg',BY:'Bayern',BE:'Berlin',BB:'Brandenburg',HB:'Bremen',HH:'Hamburg',HE:'Hessen',MV:'Mecklenburg-Vorpommern',NI:'Niedersachsen',NW:'Nordrhein-Westfalen',RP:'Rheinland-Pfalz',SL:'Saarland',SN:'Sachsen',ST:'Sachsen-Anhalt',SH:'Schleswig-Holstein',TH:'Thüringen'}
const condition=n=>n===0?'☀️ '+tr('Klar'):n<=2?'🌤️ '+tr('Leicht bewölkt'):n===3?'☁️ '+tr('Bewölkt'):n<=48?'🌫️ '+tr('Nebel'):n>=95?'⛈️ '+tr('Gewitter'):n>=71&&n<=77||n>=85?'❄️ '+tr('Schnee'):'🌧️ '+tr('Regen')
async function api(url,params){
 const response=await fetch(url+'?'+new URLSearchParams(params),{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)})
 if(!response.ok)throw Error()
 return response.json()
}
export function setupRegion({uid,today,jump,render,selected,node,button,date}){
 const key='familio-region-'+uid
 let place=null,forecast=null,state='',weatherTicket=0,regionTicket=0,loadedAt=0
 const holidays=new Map(),pending=new Map()
 try{
  const prefs=JSON.parse(localStorage.getItem(key))
  if(prefs?.place)place=prefs.place
  if(Object.hasOwn(states,prefs?.state))state=prefs.state
 }catch{}
 function persist(){
  try{localStorage.setItem(key,JSON.stringify({place,state}))}catch{alert(tr('Nur für diese Sitzung übernommen.'))}
 }
 const days=()=>forecast?.daily.time||[]
 function weather(day){
  const i=days().indexOf(day)
  if(i<0)return ''
  const d=forecast.daily
  const temp=n=>n==null?'–':Math.round(n)+'°'
  const rain=d.precipitation_probability_max[i]
  return condition(d.weather_code[i])+' · '+temp(d.temperature_2m_min[i])+' / '+temp(d.temperature_2m_max[i])+(rain==null?'':' · 💧 '+rain+' %')
 }
 function drawWeather(){
  const home=$('weatherHome')
  home.hidden=!place||!forecast
  $('removePlace').hidden=!place
  $('weatherWeek').replaceChildren()
  if(!place||!forecast)return
  const now=forecast.current
  home.replaceChildren(node('strong',place.name+' · '+Math.round(now.temperature_2m)+' °C'),node('small',weather(today())||condition(now.weather_code)))
  $('weatherWeek').append(node('h3',place.name))
  for(const d of days())$('weatherWeek').append(button(date(d)+' · '+weather(d),()=>{$('regionDlg').close();jump(d)}))
 }
 async function refreshWeather(){
  const ticket=++weatherTicket
  if(!place)return
  try{
   $('placeStatus').textContent=tr('Wird geladen …')
   const data=await api('https://api.open-meteo.com/v1/forecast',{latitude:place.latitude,longitude:place.longitude,current:'temperature_2m,weather_code',daily:'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',timezone:'Europe/Berlin',forecast_days:7})
   if(ticket!==weatherTicket)return
   if(!data.daily?.time||!data.current)throw Error()
   forecast=data
   loadedAt=Date.now()
   $('placeStatus').textContent=''
   drawWeather()
   render()
  }catch{if(ticket===weatherTicket){
   forecast=null
   $('placeStatus').textContent=tr('Wetter nicht verfügbar. Bitte erneut versuchen.')
   drawWeather()
   render()
  }}
 }
 $('findPlace').onsubmit=async e=>{
  e.preventDefault()
  const box=$('places')
  box.replaceChildren()
  $('placeStatus').textContent=tr('Wird geladen …')
  try{
   const data=await api('https://geocoding-api.open-meteo.com/v1/search',{name:$('placeName').value.trim(),count:5,language:locale.slice(0,2)})
   $('placeStatus').textContent=data.results?.length?'':tr('Kein Treffer.')
   for(const {name,latitude,longitude,admin1,country} of data.results||[]){
    box.append(button([name,admin1,country].filter(Boolean).join(' · '),()=>{
     place={name,latitude,longitude};forecast=null;box.replaceChildren();persist();drawWeather();refreshWeather()
    }))
   }
  }catch{$('placeStatus').textContent=tr('Wetter nicht verfügbar. Bitte erneut versuchen.')}
 }
 $('removePlace').onclick=()=>{
  weatherTicket++;place=forecast=null;persist();drawWeather();render()
  $('placeStatus').textContent=$('placeName').value=''
  $('places').replaceChildren()
 }
 const year=()=>Number($('regionYear').value)
 const list=y=>holidays.get(Number(y))||[]
 function drawDates(){
  const bridgeBox=$('bridgeList')
  bridgeBox.replaceChildren()
  const suggestions=list(year()).filter(h=>h.from)
  if(suggestions.length){
   bridgeBox.append(node('h3',tr('Brückentage')),node('p',tr('Vorschläge für eine Arbeitswoche von Montag bis Freitag. Kein gesetzlicher Feiertag.')))
   for(const h of suggestions)bridgeBox.append(button('🌉 '+date(h.start)+' · '+tr('Urlaubstag')+' · '+tr('Frei von')+' '+date(h.from)+' – '+date(h.to),()=>{
    $('regionDlg').close();jump(h.start)
   }))
  }
  const box=$('regionDates')
  box.replaceChildren()
  if(!state)return
  for(const h of list(year()).filter(h=>!h.from))box.append(button(h.icon+' '+tr(h.title)+' · '+date(h.start)+(h.start===h.end?'':' – '+date(h.end)),()=>{
   $('regionDlg').close();jump(h.start)
  }))
 }
 function ensure(y){
  y=Number(y)
  if(pending.has(y))return pending.get(y)
  if(!state||y<2000||y>2100||holidays.has(y))return
  const job=loadDates(y)
  pending.set(y,job)
  return job
 }
 async function loadDates(y){
  const token=regionTicket
  if(year()===y)$('regionStatus').textContent=tr('Wird geladen …')
  try{
   const sets=await Promise.all(['PublicHolidays','SchoolHolidays'].map(type=>api('https://openholidaysapi.org/'+type,{
    countryIsoCode:'DE',subdivisionCode:'DE-'+state,languageIsoCode:'DE',validFrom:type==='PublicHolidays'?(y-1)+'-12-24':y+'-01-01',validTo:type==='PublicHolidays'?(y+1)+'-01-08':y+'-12-31'
   })))
   if(token!==regionTicket)return
   const data=sets.flatMap((entries,i)=>entries.map(h=>({start:h.startDate,end:h.endDate,icon:i?'🎒':'📅',title:h.name[0].text}))).sort((a,b)=>a.start.localeCompare(b.start))
   const included=data.filter(h=>h.end>=y+'-01-01'&&h.start<=y+'-12-31')
   holidays.set(y,[...included,...bridges(sets[0],y)])
   if(year()===y){
    $('regionStatus').textContent=data.length?'':tr('Keine passenden Einträge.')
    drawDates()
   }
   render()
  }catch{
   if(token===regionTicket){
    holidays.set(y,null)
    if(year()===y)$('regionStatus').textContent=tr('Ferien und Feiertage konnten nicht geladen werden.')
   }
  }finally{if(token===regionTicket)pending.delete(y)}
 }
 let requestedYear
 function reload(event){
  if(!$('regionYear').reportValidity()||!year())return
  // Ein später Fokusverlust darf das gerade angetippte Ziel nicht ersetzen.
  if(event.type==='change'&&requestedYear===year()&&state===$('region20').value)return
  requestedYear=year()
  regionTicket++;pending.clear();holidays.clear()
  state=$('region20').value;persist()
  $('regionStatus').textContent='';drawDates();render()
  ensure(year());ensure(today().slice(0,4))
 }
 for(const [code,name] of Object.entries(states))$('region20').add(new Option(name,code))
 $('region20').value=state
 $('regionYear').value=today().slice(0,4)
 $('region20').onchange=$('regionYear').onchange=$('reloadRegion').onclick=reload
 function open(){
  $('regionDlg').showModal()
  $('regionDlg').scrollTop=0
  ensure(year())
  if(Date.now()-loadedAt>1800000)refreshWeather()
 }
 $('weatherHome').onclick=open
 onLanguageChange(()=>{drawDates();drawWeather()})
 document.addEventListener('visibilitychange',()=>{
  if(!document.hidden&&Date.now()-loadedAt>1800000)refreshWeather()
 })
 drawWeather()
 refreshWeather()
 ensure(year())
 return {open,ensure,yearData:y=>holidays.get(y),state:()=>state,weather,nextBridge:()=>{
  const now=today(),y=Number(now.slice(0,4))
  const next=list(y).find(h=>h.from&&h.start>=now)
  if(next)return next
  if(state&&holidays.has(y))ensure(y+1)
  return list(y+1).find(h=>h.from)
 },dates:day=>list(day.slice(0,4)).filter(h=>h.start<=day&&h.end>=day)}
}
