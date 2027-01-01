const iso=d=>d.toISOString().slice(0,10)
function bonItems(lines){
 const result=[]
 let fuel='',pending=''
 for(const raw of lines){
  const line=raw.replace(/^[*#\s]+|[*#\s]+$/g,'').trim()
  if(/^(?:gesamt|summe|endsumme|endbetrag|total|zu (?:be)?zahlen|rechnungsbetrag|bonbetrag|endpreis|zahlbetrag|5umme|sum me|betrag\s*:|kundenbeleg|kartenzahlung|visa\b|mastercard\b)/i.test(line))break
  if(/zwischen.?summe|mwst|ust\d|steuer|\b(?:netto|brutto)(?:-?(?:betrag|summe|umsatz|warenwert))?(?=\s*(?:[:=€\d]|eur\b|$))|rückgeld|gegeben|barzahlung|\bpro liter|\d+\s*%\s*(?:ust|mwst)/i.test(line))continue
  if(/zapfpunkt|zapfsäule/i.test(line)){
   fuel=line.split(/zapfpunkt|zapfsäule/i)[0].trim()
   continue
  }
  // Separate Mengenzeilen erläutern den Positionspreis und sind keine weiteren Artikel.
  if(/^(?:\d+\s+)?\d+(?:[.,]\d+)?\s*(?:st(?:k|[üu]ck|ueck)?\.?|kg|g|l|liter|ml|packung|pcs)?\s*(?:[x×*·@à]|je|zu)\s*(?:€|EUR)?\s*\d+[.,]\s*\d{2,3}\s*(?:€|EUR)?(?:\s*\/\s*(?:kg|l|stk\.?))?\s*[A-D]?$/i.test(line))continue
  const m=line.match(/^(.*?)\s*(?:EUR|€)?\s*(-?\s*(?:\d{1,3}(?:\.\d{3})+|\d{1,7})[.,]\d{2})(-?)\s*(?:EUR|€)?\s*[A-D]?$/i)
  if(!m){
   pending=/^[\p{L}][\p{L}\d .&-]{2,65}$/u.test(line)?line:''
   continue
  }
  let name=m[1].trim()||pending
  pending=''
  if(fuel&&/liter|\bl\b/i.test(name)){
   // Als Schriftzeichen erkannte Ziersterne nur vor der Tankmenge entfernen.
   const volume=name.replace(/^本\s*(?=\d+[.,]\d+\s*(?:liter|l)\b)/i,'')
   name=fuel+' · '+volume
   fuel=''
  }
  if(!/\p{L}/u.test(name)||/^(?:bar\b|ec\b|tel\b|datum|steuer|wechselgeld|karte\b|ersparnis|zahlart|girocard|gegeben)|\d\s*[x×*]$/i.test(name))continue
  let cent=Number(m[2].replace(/[.,\s]/g,''))
  if(m[3]||/rabatt|coupon|sofortabzug|preisnachlass/i.test(name))cent=-Math.abs(cent)
  result.push({name:name.slice(0,100),cent})
  if(result.length>=200)break
 }
 return result
}
// Nur typische OCR-Fehler in Geldbeträgen korrigieren. Den Rohtext zur Kontrolle behalten.
function normalize(raw){
 return raw.normalize('NFKC').replace(/[−–]/g,'-').trim()
  .replace(/^(?:S\s*U\s*M\s*M\s*E|5UMME)(?=\s*[:=€\d]|\s+EUR\b|$)/i,'Summe')
  .replace(/^G\s*E\s*S\s*A\s*M\s*T(?=\s*[:=€\d]|\s+(?:EUR|Brutto)\b|$)/i,'Gesamt')
  .replace(/(\d)\s*([.,])\s*([0-9Oo]{2})(?!\d)/g,(_,n,sep,cents)=>n+sep+cents.replace(/[Oo]/g,'0'))
  .replace(/(\d)\s+(\d{3}[.,]\d{2})(?=\s*(?:€|EUR)?$)/i,'$1.$2')
  .replace(/(\d)\s*([./-])\s*(\d{1,2})\s*\2\s*(20\d\d|\d\d)\b/g,'$1$2$3$2$4')
}
export function parseReceipt(raw){
 const text=raw.join('\n')
 const lines=raw.map(normalize).filter(Boolean)
 const header=lines.slice(0,6).join(' ')
 const store=/krimphoff.*schulte/i.test(header)?'Krimphoff & Schulte':header.match(/\b(ALDI(?: NORD| SÜD)?|LIDL|REWE|EDEKA|PENNY|NETTO|KAUFLAND|MARKTKAUF|FAMILA|ROSSMANN|DM|MÜLLER|ARAL|SHELL|JET|ESSO|TOTALENERGIES|AVIA|BUDNI|GLOBUS|NORMA|KODI|OBI|BAUHAUS|HORNBACH|IKEA)\b/i)?.[0]
 const title=store||lines.slice(0,3).find(l=>/^[\p{L} &.'-]{3,80}$/u.test(l)&&!/kassenbon|quittung|willkommen|beleg|rechnung/i.test(l))||''
 let category=''
 if(store)category=/^(aral|shell)$/i.test(store)?'Mobilität':/^(rossmann|dm|müller)$/i.test(store)?'Drogerie':'Lebensmittel'
 if(/zapfpunkt|zapfsäule|super e10|diesel.*liter/i.test(text)||/^(jet|esso|totalenergies|avia|krimphoff)/i.test(store||''))category='Mobilität'
 if(/^(obi|bauhaus|hornbach|ikea|kodi)$/i.test(store||''))category='Wohnen'
 if(/^budni$/i.test(store||''))category='Drogerie'
 let date=''
 for(const match of lines.join("\n").replace(/\b(20\d\d)-(\d{2})-(\d{2})\b/g,"$3.$2.$1").matchAll(/\b(\d{1,2})[./-](\d{1,2})[./-](20\d\d|\d\d)\b/g)){
  const day=match[1].padStart(2,'0'),month=match[2].padStart(2,'0')
  const candidate=match[3].padStart(4,'20')+'-'+month+'-'+day
  const parsed=new Date(candidate)
  if(Number.isFinite(+parsed)&&iso(parsed)===candidate){date=candidate;break}
 }
 const totals=new Set()
 const fallback=new Set()
 const totalLabel=/^(?:summe|gesamt(?: ?betrag| ?summe)?|endbetrag|total|zu (?:be)?zahlen|zahlbetrag|endsumme|rechnungsbetrag|bonbetrag|endpreis)(?:\s*brutto)?$|^brutto\s*(?:summe|betrag|gesamt)$/i
 for(const [i,rawLine] of lines.entries()){
  let line=rawLine.replace(/^[*#=\s]+|[*#=\s]+$/g,'').replace(/^(?:S[UÜ]M\s*ME|5UMME)\b/i,'Summe')
  const labelOnly=line.replace(/[\s:€]*(?:EUR)?\s*$/i,'').trim()
  if(totalLabel.test(labelOnly)&&/^(?:EUR|€)?\s*[\d.]+[.,]\d{2}\s*(?:EUR|€)?$/i.test(lines[i+1]||'')){
   line=labelOnly+' '+lines[i+1]
  }
  const match=line.match(/^\s*[*#=\s]*([a-zäöüß ]+?)\s*[:*=\s]*(?:EUR|€)?\s*((?:\d{1,3}(?:\.\d{3})+|\d{1,7})[,.]\d{2})\s*(?:EUR|€)?\s*[*=]*$/i)
  if(!match)continue
  const label=match[1].trim().replace(/\s+/g,' ')
  const value=match[2].slice(0,-3).replaceAll('.','')+','+match[2].slice(-2)
  if(totalLabel.test(label))totals.add(value)
  else if(/^betrag$/i.test(label))fallback.add(value)
 }
 // A card receipt can show only a partial payment.
 const amounts=totals.size?totals:fallback
 const amount=amounts.size===1?[...amounts][0]:''
 return {text,title,category,date,amount,fuel:fuelInfo(lines),conflict:amounts.size>1,items:bonItems(lines)}
}


// Das Originalfoto bleibt unverändert. Kontrast anhand der Helligkeitsverteilung spreizen.
export function enhanceReceipt(source){
 const canvas=document.createElement('canvas')
 canvas.width=source.width
 canvas.height=source.height
 const ctx=canvas.getContext('2d')
 ctx.drawImage(source,0,0)
 const image=ctx.getImageData(0,0,canvas.width,canvas.height)
 const pixels=image.data,hist=new Uint32Array(256)
 for(let i=0;i<pixels.length;i+=4){
  const level=(77*pixels[i]+150*pixels[i+1]+29*pixels[i+2])>>8
  pixels[i]=level
  hist[level]++
 }
 const cutoff=pixels.length/400
 let lo=0,hi=255
 for(let count=0;lo<255&&(count+=hist[lo])<cutoff;lo++){}
 for(let count=0;hi>0&&(count+=hist[hi])<cutoff;hi--){}
 const scale=255/Math.max(hi-lo,24)
 for(let i=0;i<pixels.length;i+=4)pixels[i]=pixels[i+1]=pixels[i+2]=(pixels[i]-lo)*scale
 ctx.putImageData(image,0,0)
 return canvas
}

// Technische Kategorien bleiben sprachunabhängig.
export function suggestCategory(name,store){
 if(/\b(?:super(?: plus| e[15]0?)?|diesel|benzin|e10|e5|adblue|kraftstoff)\b/i.test(name))return 'Mobilität'
 if(/\b(?:elfa|pod|tabak|zigaretten|vape)\b/i.test(name))return 'Sonstiges'
 if(/\b(?:brot|milch|wasser|cola|kaffee|brötchen|butter|käse|bananen|schokolade|snickers|croissant|sandwich)\b/i.test(name))return 'Lebensmittel'
 if(/\b(?:shampoo|zahnpasta|duschgel|seife|deo|windeln)\b/i.test(name))return 'Drogerie'
 return store==='Mobilität'?'Sonstiges':store||'Sonstiges'
}

export function fuelInfo(lines){
 const text=lines.join(' ')
 const volume=text.match(/\b(\d{1,4}[.,]\d{1,3})\s*(?:liter|l)\b/i)
 const unit=text.match(/\b(\d{1,2}[.,]\d{2,3})\s*(?:EUR|€)?\s*(?:pro|\/)\s*(?:liter|l)\b/i)
 if(!volume||!unit)return null
 return {liters:Number(volume[1].replace(',','.')),price:Number(unit[1].replace(',','.'))}
}

// Nur vollständige, centgenaue Aufteilungen dürfen die Hauptkategorie ersetzen.
export function allocation(items,total){
 if(!items?.length)return null
 const parts=new Map()
 let sum=0
 for(const item of items){
  if(typeof item.category!=='string'||!item.category.trim()||!Number.isSafeInteger(item.cent))return null
  sum+=item.cent
  parts.set(item.category,(parts.get(item.category)||0)+item.cent)
 }
 if(sum!==total||[...parts.values()].some(n=>n<0))return null
 return parts
}
