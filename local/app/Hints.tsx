import {useEffect} from 'react'

// Use one floating hint for mouse, keyboard and touch. No per-thumbnail listeners.
export function Hints(){
 useEffect(()=>{
  const tip=document.createElement('div')
  tip.className='ostHint'
  tip.id='ost-hint'
  tip.setAttribute('role','tooltip')
  tip.hidden=true
  document.body.append(tip)
  let anchor:HTMLElement|null=null,timer=0
  function hide(){
   clearTimeout(timer)
   anchor?.removeAttribute('aria-describedby')
   tip.hidden=true
   anchor=null
  }
  function show(el:HTMLElement){
   if(anchor===el)return
   hide()
   anchor=el
   timer=window.setTimeout(()=>{
    if(!el.isConnected)return hide()
    const text=el.dataset.tip
    if(!text)return
    tip.replaceChildren(...text.split('\n').map(line=>{
     const div=document.createElement('div')
     div.dir='auto'
     div.textContent=line
     return div
    }))
    el.setAttribute('aria-describedby',tip.id)
    tip.hidden=false
    const r=el.getBoundingClientRect()
    const x=Math.min(innerWidth-tip.offsetWidth-8,Math.max(8,r.left+r.width/2-tip.offsetWidth/2))
    const y=r.bottom+tip.offsetHeight+12<innerHeight?r.bottom+7:Math.max(8,r.top-tip.offsetHeight-7)
    tip.style.left=x+'px';tip.style.top=y+'px'
   },el.classList.contains('creationInfo')?90:350)
  }
  function track(e:Event){
   const el=e.target instanceof Element?e.target.closest<HTMLElement>('[data-tip]'):null
   if(el)show(el);else hide()
  }
  function escape(e:KeyboardEvent){if(e.key==='Escape')hide()}
  function leave(e:PointerEvent){if(!e.relatedTarget)hide()}
  function press(e:Event){
   if(e.target instanceof Element&&e.target.closest('.creationInfo'))track(e)
   else hide()
  }
  document.addEventListener('pointerover',track)
  document.addEventListener('pointerout',leave)
  document.addEventListener('focusin',track)
  document.addEventListener('focusout',hide)
  document.addEventListener('pointerdown',press)
  document.addEventListener('keydown',escape)
  window.addEventListener('scroll',hide,true)
  window.addEventListener('resize',hide)
  window.addEventListener('blur',hide)
  return ()=>{
   hide();tip.remove()
   document.removeEventListener('pointerover',track)
   document.removeEventListener('pointerout',leave)
   document.removeEventListener('focusin',track)
   document.removeEventListener('focusout',hide)
   document.removeEventListener('pointerdown',press)
   document.removeEventListener('keydown',escape)
   window.removeEventListener('scroll',hide,true)
   window.removeEventListener('resize',hide)
   window.removeEventListener('blur',hide)
  }
 },[])
 return null
}
