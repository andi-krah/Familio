import assert from 'node:assert/strict'
globalThis.document={createTreeWalker:()=>({nextNode:()=>false}),querySelectorAll:()=>[],documentElement:{}}
globalThis.NodeFilter={SHOW_TEXT:4}
globalThis.familio_de={}
globalThis.confirm=()=>true
Object.defineProperty(globalThis,'navigator',{value:{language:'de'}})
const {ownDocuments,recoverDocuments}=await import('../documents.js')
const row={id:'a',title:'Kopie',category:'other',payload:btoa('%PDF-'),mime:'application/pdf',bytes:5}
const data=[{...row,owner_id:'b'},{...row,id:'c',owner_id:'a'}]
const db={from:()=>({
 select(){return this},eq(k,v){assert.equal(k,'owner_id');this.uid=v;return this},order(){return this},
 range(i){return data.filter(r=>r.owner_id===this.uid).slice(i,i+1)},
 insert(record){assert.equal(record.family_id,null);data.push({...record,owner_id:'a',id:'d'})}
})}
const args=[db,'a',x=>x]
const docs=await ownDocuments(...args)
assert.deepEqual(docs.map(x=>x.id),['c'])
const copy={format:'Familio-1.2',documentOwner:'a',documents:docs}
await assert.rejects(recoverDocuments(db,'b',x=>x,copy))
assert.equal(await recoverDocuments(...args,copy),0)
data.pop()
assert.equal(await recoverDocuments(...args,copy),1)
assert.equal(await recoverDocuments(...args,copy),0)
assert.equal(data.length,2)
console.log('Kontentrennung, private Wiederherstellung und Dubletten OK')
