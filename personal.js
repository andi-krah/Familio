import {tr,onLanguageChange} from './i18n.js?v=390'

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
export function babyOrder(uid,menu,apply,dashboard=false){
 const list=document.getElementById(dashboard?'dashBabyOrder':'babyOrder38')
 const defaults=Object.keys(menu)
 const pref=preference(uid,dashboard?'babyDashOrder':'babyOrder',defaults)
 const hidden=preference(uid,dashboard?'babyDashHidden':'babyHidden',[])
 const order=pref.value
 order.splice(0,order.length,...new Set([...order.filter(k=>defaults.includes(k)),...defaults]))
 function visible(){return order.filter(k=>!hidden.value.includes(k))}
 function move(from,to,grid=false){
  const keys=grid?visible():order
  const a=keys.indexOf(from),b=keys.indexOf(to)
  if(a<0||b<0||a===b)return
  keys.splice(a,1);keys.splice(b,0,from)
  if(grid){
   let i=0
   for(const [index,key] of order.entries())if(!hidden.value.includes(key))order[index]=keys[i++]
  }
  pref.save();draw()
 }
 function draw(){
  list.replaceChildren()
  order.forEach((key,i)=>{
   const row=document.createElement('div')
   row.className='plusRow'
   const title=tr(menu[key])
   if(dashboard)row.dataset.dashKey=key
   else row.dataset.babyKey=key
   const grip=document.createElement('span')
   grip.className='babyGrip'
   grip.setAttribute('aria-hidden','true')
   grip.textContent='⠿'
   const label=document.createElement('label')
   const box=document.createElement('input')
   box.type='checkbox'
   box.checked=!hidden.value.includes(key)
   box.onchange=()=>{
    if(box.checked)hidden.value.splice(hidden.value.indexOf(key),1)
    else hidden.value.push(key)
    hidden.save();apply(visible())
   }
   label.append(box,title)
   if(!dashboard)row.append(grip)
   row.append(label)
   for(const step of [-1,1]){
    const b=document.createElement('button')
    b.textContent=step<0?'↑':'↓'
    b.setAttribute('aria-label',title+tr(step<0?' nach oben':' nach unten'))
    b.disabled=!order[i+step]
    b.onclick=()=>{
     move(key,order[i+step])
     const dest=list.children[i+step]
     const next=dest.querySelectorAll('button')[step<0?0:1]
     const focus=next.disabled?dest.querySelector('button:enabled'):next
     focus.focus()
    }
    row.append(b)
   }
   list.append(row)
  })
  apply(visible())
 }
 document.getElementById(dashboard?'dashBabyShow':'babyShowAll').onclick=()=>{
  hidden.value.length=0;hidden.save();draw()
 }
 document.getElementById(dashboard?'dashBabyReset':'babyReset38').onclick=()=>{
  order.splice(0,order.length,...defaults);pref.save();draw()
 }
 draw()
 onLanguageChange(draw)
 return move
}
