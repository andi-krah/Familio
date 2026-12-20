const $=id=>document.getElementById(id)
const measures={
 g:'g gr gramm',kg:'kg kilogramm',ml:'ml milliliter',Liter:'l liter',
 Stück:'stk stück st',Packung:'packung packungen päckchen pck pkg päck',
 Dose:'dose dosen',Flasche:'flasche flaschen',Becher:'becher',Bund:'bund',Tüte:'tüte tüten'
}
const fractions={'½':.5,'¼':.25,'¾':.75,'⅓':1/3,'⅔':2/3,'⅛':.125}
function ingredient(line){
 const m=line.match(/^(?:(\d+)\s+)?(\d+\s*\/\s*\d+|[½¼¾⅓⅔⅛]|\d+(?:[.,]\d+)?)\s*(.+)$/)
 if(!m||m[1]&&!/[\/½¼¾⅓⅔⅛]/.test(m[2]))return
 const [a,b]=m[2].split('/')
 const amount=Math.round((Number(m[1]||0)+(fractions[a]??(b?Number(a)/Number(b):Number(a.replace(',','.')))))*1000)/1000
 if(!(amount>0&&amount<=100000)||/^[\d.,/–—-]/.test(m[3]))return
 const parts=m[3].match(/^([^\s.]+)\.?\s*(.*)$/)
 if(!parts)return
 const token=parts[1].toLowerCase()
 const unit=Object.keys(measures).find(k=>measures[k].split(' ').includes(token))
 if(!unit&&/^(el|tl|esslöffel|teelöffel|prise[n]?|glas|gläser|tassen?|messerspitze|msp|tropfen|cl|dl|oz|handvoll|scheiben?|geh|gestr|x|bis|min|minuten|stunden?|kcal|°c)$/.test(token))return
 const name=unit?parts[2]:m[3]
 if(!name||name.length>90||!/^\p{L}/u.test(name))return
 return [name,amount,unit||'Stück']
}
export function parse(text){
 let titel='',portionen=0,mode='head',zutaten=[],notes=[],steps=[]
 for(let line of text.split(/\r?\n/)){
  line=line.trim().replace(/^[•·▪*–-]\s*/,'').trim()
  if(!line)continue
  if(/^zutate[nm]\b/i.test(line))mode='ingredients'
  if(/^(zubereitung|anleitung|so geht.s|zubereitungsschritte|zubereiten|schritte|so wird.s gemacht)\b/i.test(line)){
   mode='steps';line=line.replace(/^[^:]*?:\s*|^(zubereitung|anleitung|schritte|so geht.s)\s*$/i,'')
  }
  if(mode==='steps'){if(line)steps.push(line);continue}
  const p=line.match(/\b(\d{1,2})\s*(?:portionen?|personen?|pers\.?|portion)\b/i)
  if(p&&!portionen&&+p[1]<=24)portionen=+p[1]
  if(/^zutaten\b/i.test(line)||p&&/^(?:für\s*)?\d/i.test(line)){
   mode='ingredients'
   if(!/^(?:zutaten\s*)?[:( ]*(?:für\s*)?(?:\d+\s*(?:portionen?|personen?|pers\.?|portion))?[ ):]*$/i.test(line))notes.push(line)
   continue
  }
  if(/^\d+[.)]\s+/.test(line)&&zutaten.length){mode='steps';steps.push(line);continue}
  const row=ingredient(line.replace(/(\d)([½¼¾⅓⅔⅛])/g,'$1 $2'))
  if(row){mode='ingredients';if(zutaten.length<40)zutaten.push(row);else notes.push(line);continue}
  if(mode==='head'&&!titel&&line.length<=90){titel=line;continue}
  notes.push(line)
 }
 return {titel,portionen,zutaten,notes,anleitung:[notes.length?'Weitere Angaben aus dem Scan:\n'+notes.join('\n'):'',steps.join('\n')].filter(Boolean).join('\n\n')}
}
export function setup(openRecipe){
 const dlg=$('scanDlg'),raw=$('scanRaw'),info=$('scanStatus'),preview=$('scanImage')
 let seq=0,worker
 function busy(b){
  for(const id of ['scanCamera','scanAlbum','scanNext','scanRaw'])$(id).disabled=b
 }
 $('scanStart').onclick=()=>{
  raw.value='';preview.hidden=true;preview.removeAttribute('src');info.textContent='';busy(false)
  dlg.showModal();dlg.scrollTop=0
 }
 dlg.onclose=()=>{seq++;worker?.terminate();worker=null;preview.removeAttribute('src');raw.value=''}
 for(const id of ['Camera','Album']){
  const input=$('scanFile'+id)
  $('scan'+id).onclick=()=>input.click()
  input.onchange=async()=>{
   const file=input.files[0];input.value='';if(!file)return
   const run=++seq,url=URL.createObjectURL(file)
   let task,timer,canvas
   busy(true);info.textContent='Foto wird vorbereitet …'
   try{
    const img=new Image();img.src=url;await img.decode()
    if(seq!==run)return
    const f=Math.min(1,2200/Math.max(img.naturalWidth,img.naturalHeight))
    canvas=document.createElement('canvas')
    canvas.width=Math.round(img.naturalWidth*f);canvas.height=Math.round(img.naturalHeight*f)
    const ctx=canvas.getContext('2d',{alpha:false})
    ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height)
    preview.src=canvas.toDataURL('image/jpeg',.78);preview.hidden=false
    URL.revokeObjectURL(url);img.removeAttribute('src')
    info.textContent='Texterkennung wird geladen …'
    const base=new URL('.',import.meta.url).href
    const failed=new Promise((_,reject)=>{
     timer=setTimeout(()=>reject(Error()),90000)
     task=import('./scan-ocr.js').then(({default:ocr})=>ocr.createWorker('deu',1,{
      workerPath:base+'scan-worker.js',workerBlobURL:false,corePath:base+'scan-core.js',langPath:base.slice(0,-1),
      cacheMethod:'none',errorHandler:reject,logger:m=>{
       if(seq===run&&m.status==='recognizing text')info.textContent='Text wird gelesen · '+Math.round(100*m.progress)+' %'
      }
     }))
    })
    const local=await Promise.race([task,failed])
    if(seq!==run){local.terminate();return}
    worker=local
    const result=await Promise.race([worker.recognize(canvas,{tessedit_pageseg_mode:'6'}),failed])
    if(seq!==run)return
    const text=result.data.text.trim()
    if(text)raw.value=[raw.value.trim(),text].filter(Boolean).join('\n')
    info.textContent=text?'Text erkannt. Prüfe ihn oder füge eine weitere Seite hinzu.':'Kein Text erkannt. Fotografiere den Text näher und bei gutem Licht.'
   }catch{if(seq===run)info.textContent='Foto konnte nicht gelesen werden. Prüfe die Verbindung, versuche ein JPG oder füge Text ein.'}
   finally{
    clearTimeout(timer);URL.revokeObjectURL(url);if(canvas)canvas.width=0
    task?.then(w=>w.terminate(),()=>{})
    if(seq===run){worker=null;busy(false)}
   }
  }
 }
 $('scanNext').onclick=()=>{
  if(!raw.value.trim()){info.textContent='Wähle ein Foto oder füge Rezepttext ein.';return}
  const r=parse(raw.value)
  if(r.anleitung.length>5000){info.textContent='Bitte kürze die zusätzlichen Angaben und Zubereitung auf 5.000 Zeichen.';return}
  const hint=['Prüfe Titel, Mengen und Einheiten vor dem Speichern.']
  if(!r.portionen)hint.push('Portionen unbekannt. 4 ist voreingestellt. Die automatische Umrechnung ist aus.')
  if(r.notes.length)hint.push('Weitere Zeilen stehen in der Zubereitung. Ergänze fehlende Zutaten von Hand, damit sie auf die Einkaufsliste kommen.')
  if(!r.zutaten.length){r.zutaten.push(['','','Stück']);hint.push('Keine Mengen erkannt. Bitte Zutaten ergänzen.')}
  dlg.close();openRecipe(r);$('scanNote').textContent=hint.join(' ');$('scanNote').hidden=false
  if(!r.portionen){$('scaleRecipe').checked=false;$('scaleRecipe').onchange()}
 }
}
