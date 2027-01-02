// Auf Touchgeräten erst nach dem Halten bzw. einer horizontalen Bewegung
// das native Scrollen unterbrechen. Ein früher vertikaler Wisch bleibt frei.
export function setupGestures(deck,moveCard,moveBaby){
 const babyBody=document.getElementById('babyBody'),order=document.getElementById('babyOrder38')
 const draggable='#dashBlocks > div, #babyBody [data-baby-view], #babyOrder38 [data-baby-key]'
 let state,blockClick
 function finish(commit=false){
  if(!state)return
  const s=state
  state=null
  clearTimeout(s.timer)
  cancelAnimationFrame(s.frame)
  s.card?.classList.remove('held37')
  s.target?.classList.remove('before37','after37')
  s.row?.classList.remove('swiping37')
  s.row?.style.removeProperty('--dx37')
  if(!s.mode)return
  blockClick={until:performance.now()+500,x:s.x,y:s.y}
  if(!commit)return
  if(s.mode==='drag'){
   if(!s.card.isConnected||!s.target?.isConnected)return
   if(s.grid)moveBaby(s.card.dataset.babyView,s.target.dataset.babyView,true)
   else if(s.handle)moveBaby(s.card.dataset.babyKey,s.target.dataset.babyKey,false)
   else moveCard(s.card,s.target,s.after)
  }else if(s.row.isConnected&&Math.abs(s.x-s.left)>=70){
   const action=s.x>s.left?s.row.querySelector('.tick'):s.row.lastElementChild
   action.click()
  }
 }
 function locate(){
  const s=state
  const target=document.elementFromPoint(s.x,s.y)?.closest(draggable)
  s.target?.classList.remove('before37','after37')
  s.target=null
  if(!target||target===s.card||target.parentElement!==s.card.parentElement)return
  const rect=target.getBoundingClientRect()
  s.target=target
  // Auf dem Baby-Raster ersetzt die gezogene Kachel das Ziel an dessen Position.
  if(s.grid||s.handle)s.after=!!(s.card.compareDocumentPosition(target)&Node.DOCUMENT_POSITION_FOLLOWING)
  else s.after=target.classList.contains('half36')?s.x>rect.left+rect.width/2:s.y>rect.top+rect.height/2
  target.classList.add(s.after?'after37':'before37')
 }
 function scroll(){
  if(!state)return
  const y=state.y
  const panel=state.handle?order.closest('dialog'):null
  const bounds=panel?.getBoundingClientRect()
  const step=y<(bounds?.top||0)+90?-8:y>(bounds?.bottom||innerHeight)-(panel?50:115)?8:0
  if(step&&state.moved){(panel||window).scrollBy(0,step);locate()}
  state.frame=requestAnimationFrame(scroll)
 }
 function start(e,p){
  finish()
  blockClick=null
  if(!p||e.target.closest('input,textarea,select,[contenteditable],a'))return
  const card=e.target.closest(draggable)
  const handle=e.target.closest('.babyGrip')
  if(card?.dataset.babyKey&&!handle)return
  const row=e.target.closest('.lineItem')
  const editable=row?.querySelector('.tick:enabled')&&row.lastElementChild.matches('button')
  if(!card&&!editable)return
  const s=state={card,handle,grid:!!card?.dataset.babyView,row:editable?row:null,left:p.clientX,top:p.clientY,x:p.clientX,y:p.clientY}
  function hold(){
   s.mode='drag'
   card.classList.add('held37')
   s.frame=requestAnimationFrame(scroll)
  }
  if(handle)hold()
  else if(card)s.timer=setTimeout(hold,450)
 }
 function move(e,p){
  if(!state)return
  if(!p||!e.cancelable)return finish()
  const s=state
  s.x=p.clientX;s.y=p.clientY
  const dx=s.x-s.left,dy=s.y-s.top
  if(!s.mode){
   if(Math.hypot(dx,dy)<9)return
   clearTimeout(s.timer)
   if(!s.row||Math.abs(dx)<1.6*Math.abs(dy)||s.left<24||s.left>innerWidth-24)return finish()
   s.mode='swipe'
   s.row.classList.add('swiping37')
  }
  e.preventDefault()
  if(s.mode==='drag'){s.moved=true;locate()}
  else s.row.style.setProperty('--dx37',Math.max(-80,Math.min(80,dx))+'px')
 }
 document.addEventListener('touchstart',e=>start(e,e.touches.length===1?e.touches[0]:null),{passive:true})
 for(const area of [deck,babyBody,order,document.getElementById('tasks'),document.getElementById('shop')]){
  area.addEventListener('touchmove',e=>move(e,e.touches.length===1?e.touches[0]:null),{passive:false})
 }
 document.addEventListener('touchend',e=>{
  if(state?.mode&&e.cancelable)e.preventDefault()
  finish(true)
 },{passive:false})
 document.addEventListener('touchcancel',()=>finish())
 document.addEventListener('mousedown',e=>{if(e.button===0)start(e,e)})
 document.addEventListener('mousemove',e=>{if(e.buttons===1)move(e,e)})
 document.addEventListener('mouseup',()=>finish(true))
 document.addEventListener('click',e=>{
  if(!blockClick||!e.isTrusted||!e.detail||performance.now()>blockClick.until)return
  if(Math.hypot(e.clientX-blockClick.x,e.clientY-blockClick.y)<30){
   e.preventDefault();e.stopImmediatePropagation()
  }
 },true)
 for(const area of [deck,babyBody,order])area.addEventListener('contextmenu',e=>{if(state?.card)e.preventDefault()})
 window.addEventListener('blur',()=>finish())
 document.addEventListener('keydown',e=>{if(e.key==='Escape')finish()})
}
