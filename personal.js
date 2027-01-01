import {tr,onLanguageChange} from './i18n.js?v=380'

function preference(uid,key,defaults){
 const name='familio38:'+uid+':'+key
 let value
 try{value=JSON.parse(localStorage.getItem(name))}catch{}
 if(!Array.isArray(value))value=[...defaults]
 return {value,save(){
  try{localStorage.setItem(name,JSON.stringify(value))}
  catch{alert(tr('Nur für diese Sitzung übernommen.'))}
 }}
}

// Drei optionale Plätze. Beim Auswählen eines belegten Ziels werden die Plätze getauscht.
export function shortcuts(uid,container,labels,defaults,apply){
 const pref=preference(uid,container.id,defaults)
 const slots=pref.value
 slots.length=3
 const keys=Object.keys(labels())
 for(let i=0;i<3;i++)if(!keys.includes(slots[i])||slots.indexOf(slots[i])!==i)slots[i]=''
 function draw(){
  container.replaceChildren()
  slots.forEach((value,i)=>{
   const label=document.createElement('label')
   label.textContent=tr('Platz')+' '+(i+1)
   const select=document.createElement('select')
   select.add(new Option(tr('Aus'),''))
   for(const [key,name] of Object.entries(labels()))select.add(new Option(name,key))
   select.value=value
   select.onchange=()=>{
    const other=slots.indexOf(select.value)
    if(select.value&&other>=0)slots[other]=value
    slots[i]=select.value
    pref.save();draw();container.querySelectorAll('select')[i].focus()
   }
   label.append(select);container.append(label)
  })
  apply(slots.filter(Boolean))
 }
 draw()
 onLanguageChange(draw)
}
export function babyOrder(uid,menu,apply){
 const list=document.getElementById('babyOrder38')
 const defaults=Object.keys(menu)
 const pref=preference(uid,'babyOrder',defaults)
 const order=pref.value
 order.splice(0,order.length,...new Set([...order.filter(k=>defaults.includes(k)),...defaults]))
 function draw(){
  list.replaceChildren()
  order.forEach((key,i)=>{
   const row=document.createElement('div')
   row.className='plusRow'
   const title=tr(menu[key])
   const label=document.createElement('span')
   label.textContent=title
   row.append(label)
   for(const step of [-1,1]){
    const b=document.createElement('button')
    b.textContent=step<0?'↑':'↓'
    b.setAttribute('aria-label',title+tr(step<0?' nach oben':' nach unten'))
    b.disabled=!order[i+step]
    b.onclick=()=>{
     order.splice(i,1)
     order.splice(i+step,0,key)
     pref.save();draw()
     const dest=list.children[i+step]
     const next=dest.children[step<0?1:2]
     ;(next.disabled?dest.querySelector('button:enabled'):next).focus()
    }
    row.append(b)
   }
   list.append(row)
  })
  apply(order)
 }
 document.getElementById('babyReset38').onclick=()=>{
  order.splice(0,order.length,...defaults);pref.save();draw()
 }
 draw()
 onLanguageChange(draw)
}
