// Only the visible Flow agent UI is used. Each job sends a single request.
const one=(selector,root=document)=>root.querySelector(selector)
const all=(selector,root=document)=>Array.from(root.querySelectorAll(selector))
const editor=()=>one('flow-agent-panel .ProseMirror[contenteditable=true]')
const submit=()=>one('flow-agent-panel flow-generate-icon-button button')
const account=()=>all('header [aria-label*="@"], button[aria-label*="@"], button[title*="@"], button img[alt*="@"]').map(el=>(el.getAttribute('aria-label')||el.title||el.alt||'').match(/[\w.+-]+@[\w.-]+/)?.[0]).find(Boolean)||''
const pause=ms=>new Promise(r=>setTimeout(r,ms))
const msg=async data=>{
 const res=await chrome.runtime.sendMessage(data)
 if(!res||res.error)throw Error('Bridge unavailable')
 return res
}
chrome.runtime.onMessage.addListener((m,_,respond)=>{
 if(m.action==='identify')respond({url:location.href,ready:!!editor()&&!!submit(),account:account()})
})
const normalize=s=>s.replace(/\s+/g,' ').trim()
const rows=()=>all('flow-agent-panel .messages-list .message-row')
const label=el=>el.getAttribute('aria-label')||el.innerText||''
async function waitFor(find,timeout=15000){
 const end=Date.now()+timeout
 do{const el=find();if(el)return el;await pause(350)}while(Date.now()<end)
 throw Error('Control unavailable')
}
async function run({id,prompt}){
 const stage=async stage=>{
  if(!(await msg({action:'stage',id,stage})).ok)throw Error('Job ended')
 }
 try{
  const box=editor()
  if(!box||!submit()||normalize(box.innerText)||one('flow-agent-panel .prompt-box-body flow-image-ingredient-chip'))return await stage('blocked')
  const before=new Set(rows())
  box.focus()
  const range=document.createRange()
  range.selectNodeContents(box)
  const sel=getSelection()
  sel.removeAllRanges();sel.addRange(range)
  if(!document.execCommand('insertText',false,prompt))throw Error('Cannot fill prompt')
  const go=await waitFor(()=>submit()&&!submit().disabled&&submit())
  await stage('sent')
  if(!go.isConnected||normalize(box.innerText)!==normalize(prompt))throw Error('Draft changed')
  go.click()
  let current='sent'
  const end=Date.now()+10*60*1000
  while(Date.now()<end){
   await pause(1500)
   const list=rows()
   const index=list.findIndex(el=>!before.has(el)&&normalize(el.innerText).includes(normalize(prompt)))
   if(index<0)continue
   const reply=list.slice(index+1)
   if(reply.some(el=>before.has(el)||el.matches('.user-row')))throw Error('Conversation changed')
   const text=reply.map(el=>el.innerText).join(' ')
   const results=reply.flatMap(el=>all('flow-a2ui-image-option img.image-thumbnail',el))
   if(results.length>1)throw Error('Ambiguous results')
   if(results.length===1&&results[0].naturalWidth&&results[0].complete){
    await stage('editor')
    results[0].click()
    const menu=await waitFor(()=>all('button[aria-haspopup="menu"]').find(el=>/^(הורדת מדיה|download media)$/i.test(label(el))))
    menu.click()
    const original=await waitFor(()=>all('[role=menuitem]').find(el=>/הגודל המקורי|original (size|resolution)/i.test(el.innerText)&&!el.disabled&&el.getAttribute('aria-disabled')!=='true'))
    await stage('downloading')
    original.click()
    await pause(900)
    const back=all('button').find(el=>/כפתור חזרה לדף הקודם|back to (the )?previous page|^go back$/i.test(label(el)))
    if(back)back.click()
    return
   }
   if(/daily limit|quota|out of credits|not enough credits|rate limit|מכסה|המגבלה היומית|אין מספיק קרדיטים/i.test(text))return await stage('quota')
   if(/captcha|verify you|unusual activity|not allowed|פעילות חריגה|אימות זהות/i.test(text))return await stage('blocked')
   const next=/confirm|proceed|אישור|לאשר/i.test(text)?'approval':'waiting'
   if(next!==current){await stage(next);current=next}
  }
  throw Error('Generation timeout')
 }catch{await stage('failed').catch(()=>{})}
}
async function monitor(){
 while(chrome.runtime?.id){
  try{
   if(editor()&&submit()){
    const job=await msg({action:'poll',account:account()})
    if(job.prompt)await run(job)
   }
  }catch{}
  await pause(2500)
 }
}
monitor()
