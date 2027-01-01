// Auf Touchgeräten erst nach dem Halten bzw. einer horizontalen Bewegung
// das native Scrollen unterbrechen. Ein früher vertikaler Wisch bleibt frei.
export function setupGestures(deck,moveCard){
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
   if(s.card.isConnected&&s.target?.isConnected)moveCard(s.card,s.target,s.after)
  }else if(s.row.isConnected&&Math.abs(s.x-s.left)>=70){
   const action=s.x>s.left?s.row.querySelector('.tick'):s.row.lastElementChild
   action.click()
  }
 }
 function locate(){
  const s=state
  const target=document.elementFromPoint(s.x,s.y)?.closest('#dashBlocks > div')
  s.target?.classList.remove('before37','after37')
  s.target=null
  if(!target||target===s.card)return
  const rect=target.getBoundingClientRect()
  s.target=target
  s.after=target.classList.contains('half36')?s.x>rect.left+rect.width/2:s.y>rect.top+rect.height/2
  target.classList.add(s.after?'after37':'before37')
 }
 function scroll(){
  if(!state)return
  const y=state.y
  const step=y<82?-8:y>innerHeight-115?8:0
  if(step&&state.moved){window.scrollBy(0,step);locate()}
  state.frame=requestAnimationFrame(scroll)
 }
 function start(e,p){
  finish()
  blockClick=null
  if(!p||e.target.closest('input,textarea,select,[contenteditable],a'))return
  const card=e.target.closest('#dashBlocks > div')
  const row=e.target.closest('.lineItem')
  const editable=row?.querySelector('.tick:enabled')&&row.lastElementChild.matches('button')
  if(!card&&!editable)return
  const s=state={card,row:editable?row:null,left:p.clientX,top:p.clientY,x:p.clientX,y:p.clientY}
  if(card)s.timer=setTimeout(()=>{
   s.mode='drag'
   card.classList.add('held37')
   s.frame=requestAnimationFrame(scroll)
  },450)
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
 for(const area of [deck,document.getElementById('tasks'),document.getElementById('shop')]){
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
 deck.addEventListener('contextmenu',e=>{if(state?.card)e.preventDefault()})
 window.addEventListener('blur',()=>finish())
 document.addEventListener('keydown',e=>{if(e.key==='Escape')finish()})
}
