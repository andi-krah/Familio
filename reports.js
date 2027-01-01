// Monatsschlüssel und Geldbeträge bleiben unabhängig von der Anzeigesprache.
export function periods(month,range){
 const [year,m]=month.split('-').map(Number)
 const length=range==='year'?12:Number(range)
 const start=range==='year'?0:m-length
 return Array.from({length},(_,i)=>new Date(Date.UTC(year,start+i,1)).toISOString().slice(0,7))
  .filter(key=>key>='2000-01')
}

export function report(keys,rows,dates){
 const months=keys.map(key=>{
  const result={key,income:0,expenses:0,saved:0}
  for(const row of rows){
   if(row.gemeinsam===false)continue
   const field=({Einnahme:'income',Fixkosten:'expenses',Ausgabe:'expenses',Rücklage:'saved'})[row.art]
   if(field)result[field]+=row.cent*dates(row,key).length
  }
  result.net=result.income-result.expenses-result.saved
  return result
 })
 const totals={income:0,expenses:0,saved:0,net:0}
 for(const row of months)for(const field of Object.keys(totals))totals[field]+=row[field]
 return {months,totals}
}

export function deadlineState(row,now){
 if(row.gemeinsam===false||!row.vertragspartner||row.art!=='Fixkosten'||!row.intervall||
    !row.kuendigen_bis||(row.ende&&row.ende<now))return null
 return (Date.parse(row.kuendigen_bis)-Date.parse(now))/86400000
}

// Vorangegangener gleich langer Zeitraum innerhalb des unterstützten Kalenders.
export function previousPeriod(keys){
 if(!keys.length)return []
 const [year,m]=keys[0].split('-').map(Number)
 const last=new Date(Date.UTC(year,m-2,1)).toISOString().slice(0,7)
 const prior=periods(last,keys.length)
 return prior.length===keys.length?prior:[]
}
