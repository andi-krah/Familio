import {trips} from './family39.js?v=390'
import {tr,locale,onLanguageChange} from './i18n.js?v=390'
const $=id=>document.getElementById(id)
function make(tag,text){
 const el=document.createElement(tag);el.textContent=text;return el
}
const stamp=d=>new Date(d+'T12:00Z').toLocaleDateString(locale,{timeZone:'Europe/Berlin',weekday:'short',day:'numeric',month:'short'})
export function breaks(days,budget,schoolOnly){
 const results=[]
 for(let i=0;i<days.length;i++){
  if(days[i].free&&days[i-1]?.free)continue
  let cost=0,school=0
  for(let j=i;j<days.length;j++){
   if(!days[j].free&&++cost>budget)break
   if(days[j].school)school++
   if(!cost||schoolOnly&&school!==j-i+1||days[j+1]?.free)continue
   if(j-i+1>cost+1)results.push({start:days[i].d,end:days[j].d,total:j-i+1,cost,school})
  }
 }
 const best=[]
 for(const r of results.sort((a,b)=>b.total-a.total||a.cost-b.cost||b.school-a.school)){
  if(!best.some(x=>x.end>=r.start&&x.start<=r.end))best.push(r)
  if(best.length===6)break
 }
 return best
}
export function plans({store39,navigate,uid,today,shift,region,entries,jump,writer}){
 const key='familio22:'+uid+':'
 const get=k=>localStorage.getItem(key+k)
 const set=(k,v)=>localStorage.setItem(key+k,v)
 const dlg=$('plan22'),body=$('planBody')
 const travel=$('trips39')
 dlg.addEventListener('pageleave',()=>travel.replaceChildren())
 let token=0
 function open(title){
  $('planTitle').textContent=tr(title);body.replaceChildren();navigate('plan22',title==='Wochenübersicht'?'goWeek':'goVacation');dlg.scrollTop=0
  return ++token
 }
 function prefs(){
  const tiles=[...document.querySelectorAll('#newMenu .tileGrid button')].filter(b=>!b.hidden)
  let saved=[]
  try{saved=JSON.parse(get('plusOrder'))}catch{}
  const order=[...new Set([...(Array.isArray(saved)?saved:[]),...tiles.map(b=>b.id)])]
  tiles.sort((a,b)=>order.indexOf(a.id)-order.indexOf(b.id))
  if(tiles.length)tiles[0].parentNode.append(...tiles)
  $('plusPrefs').replaceChildren()
  if(!writer)return
  for(const tile of tiles){
   const label=make('label',tile.textContent.trim()),box=document.createElement('input')
   box.type='checkbox';box.checked=get(tile.id)!=='off'
   tile.classList.toggle('omit22',!box.checked)
   box.onchange=()=>{
    if(!box.checked&&!tiles.some(x=>x!==tile&&!x.classList.contains('omit22'))){box.checked=true;return}
    set(tile.id,box.checked?'on':'off');tile.classList.toggle('omit22',!box.checked)
   }
   const row=make('div','')
   row.className='plusRow'
   label.prepend(box);row.append(label)
   const i=tiles.indexOf(tile)
   for(const step of [-1,1]){
    const b=make('button',step<0?'↑':'↓')
    b.setAttribute('aria-label',tile.textContent.trim()+tr(step<0?' nach oben':' nach unten'))
    b.disabled=!tiles[i+step]
    b.onclick=()=>{
     tiles.splice(i,1);tiles.splice(i+step,0,tile)
     set('plusOrder',JSON.stringify(tiles.map(x=>x.id)));prefs()
     $('plusPrefs').children[i+step].querySelector('input').focus()
    }
    row.append(b)
   }
   $('plusPrefs').append(row)
  }
  if(tiles.every(x=>x.classList.contains('omit22'))&&tiles.length){set(tiles[0].id,'on');prefs()}
 }
 $('smartPlus').checked=get('smartPlus')!=='off'
 $('smartPlus').onchange=()=>set('smartPlus',$('smartPlus').checked?'on':'off')
 prefs();onLanguageChange(prefs)
 $('sunday').checked=get('sun')==='1'
 $('sunday').onchange=()=>set('sun',Number($('sunday').checked))
 async function week(){
  const id=open('Wochenübersicht'),now=today()
  const first=shift(now,7-(new Date(now).getUTCDay()+6)%7)
  const days=Array.from({length:7},(_,i)=>shift(first,i))
  body.textContent=tr('Wird geladen …')
  const rows=await entries(days)
  if(id!==token||dlg.hidden)return
  body.replaceChildren()
  if(rows.partial)body.append(make('p',tr('Einige Bereiche sind nicht verfügbar.')))
  for(const d of days){
   const b=make('button',stamp(d))
   b.onclick=()=>{jump(d)}
   body.append(b,make('p',rows[d].join('\n')||'—'))
  }
 }
 function auto(){
  const d=today()
  if(!$('start').hidden&&!document.hidden&&$('sunday').checked&&new Date(d).getUTCDay()===0&&get('shown')!==d&&!document.querySelector('dialog[open]')){
   set('shown',d);week()
  }
 }
 document.addEventListener('visibilitychange',auto)
 function vacation(){
  const id=open('Urlaubsplaner')
  trips(travel,store39,writer,today)
  body.append(make('h3',tr('Brückentage')))
  if(!region.state()){
   const b=make('button',tr('Wetter & Ferien'))
   b.onclick=()=>{region.open()}
   body.append(make('p',tr('Bitte zuerst das Bundesland wählen.')),b);return
  }
  const now=today(),y=+now.slice(0,4)
  const year=make('select',''),budget=make('input',''),school=make('input',''),out=make('div','')
  for(const n of [y,y+1])year.add(new Option(n,n))
  budget.type='number';budget.min=1;budget.max=60;budget.value=get('days'+y)||5
  school.type='checkbox'
  for(const [text,input] of [['Jahr',year],['Verfügbare Urlaubstage',budget],['Nur in den Schulferien',school]]){
   const label=make('label',tr(text));label.append(input);body.append(label)
  }
  body.append(make('p',region.state()+' · '+tr('Alternativen für Montag bis Freitag. Kein automatischer Eintrag.')),out)
  let seq=0
  async function draw(){
   const n=+year.value,k=++seq,cost=+budget.value
   out.replaceChildren()
   if(!Number.isInteger(cost)||cost<1||cost>60)return
   set('days'+n,cost)
   out.textContent=tr('Wird geladen …')
   await region.ensure(n)
   if(id!==token||k!==seq)return
   if(!region.yearData(n)){out.textContent=tr('Daten nicht verfügbar. Bitte erneut versuchen.');return}
   const list=[]
   for(let d=n===y?now:n+'-01-01';+d.slice(0,4)===n;d=shift(d,1)){
    const dates=region.dates(d)
    list.push({d,free:[0,6].includes(new Date(d).getUTCDay())||dates.some(h=>h.icon==='📅'&&!h.from),school:dates.some(h=>h.icon==='🎒')})
   }
   out.replaceChildren()
   for(const r of breaks(list,cost,school.checked)){
    const b=make('button',stamp(r.start)+' – '+stamp(r.end))
    b.onclick=()=>{jump(r.start)}
    out.append(b,make('p',tr('Freie Tage')+' '+r.total+' · '+tr('Urlaubstage')+' '+r.cost+' · 🎒 '+r.school))
   }
   if(!out.children.length)out.textContent=tr('Keine passenden Einträge.')
  }
  year.onchange=()=>{budget.value=get('days'+year.value)||5;draw()}
  budget.oninput=school.onchange=draw;draw()
 }
 return {week,vacation,auto}
}
