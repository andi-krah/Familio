// Bibliothek und Schrift erst beim Export laden. Alle Buchungsdaten bleiben im Browser.
let ready
async function resources(){
 if(!ready)ready=Promise.all([
  import('./jspdf-4.2.1.min.js'),
  fetch(new URL('./DejaVuSans.ttf',import.meta.url)).then(async r=>{
   if(!r.ok)throw Error('font')
   const bytes=new Uint8Array(await r.arrayBuffer())
   let binary=''
   for(let i=0;i<bytes.length;i+=16384)binary+=String.fromCharCode(...bytes.subarray(i,i+16384))
   return btoa(binary)
  })
 ]).catch(e=>{ready=null;throw e})
 return ready
}

export async function financePDF({title,period,totals,sections,tr,euro,stamp}){
 const [,font]=await resources()
 const doc=new globalThis.jspdf.jsPDF({unit:'pt',format:'a4',compress:true,putOnlyUsedFonts:true})
 doc.addFileToVFS('DejaVuSans.ttf',font)
 doc.addFont('DejaVuSans.ttf','Familio','normal')
 doc.setFont('Familio')
 doc.setProperties({title:'Familio · '+title+' · '+period})
 const ink='#222240',purple='#5039A5',sub='#545570',green='#13614D'
 const text=(s,x,y,size=10,color=ink,align='left')=>{
  doc.setFontSize(size).setTextColor(color).text(String(s),x,y,{align})
 }
 function rect(x,y,w,h,fill){
  doc.setFillColor(fill).roundedRect(x,y,w,h,7,7,'F')
 }
 let y
 function header(){
  text('Familio',36,41,17,purple)
  text(stamp,559,41,10,sub,'right')
  text(title,36,77,21)
  text(period,559,77,12,purple,'right')
  y=98
 }
 header()
 for(const [i,[key,label]] of Object.entries([['income','Einnahmen'],['expenses','Ausgaben'],['saved','Rücklagen'],['net','Saldo']])){
  const x=36+i*132
  rect(x,y,126,60,i==3?'#D8F5EC':'#F0EDFD')
  text(tr(label),x+9,y+20,10,sub)
  const amount=euro(totals[key])
  doc.setFontSize(13)
  text(amount,x+9,y+43,Math.min(13,13*108/doc.getTextWidth(amount)),i==3?green:ink)
 }
 y+=80
 doc.setFontSize(10)
 for(const line of doc.splitTextToSize(tr('Inklusive geplanter Buchungen. Ausgaben enthalten Fixkosten. Rücklagen werden beim Saldo separat abgezogen.'),520)){
  text(line,36,y,10,sub)
  y+=14
 }
 y+=10
 for(const {name,labels,widths,rows} of sections){
  if(!rows.length)continue
  const heading=()=>{
   text(name,36,y+14,13,purple)
   y+=24
   rect(36,y,523,24,'#EDEBFA')
   let x=43
   labels.forEach((v,j)=>{
    const right=j===labels.length-1
    doc.setFontSize(9)
    text(v,right?552:x,y+16,Math.min(9,9*(widths[j]-6)/doc.getTextWidth(v)),sub,right?'right':'left')
    x+=widths[j]
   })
   y+=26
  }
  let first=true
  rows.forEach((row,i)=>{
   doc.setFontSize(10)
   const cells=row.map((v,j)=>doc.splitTextToSize(String(v).replace(/[\x00-\x1F]/g,' '),widths[j]-8))
   const h=Math.max(1,...cells.map(c=>c.length))*14+10
   if(y+h+(first?50:0)>780){doc.addPage();header();first=true}
   if(first){heading();first=false}
   if(i%2===0)rect(36,y,523,h,'#F6F7FC')
   let x=43
   cells.forEach((lines,j)=>{
    const right=j===row.length-1
    lines.forEach((v,k)=>text(v,right?552:x,y+16+k*14,10,ink,right?'right':'left'))
    x+=widths[j]
   })
   y+=h
  })
  y+=16
 }
 const pages=doc.getNumberOfPages()
 for(let n=1;n<=pages;n++){
  doc.setPage(n)
  text(tr('Gemeinsame Haushaltskasse'),36,812,10,sub)
  text(n+' / '+pages,559,812,10,sub,'right')
 }
 return doc.output('blob')
}

export async function babyPDF(title,lines){
 const [,font]=await resources()
 const doc=new globalThis.jspdf.jsPDF({unit:'pt',format:'a4',compress:true,putOnlyUsedFonts:true})
 doc.addFileToVFS('DejaVuSans.ttf',font)
 doc.addFont('DejaVuSans.ttf','Familio','normal')
 doc.setFont('Familio')
 let y
 function page(){
  doc.setFontSize(15).setTextColor('#50439a')
  doc.text('Familio · '+title,36,45)
  doc.setFontSize(11).setTextColor('#202337')
  y=82
 }
 page()
 for(const {text,image} of lines){
  if(y>(image?490:750)){doc.addPage();page()}
  if(image){
   const {width,height}=doc.getImageProperties(image)
   const scale=Math.min(510/width,240/height)
   doc.addImage(image,'JPEG',36,y,width*scale,height*scale)
   y+=height*scale+16
  }
  for(const s of doc.splitTextToSize(text,510)){
   if(y>790){doc.addPage();page()}
   doc.text(s,36,y);y+=17
  }
  y+=15
 }
 return doc.output('blob')
}

export async function photoBook(title,lines,avatar){
 const [,font]=await resources()
 const doc=new globalThis.jspdf.jsPDF({unit:'pt',format:'a4',compress:true,putOnlyUsedFonts:true})
 doc.addFileToVFS('DejaVuSans.ttf',font)
 doc.addFont('DejaVuSans.ttf','Familio','normal')
 doc.setFont('Familio')
 function image(src,y,h){
  const {width,height}=doc.getImageProperties(src)
  const scale=Math.min(495/width,h/height)
  doc.addImage(src,'JPEG',(595-width*scale)/2,y+(h-height*scale)/2,width*scale,height*scale)
 }
 doc.setFillColor('#EFECFF').rect(0,0,596,843,'F')
 doc.setTextColor('#534397').setFontSize(28).text(title,298,140,{align:'center'})
 const cover=avatar||lines.find(l=>l.image)?.image
 if(cover)image(cover,182,350)
 doc.setFontSize(19).text(doc.splitTextToSize(lines[0].text,490),298,601,{align:'center'})
 doc.setFontSize(13).text('Familio',298,785,{align:'center'})
 let current,y
 function page(chapter){
  current=chapter
  doc.addPage()
  doc.setFillColor('#DAF7EC').roundedRect(32,32,531,56,16,16,'F')
  doc.setTextColor('#28584F').setFontSize(20).text(chapter,298,68,{align:'center'})
  doc.setFontSize(12).setTextColor('#292840')
  y=110
 }
 for(const row of lines.slice(1)){
  doc.setFontSize(12)
  const text=row.text?doc.splitTextToSize(row.text,490):[]
  const h=(row.image?280:0)+text.length*17+34
  if(current!==row.chapter||y+h>810)page(row.chapter)
  if(row.image){image(row.image,y,262);y+=280}
  for(const line of text){
   if(y>780)page(row.chapter)
   doc.text(line,298,y+13,{align:'center'});y+=17
  }
  y+=34
 }
 return doc.output('blob')
}
