const store=chrome.storage.session
const get=async()=> (await store.get('link')).link
const flowUrl=url=>/^https:\/\/flow\.google\.com\/(?:u\/\d+\/)?project\/[\w-]+/.exec(url||'')?.[0]
async function send(link,data){
 const res=await fetch('http://127.0.0.1:'+link.port+'/api/batch?flowBridge=1',{
  method:'POST',headers:{'Content-Type':'application/json','x-flow-token':link.secret},
  credentials:'omit',redirect:'error',signal:AbortSignal.timeout(7000),body:JSON.stringify(data)
 })
 if(!res.ok)throw Error('Pair again in OSTools')
 return res.json()
}
async function handle(msg,sender){
 if(sender.id!==chrome.runtime.id)throw Error('Invalid origin')
 const link=await get()
 if(!sender.tab&&sender.url===chrome.runtime.getURL('popup.html')){
  if(msg.action==='status')return {connected:!!link,account:link?.account,stage:link?.stage}
  if(msg.action==='disconnect'){
   if(link)await send(link,{action:'disconnect'}).catch(()=>{})
   await store.remove('link')
   return {}
  }
  if(msg.action!=='pair'||link)throw Error('Disconnect first')
  const [tab]=await chrome.tabs.query({active:true,currentWindow:true})
  const target=await chrome.tabs.sendMessage(tab.id,{action:'identify'}).catch(()=>null)
  if(!target?.ready||!flowUrl(target.url))throw Error('Open a Flow project with agent chat visible and reload the tab.')
  const match=/^(\d{1,5})-([a-f0-9]{40})$/.exec(msg.code.trim())
  if(!match||Number(match[1])<1024||Number(match[1])>65535)throw Error('Check the pairing code')
  const s={port:match[1],secret:match[2],project:flowUrl(target.url),tab:tab.id,account:target.account,stage:'Connected'}
  s.secret=(await send(s,{action:'pair',account:s.account})).secret
  await store.set({link:s})
  return {connected:true,account:s.account}
 }
 if(!link||sender.frameId!==0||sender.tab?.id!==link.tab||flowUrl(sender.url)!==link.project)return {}
 if(msg.action==='poll'){
  if(link.account&&msg.account!==link.account)return {}
  const job=await send(link,{action:'poll'})
  if(job.prompt)await store.set({link:{...link,id:job.id,stage:'claimed',download:null}})
  else if(link.id!==job.id)await store.set({link:{...link,id:job.id,stage:'Connected',download:null}})
  return job
 }
 if(!link.id||link.id!==msg.id)throw Error('Inactive job')
 if(msg.action==='stage'){
  const ack=await send(link,{action:'stage',id:msg.id,stage:msg.stage,reason:msg.reason})
  await chrome.action.setBadgeText({tabId:link.tab,text:msg.stage==='send'?'!':''}).catch(()=>{})
  await store.set({link:{...link,stage:msg.stage,armed:msg.stage==='downloading'?Date.now():0}})
  return ack
 }
 return {}
}
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
 handle(msg,sender).then(reply,e=>reply({error:e.message}))
 return true
})
// Let Chrome handle the original download. Never access browser cookies or download history.
chrome.downloads.onDeterminingFilename.addListener((item,suggest)=>{
 get().then(async link=>{
  const ext=/\.(png|webp|jpe?g)$/i.exec(item.filename)?.[1].toLowerCase()
  if(!link?.armed||link.download||Date.now()-link.armed>30000||!ext||
     !/^https:\/\/flow\.google\.com\//.test(item.referrer||'')||
     !/^(blob:https:\/\/flow\.google\.com\/|https:\/\/(flow\.google\.com|(?:[\w-]+\.)*googleusercontent\.com|storage\.googleapis\.com|[\w-]+\.googleapis\.com)\/)/.test(item.url))return suggest()
  await store.set({link:{...link,armed:0,download:item.id,ext}})
  suggest({filename:'OSTools-Flow/'+link.id+'.'+ext,conflictAction:'uniquify'})
 }).catch(()=>suggest())
 return true
})
chrome.downloads.onChanged.addListener(async delta=>{
 if(!['complete','interrupted'].includes(delta.state?.current))return
 const link=await get()
 if(!link||link.download!==delta.id)return
 const stage=delta.state.current==='complete'?'done':'failed'
 await send(link,{action:'stage',id:link.id,stage,ext:link.ext}).catch(()=>{})
 await store.set({link:{...link,stage}})
})