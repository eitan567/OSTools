// Only the desktop supervisor serves this script. Window permissions are scoped
// to the library webview and its exact loopback origin in src-tauri/src/main.rs.
;(() => {
 if(document.getElementById('ost-caption'))return
 const stylesheet=document.createElement('link')
 stylesheet.rel='stylesheet'
 stylesheet.href='/_desktop/frame.css'
 document.head.appendChild(stylesheet)
 const current=window.__TAURI__.window.getCurrentWindow()
 const controls=document.createElement('div')
 controls.id='ost-caption'
 controls.setAttribute('role','group')
 controls.setAttribute('aria-label','Window controls')
 const login=document.createElement('div')
 login.id='ost-login-title'
 login.setAttribute('data-tauri-drag-region','')
 document.body.append(login,controls)
 function setLabel(button,title,code){
  if(button.getAttribute("aria-label")===title)return
  button.setAttribute('aria-label',title)
  button.textContent=String.fromCharCode(code)
 }
 let hot,timer
 function highlight(next){
  clearTimeout(timer)
  if(next===hot)return
  hot?.removeAttribute('data-hot')
  hot=next
  hot?.setAttribute('data-hot','')
 }
 function track(event){highlight(event.target.closest('button'))}
 controls.addEventListener('pointerover',track)
 controls.addEventListener('pointermove',track)
 controls.addEventListener('pointerleave',()=>{timer=setTimeout(()=>highlight(null),45)})
 window.addEventListener('blur',()=>highlight(null))
 function control(title,code,run){
  const button=document.createElement('button')
  button.type='button'
  setLabel(button,title,code)
  button.onclick=run
  controls.appendChild(button)
  return button
 }
 control('Minimize',0xe921,()=>current.minimize())
 const maximize=control('Maximize',0xe922,async()=>{await current.toggleMaximize();sync()})
 control('Close window',0xe8bb,()=>current.close())
 async function sync(){
  const full=await current.isMaximized()
  setLabel(maximize,full?'Restore':'Maximize',full?0xe923:0xe922)
 }
 window.addEventListener('resize',sync)
 sync()
 // Next.js swaps the splash, sign-in and workspace without reloading the document.
 let previous
 function attach(){
  const bar=document.querySelector('#startup .st-head,.desk .titlebar')
  if(bar&&bar!==previous){
   bar.setAttribute('data-tauri-drag-region','')
   previous=bar
  }
 }
 attach()
 new MutationObserver(attach).observe(document.body,{childList:true,subtree:true})
})()
