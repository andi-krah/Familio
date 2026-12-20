const $=id=>document.getElementById(id)
export const measures={
 EL:'el esslöffel essloeffel eßlöffel',TL:'tl teelöffel teeloeffel',Prise:'prise prisen',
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
 let titel='',einheit='portionen',portionen=0,mode='head',zutaten=[],notes=[],steps=[]
 for(let line of text.split(/\r?\n/)){
  if(mode!=='steps'&&/\s+(?:&|und)\s+(?=[0-9½¼¾⅓⅔⅛])/i.test(line)){
   const pairs=line.split(/\s+(?:&|und)\s+(?=[0-9½¼¾⅓⅔⅛])/i).map(x=>ingredient(x.trim()))
   if(pairs.every(Boolean)&&zutaten.length+pairs.length<=40){zutaten.push(...pairs);mode='ingredients';continue}
  }
  line=line.trim().replace(/^[•·▪*–-]\s*/,'').trim()
  if(!line)continue
  if(mode!=='steps'&&/^zutate[nm]\b/i.test(line))mode='ingredients'
  if(/^(zubereitung|anleitung|so geht.s|zubereitungsschritte|zubereiten|schritte|so wird.s gemacht)\b/i.test(line)){
   mode='steps';line=line.replace(/^[^:]*?:\s*|^(zubereitung|anleitung|schritte|so geht.s)\s*$/i,'')
  }
  if(mode==='steps'){if(line)steps.push(line);continue}
  // Yield belongs to the heading. Keep ingredient counts such as "4 Stück Eier" separate.
  const yieldMatch=line.match(/(?:^|\s)([1-9]\d{0,3})\s*(?:stück(?:e)?|stk\.?)(?=\s*$|\s*[|·,;)]|\s+für\b)/i)
  if(yieldMatch&&(mode==='head'||/^(?:zutaten|ergibt|für)\b/i.test(line))){
   einheit='stueck';portionen=+yieldMatch[1]
   line=line.replace(yieldMatch[0],' ').replace(/\(\s*\)/g,'').trim()
   if(!line||/^(?:ergibt|für|menge)\s*:?$/i.test(line))continue
  }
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
 return {titel,einheit,portionen,zutaten,notes,anleitung:[notes.length?'Weitere Angaben aus dem Scan:\n'+notes.join('\n'):'',steps.join('\n')].filter(Boolean).join('\n\n')}
}
export function setup(openRecipe){
 const dlg=$('scanDlg'),raw=$('scanRaw'),info=$('scanStatus'),preview=$('scanImage')
 let seq=0,worker
 const detail=$('amountPreview'),panel=$('amountReview'),keys=$('fractionKeys')
 const missing=/^\[\?\] (.+)$/m
 function update(){
  const m=raw.value.match(missing)
  panel.hidden=!m&&detail.hidden
  keys.hidden=!m
  $('amountPrompt').textContent=m?'Welche Menge für „'+m[1]+'“? Wähle den Bruch oder ersetze [?] im Text.':'Bitte gleiche die Zutaten mit dem Foto ab.'
 }
 raw.oninput=update
 for(const button of keys.children)button.onclick=()=>{
  raw.value=raw.value.replace(missing,button.textContent+' $1')
  update()
 }
 function resetDetail(){detail.hidden=true;detail.removeAttribute('src');update()}
 function busy(b){
  for(const id of ['scanCamera','scanAlbum','scanNext','scanRaw'])$(id).disabled=b
  for(const key of keys.children)key.disabled=b
 }
 $('scanStart').onclick=()=>{
  raw.value='';resetDetail();preview.hidden=true;preview.removeAttribute('src');info.textContent='';busy(false)
  dlg.showModal();dlg.scrollTop=0
 }
 dlg.onclose=()=>{seq++;worker?.terminate();worker=null;preview.removeAttribute('src');raw.value='';resetDetail()}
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
    const result=await Promise.race([readPage(canvas,worker),failed])
    if(seq!==run)return
    const {text,detailURL}=result
    if(detailURL){detail.src=detailURL;detail.hidden=false;preview.hidden=true}
    if(text&&!detailURL)resetDetail()
    if(text)raw.value=[raw.value.trim(),text].filter(Boolean).join('\n')
    update()
    info.textContent=detailURL?'Zwei Spalten erkannt. Prüfe die Mengen und die Schreibweise.':text?'Text erkannt. Prüfe ihn oder füge eine weitere Seite hinzu.':'Kein Text erkannt. Fotografiere den Text näher und bei gutem Licht.'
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
  if(missing.test(raw.value)){update();$('amountPrompt').scrollIntoView({block:'center'});return}
  const r=parse(raw.value)
  if(r.anleitung.length>5000){info.textContent='Bitte kürze die zusätzlichen Angaben und Zubereitung auf 5.000 Zeichen.';return}
  const hint=['Prüfe Titel, Mengen und Einheiten vor dem Speichern.']
  if(!r.portionen)hint.push('Bitte Einheit wählen und Anzahl eintragen. Die automatische Umrechnung ist aus.')
  if(r.notes.length)hint.push('Weitere Zeilen stehen in der Zubereitung. Ergänze fehlende Zutaten von Hand, damit sie auf die Einkaufsliste kommen.')
  if(!r.zutaten.length){r.zutaten.push(['','','Stück']);hint.push('Keine Mengen erkannt. Bitte Zutaten ergänzen.')}
  dlg.close();openRecipe(r);$('scanNote').textContent=hint.join(' ');$('scanNote').hidden=false
  if(!r.portionen){$('rCount').value='';$('scaleRecipe').checked=false;$('scaleRecipe').onchange()}
 }
}
// Look for long printed rules at small angles. Only switch layouts for
// a framed header and a tall two-column body separated by a divider.
function framedPage(src){
 if(src.width>1250){
  const small=document.createElement('canvas'),ratio=1250/src.width
  small.width=1250;small.height=Math.round(src.height*ratio)
  small.getContext('2d').drawImage(src,0,0,small.width,small.height)
  return framedPage(small)?.map(r=>r.map((v,i)=>i===4?v:v/ratio))
 }
 const w=src.width,h=src.height
 const data=src.getContext('2d').getImageData(0,0,w,h).data
 function lines(vertical,lo,hi){
  const n=vertical?w:h,mid=(lo+hi)/2,pts=[],hits=new Float32Array(n)
  for(let i=lo;i<hi;i+=2)for(let j=0;j<n;j++){
   const k=4*(vertical?i*w+j:j*w+i)
   if(data[k]<150&&(data[k+2]-data[k]>17))pts.push(i-mid,j)
  }
  const scores=new Uint32Array(n),slopes=new Float32Array(n)
  for(let a=-.06;a<=.061;a+=.0025){
   scores.fill(0)
   for(let p=0;p<pts.length;p+=2)scores[Math.round(pts[p+1]-a*pts[p])]++
   for(let j=1;j<n-1;j++){
    const v=scores[j]+0.35*(scores[j-1]+scores[j+1])
    if(v>hits[j]){hits[j]=v;slopes[j]=a}
   }
  }
  const list=[]
  for(let i=1;i<n-1;i++){
   if(hits[i]<(hi-lo)*(vertical?.14:.25))continue
   const prev=list.at(-1)
   if(prev&&i-prev.pos<n*.025&&prev.score>=hits[i])continue
   if(prev&&i-prev.pos<n*.025)list.pop()
   list.push({pos:i,score:hits[i],slope:slopes[i],at:t=>i+(t-mid)*slopes[i]})
  }
  return list
 }
 const rows=lines(false,0,w)
 if(rows.length<4)return
 const bottom=rows.at(-1),top=rows.at(-2),first=rows[0],second=rows[1]
 if(bottom.pos-top.pos<h*.18||second.pos-first.pos<h*.03)return
 const cols=lines(true,Math.ceil(top.pos+h*.015),Math.floor(bottom.pos-h*.02))
 const left=cols.filter(c=>c.pos<w*.2&&c.score>(bottom.pos-top.pos)*.37).at(-1),right=cols.find(c=>c.pos>w*.8&&c.score>(bottom.pos-top.pos)*.37)
 if(!left||!right||cols.length<3||right.pos-left.pos<w*.55)return
 const split=cols.slice().sort((a,b)=>b.score-a.score).find(c=>Math.abs(c.pos-(left.pos+right.pos)/2)>w*.08&&Math.min(c.pos-left.pos,right.pos-c.pos)>w*.16)
 if(!split)return
 const heads=lines(true,Math.ceil(first.pos+h*.012),Math.floor(second.pos-h*.012))
 const x1=left.at(first.pos),x2=right.at(first.pos)
 const end=heads.find(c=>c.pos>x1+(x2-x1)*.5&&c.pos<x2-w*.12)?.pos||x2
 const box=(x,y,r,b,tilt)=>[x,y,r-x,b-y,tilt]
 const body=(l,r)=>box(l.pos+w*.011,top.pos+h*.011,r.pos-w*.011+(r===right&&l===split?w*.018:0),bottom.pos-h*.039,0)
 const narrow=split.pos>(left.pos+right.pos)/2
 return [
  box(x1+w*.02,first.pos+h*.012,end-w*.018,second.pos-h*.012,first.slope),
  box(left.pos+w*.025,rows.at(-3).pos+(top.pos-rows.at(-3).pos)*.55,right.pos-w*.025,top.pos-h*.006,top.slope),
  narrow?body(split,right):body(left,split),
  narrow?body(left,split):body(split,right)
 ]
}
function crop(src,[x,y,w,h,tilt],zoom=2){
 const c=document.createElement('canvas'),s=Math.min(zoom,1900/Math.max(w,h))
 c.width=Math.round(w*s);c.height=Math.round(h*s)
 const ctx=c.getContext('2d')
 ctx.translate(c.width/2,c.height/2);ctx.scale(s,s);ctx.rotate(-Math.atan(tilt))
 ctx.drawImage(src,-x-w/2,-y-h/2)
 const pix=ctx.getImageData(0,0,c.width,c.height),d=pix.data,W=c.width,H=c.height,ii=new Uint32Array((W+1)*(H+1))
 for(let j=0;j<H;j++){let v=0;for(let i=0;i<W;i++){v+=d[4*(j*W+i)];ii[(j+1)*(W+1)+i+1]=ii[j*(W+1)+i+1]+v}}
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){const a=Math.max(0,i-24),b=Math.min(W,i+25),u=Math.max(0,j-24),v=Math.min(H,j+25),m=(ii[v*(W+1)+b]-ii[u*(W+1)+b]-ii[v*(W+1)+a]+ii[u*(W+1)+a])/((v-u)*(b-a)),k=4*(j*W+i);d[k]=d[k+1]=d[k+2]=255+(d[k]-m+9)*4}
 ctx.putImageData(pix,0,0)
 return c
}
async function readPage(src,worker){
 const regions=framedPage(src)
 await worker.setParameters({tessedit_pageseg_mode:'6'})
 const read=async c=>(await worker.recognize(c,{tessedit_pageseg_mode:'6'})).data.text.trim()
 if(!regions||regions.some(r=>r[2]<30||r[3]<15))return {text:await read(src)}
 const out=[]
 let detailURL,marks=[]
 for(const region of regions){
  const c=crop(src,region);
  if(out.length===3){const ctx=c.getContext('2d');ctx.resetTransform();ctx.fillStyle='white';ctx.fillRect(0,0,c.width*.012,c.height);ctx.fillRect(c.width*.99,0,c.width*.01,c.height)}
  if(out.length===2){detailURL=c.toDataURL('image/jpeg',.91);marks=fractionMarks(c)}
  if(out.length===3){
   const parts=[],lines=flatten(c)
   if(lines.length>0&&lines.length<=24){
    for(const line of lines){
     const result=await worker.recognize(line,{tessedit_pageseg_mode:'7'})
     parts.push(result.data.text.trim().replace(/\s+[I|]$/,'').replace(/^\S\s+(?=TIPP:)/,'').replace(/^(?:[IilH|\]E+]{1,3})\s+(?=[A-ZÄÖÜ])/,''))
     line.width=0
    }
   }
   out.push(parts.length?parts.join('\n'):await read(c))
  }else out.push(await read(c))
  c.width=0
 }
 const [title,meta,items,steps]=out
 const uncertain=/^(?:[VYy][%ı1234₂₃₄]?|[%½¼¾⅓⅔⅛])\s+/
 const rows=items.replace(/\bLimelte\b/gi,'Limette').replace(/\s*\(S\.\s*\d+\)/g,'').split('\n').flatMap(line=>
  line.split(/\s+&\s+(?=[VYy%¼½¾⅓⅔\d])/).map(s=>s.trim())
 ).filter(s=>/\p{L}/u.test(s))
 const reliable=rows.filter(s=>uncertain.test(s)).length===marks.length
 const cleaned=rows.map(s=>s.replace(uncertain,m=>{const guess=reliable&&marks.shift()?.glyph;return (m.trim() in fractions?m.trim():guess||'[?]')+' '})).join('\n')
 return {text:[title,meta.replace(/\s*©$/,''),'Zutaten',cleaned,'Zubereitung',steps.replace(/-\n(?=[a-zäöü])/g,'').replace(/törmig\b/g,'förmig')].join('\n'),detailURL}
}
// Follow the baselines across a curved page. Estimate the local vertical
// offset from overlapping windows, then interpolate between windows.
function flatten(c){
 const W=c.width,H=c.height,ctx=c.getContext('2d',{willReadFrequently:true})
 const pixels=ctx.getImageData(0,0,W,H),d=pixels.data
 // Remove vertical frame remnants before estimating the baseline.
 for(let x=Math.floor(W*.93);x<W;x++){
  let n=0
  for(let y=0;y<H;y++)if(d[4*(y*W+x)]<120)n++
  if(n>H*.46)for(let y=0;y<H;y++)d.fill(255,4*(y*W+x),4*(y*W+W))
 }
 const win=Math.round(W/7),step=Math.round(win/7)
 function profile(x){
  const v=new Float32Array(H),span=x>W*.88?win*.42:win
  for(let y=0;y<H;y++)for(let i=Math.max(0,x-span/2|0);i<Math.min(W,x+span/2);i++)
   if(d[4*(y*W+i)]<135)v[y]++
  return v
 }
 const ref=profile(win),bands=[]
 for(let y=0;y<H;y++){
  if(ref[y]<win*.035)continue
  if(!bands.length||y-bands.at(-1)[1]>6)bands.push([y,y])
  else bands.at(-1)[1]=y
 }
 const rows=bands.filter(([a,b])=>b-a>W*.012).map(([a,b])=>({y:(a+b)/2,h:b-a+1}))
 if(rows.length<2||rows.length>30)return []
 const lines=rows.map((r,j)=>{
  const gap=Math.min(r.y-(rows[j-1]?.y??-H),(rows[j+1]?.y??2*H)-r.y)
  return {...r,radius:Math.round(Math.min(gap*.47,r.h*.86)),track:[]}
 })
 for(let x=0;x<W+step;x+=step){
  const hist=profile(Math.max(win/2|0,x))
  for(const row of lines){
   const {y,h,radius,track}=row,last=track.at(-1)??0
   let mass=0,sum=0
   for(let i=Math.max(0,Math.round(y+last-radius));i<=Math.min(H-1,y+last+radius);i++){
    sum+=i*hist[i];mass+=hist[i]
   }
   const shift=mass>win*h*.022?Math.max(-h,Math.min(h,sum/mass-y)):last
   track.push(shift)
  }
 }
 return lines.map(({radius,y,track})=>{
  const line=document.createElement('canvas')
  line.width=W+24;line.height=radius*2+20
  const g=line.getContext('2d'),im=g.createImageData(line.width,line.height)
  im.data.fill(255)
  for(let x=0;x<W;x++){
   const k=Math.floor(x/step),off=track[k]+(track[k+1]-track[k])*(x/step-k)
   for(let z=0;z<2*radius;z++){
    const yy=Math.round(y+off-radius+z)
    if(yy<0||yy>=H)continue
    const a=4*((z+10)*line.width+x+12)
    im.data[a]=im.data[a+1]=im.data[a+2]=d[4*(yy*W+x)]
   }
  }
  g.putImageData(im,0,0)
  return line
 })
}
// Isolated small 1, diagonal stroke and lowered digit. Reject uncertain
// shapes instead of interpreting e.g. OCR's "Y3" as a quantity of 3.
function fractionMarks(c){
 const W=c.width,H=c.height,p=c.getContext('2d').getImageData(0,0,W,H).data
 const mask=new Uint8Array(W*H),parts=[]
 for(let i=0;i<mask.length;i++)mask[i]=p[4*i]<130?1:0
 for(let k=0;k<mask.length;k++){
  if(!mask[k])continue
  const queue=[k];mask[k]=0
  let l=W,r=0,t=H,b=0
  for(let n=0;n<queue.length;n++){
   const j=queue[n],x=j%W,y=j/W|0
   l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)
   for(const a of [j-W-1,j-W,j-W+1,j-1,j+1,j+W-1,j+W,j+W+1]){
    if(mask[a]&&Math.abs(a%W-x)<=1){mask[a]=0;queue.push(a)}
   }
  }
  if(b-t>=7&&b-t<110)parts.push({l,r,t,b,w:r-l+1,h:b-t+1,ink:queue})
 }
 const found=[]
 for(const s of parts){
  if(s.h<15||s.w/s.h<.28||s.w/s.h>.83||s.ink.length>s.w*s.h*.52)continue
  if(s.ink.filter(i=>Math.abs((i%W-s.l)/s.w+(Math.floor(i/W)-s.t)/s.h-1)<.25).length<s.ink.length*.87)continue
  const one=parts.find(a=>a.r<s.l+s.w*.52&&a.r>s.l-s.w*.42&&Math.abs(a.t-s.t)<s.h*.15&&a.h>s.h*.42&&a.h<s.h*.8&&a.w/a.h<.48)
  const d=parts.find(a=>a.l>s.l+s.w*.42&&a.l<s.r+s.w*.42&&Math.abs(a.b-s.b)<s.h*.18&&a.h>s.h*.45&&a.h<s.h*.82&&a.w/a.h>.35&&a.w/a.h<.95)
  if(!one||!d)continue
  const density=(x,y,r,b)=>d.ink.filter(i=>{
   const u=(i%W-d.l+.5)/d.w,v=(Math.floor(i/W)-d.t+.5)/d.h
   return u>=x&&u<r&&v>=y&&v<b
  }).length/((r-x)*(b-y)*d.w*d.h)
  const right=density(.69,.58,1,.78),left=density(0,.63,.36,.83)
  let glyph=''
  if(density(0,.59,1,.78)>.79&&density(.49,.83,.94,1)>.38)glyph='¼'
  else if(right<.24&&left>.27)glyph='½'
  else if(right>.60&&left<.52)glyph='⅓'
  found.push({glyph,y:s.t,x:s.l})
 }
 return found.sort((a,b)=>Math.abs(a.y-b.y)<12?a.x-b.x:a.y-b.y)
}
