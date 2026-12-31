import {tr} from './i18n.js?v=300'
const $=id=>document.getElementById(id)
export function setupWidgets({writer,layout,commit}){
 const names={weatherHome:'Wetter',daysHome:'Feiertage & Schulferien',wasteHome:'Müllabfuhr',bridgeHome:'Nächster Brückentag',meterHome:'Letzte Ablesung',docsHome:'Dokumente',babyHome:'Babyplaner'}
 if(writer)names.reviewHome='Monatsrückblick'
 const ids=Object.keys(names)
 const defaults=[...ids.slice(0,4),'babyHome']
 const wrappers=new Map()
 for(const id of ids){
  const wrapper=document.createElement('div')
  wrappers.set(id,wrapper)
  wrapper.append($(id))
  if(id==='babyHome'){
   const quick=document.createElement('div')
   quick.id='babyQuick'
   wrapper.append(quick)
  }
 }
 function draw(){
  const prefs=layout()
  const valid=arr=>Array.isArray(arr)?arr.filter(id=>ids.includes(id)):[]
  const order=[...new Set([...valid(prefs.cards),...ids])]
  const active=new Set(Array.isArray(prefs.enabled)?valid(prefs.enabled):defaults)
  const controls=$('widgetPrefs')
  controls.replaceChildren()
  function save(){
   prefs.cards=order
   prefs.enabled=[...active]
   commit()
  }
  order.forEach((id,index)=>{
   const wrap=wrappers.get(id)
   wrap.hidden=!active.has(id)
   $('homeExtras').append(wrap)
   const row=document.createElement('div')
   row.className='layoutRow'
   const name=tr(names[id])
   const toggle=document.createElement('button')
   toggle.textContent=name;toggle.className='showBlock'
   toggle.setAttribute('aria-pressed',String(active.has(id)))
   toggle.onclick=()=>{if(active.has(id))active.delete(id);else active.add(id);save();$(id+'Switch').focus({preventScroll:true})}
   toggle.id=id+'Switch'
   row.append(toggle)
   for(const step of [-1,1]){
    const b=document.createElement('button')
    b.textContent=step<0?'↑':'↓'
    b.setAttribute('aria-label',name+tr(step<0?' nach oben':' nach unten'))
    b.disabled=!order[index+step]
    b.onclick=()=>{
     order.splice(index,1)
     order.splice(index+step,0,id)
     save()
     $(id+'Switch').focus({preventScroll:true})
    }
    row.append(b)
   }
   controls.append(row)
  })
 }
 return draw
}
