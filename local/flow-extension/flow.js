// Only the visible Flow agent UI is used. Each job fills a single request.
// Flow accepts submissions from a person only, so the user presses Send. Never simulate that click.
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
const stop=reason=>Object.assign(Error(reason),{reason})
function select(box){
 box.focus()
 const range=document.createRange()
 range.selectNodeContents(box)
 const sel=getSelection()
 sel.removeAllRanges();sel.addRange(range)
}
async function run({id,prompt}){
 let beat=0,draft=null,mark=null
 const stage=async(stage,reason)=>{
  beat=Date.now()
  if(!(await msg({action:'stage',id,stage,reason})).ok)throw Error('Job ended')
 }
 // Repeating the stage keeps the link alive and notices when the job was stopped in OSTools.
 const alive=async current=>{if(Date.now()-beat>5000)await stage(current)}
 try{
  const box=editor()
  if(!box||!submit()||normalize(box.innerText)||one('flow-agent-panel .prompt-box-body flow-image-ingredient-chip'))return await stage('blocked')
  const before=new Set(rows())
  select(box)
  if(!document.execCommand('insertText',false,prompt))throw stop('fill')
  draft=box
  mark=await waitFor(()=>submit()&&!submit().disabled&&submit()).catch(()=>{throw stop('fill')})
  if(normalize(box.innerText)!==normalize(prompt))throw stop('fill')
  await stage('send')
  mark.style.outline='3px solid #ffb300'
  const mine=el=>!before.has(el)&&normalize(el.innerText).includes(normalize(prompt))
  const limit=Date.now()+9*60*1000
  while(!rows().some(mine)){
   if(rows().some(el=>!before.has(el)&&el.matches('.user-row')))throw stop('changed')
   if(Date.now()>limit)throw stop('unsent')
   await pause(1000)
   await alive('send')
  }
  draft=null
  mark.style.outline=''
  await stage('sent')
  let current='sent'
  const end=Date.now()+10*60*1000
  while(Date.now()<end){
   await pause(1500)
   await alive(current)
   const list=rows()
   const index=list.findIndex(mine)
   if(index<0)continue
   const reply=list.slice(index+1)
   if(reply.some(el=>before.has(el)||el.matches('.user-row')))throw stop('changed')
   const text=reply.map(el=>el.innerText).join(' ')
   const results=reply.flatMap(el=>all('flow-a2ui-image-option img.image-thumbnail',el))
   if(results.length>1)throw stop('multiple')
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
  throw stop('timeout')
 }catch(e){
  // Leave no unsent prompt behind, unless the user has edited it.
  if(draft?.isConnected&&normalize(draft.innerText)===normalize(prompt)){select(draft);document.execCommand('delete')}
  await stage('failed',e.reason).catch(()=>{})
 }finally{if(mark)mark.style.outline=''}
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
