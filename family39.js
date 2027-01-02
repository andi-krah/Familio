import {tr,locale} from './i18n.js?v=390'
const node=(tag,text='',cls='')=>{
 const n=document.createElement(tag);n.textContent=text;n.className=cls;return n
}
const btn=(text,action)=>{
 const b=node('button',tr(text));b.type='button';b.onclick=action;return b
}
const date=d=>new Date(d+'T12:00Z').toLocaleDateString(locale,{timeZone:'Europe/Berlin'})
const money=n=>(n/100).toLocaleString(locale,{style:'currency',currency:'EUR'})
export function cents(text){
 const m=/^(\d{1,8})(?:[,.](\d{1,2}))?$/.exec(text.trim())
 if(!m)return null
 const n=Number(m[1])*100+Number((m[2]||'').padEnd(2,'0'))
 return n<=2147483647?n:null
}
function field(form,name,type='text',value=''){
 const label=node('label',tr(name)),input=node('input')
 input.type=type;input.value=value;input.required=true
 if(type==='date'){input.min='2000-01-01';input.max='2100-12-31'}
 else input.maxLength=120
 label.append(input);form.append(label);return input
}
function amount(form,name,value){
 const n=field(form,name,'text',value)
 n.inputMode='decimal';n.maxLength=11;n.pattern='[0-9]{1,8}([,.][0-9]{1,2})?'
 return n
}
function submit(form,text,save){
 const b=node('button',tr(text),'primary');form.append(b)
 form.onsubmit=e=>{e.preventDefault();save()}
}

// Nur die Demo hält Daten im Speicher. In Supabase gelten die Rechte des angemeldeten Kontos.
export function familyStore(db,check){
 const demo=new Map()
 return table=>{
  const source=()=>db.from('familio_'+table)
  const rows=()=>demo.get(table)||[]
  return {
   async list(filter={}){
    if(!db)return rows().filter(r=>Object.entries(filter).every(([k,v])=>r[k]===v))
    const result=[]
    for(;;){
     let q=source().select('*')
     for(const [k,v] of Object.entries(filter))q=q.eq(k,v)
     const page=check(await q.order('id').range(result.length,result.length+399))
     result.push(...page)
     if(page.length<400)return result
    }
   },
   async add(data){
    if(db)return check(await source().insert(data).select('id').single()).id
    const id=crypto.randomUUID()
    demo.set(table,[...rows(),{id,packed:false,...data}]);return id
   },
   async change(row,key,value){
    if(db)return check(await source().update({[key]:value}).eq('id',row.id).eq(key,row[key]).select('id').single())
    row[key]=value
   },
   async remove(row){
    if(db)return check(await source().delete().eq('id',row.id).select('id').single())
    demo.set(table,rows().filter(r=>r.id!==row.id))
   }
  }
 }
}
function controls(root,render){
 const error=node('p','','error39')
 error.setAttribute('role','status')
 let busy=false
 async function run(action){
  if(busy||!root.isConnected)return
  busy=true
  root.setAttribute('aria-busy','true')
  try{
   if(action)await action()
   const content=document.createDocumentFragment()
   await render(content,run)
   if(root.isConnected){error.textContent='';root.replaceChildren(error,content)}
  }catch(e){
   error.textContent=tr(['PGRST205','42P01'].includes(e.code)?'Bitte das SQL-Update 3.9 ausführen.':'Änderung oder Abruf nicht bestätigt. Bitte aktualisieren.')
   error.append(btn('Aktualisieren',()=>run()))
   if(root.isConnected)root.prepend(error)
  }finally{busy=false;root.removeAttribute('aria-busy')}
 }
 run()
}
export function trips(container,store,writer,today){
 const trips=store('trips'),items=store('trip_items')
 const root=node('div','','panel trip39')
 container.replaceChildren(root)
 let selected
 controls(root,async(out,run)=>{
  const data=(await trips.list()).sort((a,b)=>a.starts.localeCompare(b.starts))
  const head=node('div','','bar')
  head.append(node('h3',tr('Familienreisen')),btn('Aktualisieren',()=>run()))
  out.append(head,node('small',tr('Für die Familie sichtbar. Das Reisebudget ist von den Finanzen getrennt.')))
  if(writer){
   const add=node('details'),form=node('form','','tripNew39')
   add.append(node('summary',tr('Reise anlegen')),form)
   const name=field(form,'Reiseziel'),from=field(form,'Von','date',today()),to=field(form,'Bis','date',today()),budget=amount(form,'Budget (€)','0')
   from.onchange=()=>{to.min=from.value;if(to.value<from.value)to.value=from.value}
   submit(form,'Speichern',()=>{
    const sum=cents(budget.value)
    if(!name.value.trim()||sum===null||from.value>to.value)return alert(tr('Eingaben prüfen.'))
    run(async()=>{selected=await trips.add({title:name.value.trim(),starts:from.value,ends:to.value,budget:sum})})
   })
   out.append(add)
  }
  if(!data.length){out.append(node('p',tr('Noch keine Reisen.')));return}
  const choice=node('select')
  choice.setAttribute('aria-label',tr('Reiseziel'))
  for(const t of data)choice.add(new Option(t.title+' · '+date(t.starts),t.id))
  const trip=data.find(t=>t.id===selected)||data[0]
  choice.value=selected=trip.id
  choice.onchange=()=>{selected=choice.value;run()}
  out.append(choice,node('p',date(trip.starts)+' – '+date(trip.ends)))
  const list=(await items.list({trip:trip.id})).sort((a,b)=>a.title.localeCompare(b.title,locale))
  const bag=list.filter(x=>x.cent==null),cost=list.filter(x=>x.cent!=null)
  const total=cost.reduce((sum,r)=>sum+r.cent,0)
  const info=node('div','','tripTotals39')
  for(const [label,n] of [['Budget',trip.budget],['Ausgaben',total],['Übrig',trip.budget-total]]){
   const line=node('div',tr(label));line.append(node('strong',money(n)));info.append(line)
  }
  out.append(info)
  if(writer){
   const edit=node('details'),form=node('form')
   edit.append(node('summary',tr('Budget ändern')),form)
   const value=amount(form,'Budget (€)',(trip.budget/100).toFixed(2).replace('.',','))
   submit(form,'Speichern',()=>{
    const n=cents(value.value)
    if(n===null)return alert(tr('Eingaben prüfen.'))
    run(()=>trips.change(trip,'budget',n))
   })
   out.append(edit)
  }
  for(const packing of [true,false]){
   const rows=packing?bag:cost
   out.append(node('h3',packing?tr('Packliste')+' · '+bag.filter(x=>x.packed).length+'/'+bag.length:tr('Reisekosten')))
   for(const r of rows){
    const row=node('div','','line39')
    if(packing){
     const label=node('label',r.title),box=node('input')
     box.type='checkbox';box.checked=!!r.packed;box.disabled=!writer
     box.onchange=()=>{const v=box.checked;box.checked=!v;run(()=>items.change(r,'packed',v))}
     label.prepend(box);row.append(label)
    }else row.append(node('span',r.title),node('strong',money(r.cent)))
    if(writer){
     const del=btn('×',()=>{if(confirm(tr('Eintrag löschen?')))run(()=>items.remove(r))})
     del.setAttribute('aria-label',tr('Löschen')+' · '+r.title);row.append(del)
    }
    out.append(row)
   }
   if(writer){
    const form=node('form','',packing?'pack39':'cost39')
    const name=field(form,packing?'Gegenstand':'Bezeichnung'),value=packing?null:amount(form,'Betrag (€)','')
    submit(form,packing?'Zur Packliste':'Kosten hinzufügen',()=>{
     const cent=value?cents(value.value):null
     if(!name.value.trim()||value&&!cent)return alert(tr('Eingaben prüfen.'))
     run(()=>items.add({trip:trip.id,title:name.value.trim(),cent}))
    })
    out.append(form)
   }
  }
  if(writer)out.append(btn('Reise löschen',()=>{
   if(confirm(tr('Reise mit Packliste und Kosten für die Familie löschen?')+' '+trip.title))run(()=>trips.remove(trip))
  }))
 })
}

export function foodPlanner(container,store,profile,today,record,logged){
 const source=store('food_plan')
 controls(container,async(out,run)=>{
  const list=(await source.list({baby:profile.id})).sort((a,b)=>a.day.localeCompare(b.day))
  const form=node('form','','foodNew39')
  const day=field(form,'Datum','date',today()),name=field(form,'Lebensmittel')
  day.min=profile.born
  submit(form,'Einplanen',()=>{
   if(!name.value.trim())return
   run(()=>source.add({baby:profile.id,day:day.value,title:name.value.trim()}))
  })
  out.append(form,btn('Aktualisieren',()=>run()))
  for(const r of list){
   const row=node('div','','line39')
   row.append(node('span',date(r.day)+' · '+r.title))
   if(logged.has(r.id))row.append(node('small',tr('Erfasst')))
   else if(r.day<=today())row.append(btn('Erfassen',()=>record(r)))
   const del=btn('×',()=>{if(confirm(tr('Aus dem Plan entfernen?')))run(()=>source.remove(r))})
   del.setAttribute('aria-label',tr('Löschen')+' · '+r.title)
   row.append(del);out.append(row)
  }
 })
}
