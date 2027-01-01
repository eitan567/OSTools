import test from 'node:test'
import assert from 'node:assert/strict'
import {createBridge} from './app/flow-bridge.mjs'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'

async function pair(){
 const b=createBridge()
 const {code}=await b.control('pair','','',45678).json()
 const key=code.split('-')[1]
 function send(data,token=key,letter='a'){
  const body=JSON.stringify(data)
  return b.extension(new Request('http://127.0.0.1:45678/',{method:'POST',headers:{origin:'chrome-extension://'+letter.repeat(32),'x-flow-token':token,'content-length':String(body.length)},body}))
 }
 const {secret}=await (await send({action:'pair'})).json()
 assert(secret&&secret!==key)
 return {b,send,secret}
}
test('Flow pairing rotates credentials, isolates origin and delivers a job once',async()=>{
 {
  const {b,send,secret}=await pair()
  const {id}=await b.control('start','','test').json()
  await send({action:'poll'},secret)
  for(let i=0;i<2;i++)assert.equal((await send({action:'stage',id,stage:'send'},secret)).status,200)
  await send({action:'stage',id,stage:'failed',reason:'unsent'},secret)
  assert.equal((await b.control('status').json()).reason,'unsent')
 }
 const {b,send,secret}=await pair()
 assert.equal((await send({action:'poll'})).status,403)
 assert.equal((await send({action:'poll'},secret,'b')).status,403)
 const {id}=await b.control('start','','test prompt').json()
 assert(id)
 const poll=async()=> (await send({action:'poll'},secret)).json()
 assert.equal((await poll()).prompt,'test prompt')
 assert.equal((await poll()).prompt,undefined)
 assert.equal(b.control('start','','another').status,409)
 assert.equal((await send({action:'stage',id,stage:'done',ext:'jpg'},secret)).status,403)
 await send({action:'stage',id,stage:'quota'},secret)
 assert.equal((await b.control('status').json()).stage,'quota')
 b.control('cancel',id)
 assert.equal((await send({action:'stage',id,stage:'sent'},secret)).status,403)
 b.reset()
 assert.equal((await send({action:'poll'},secret)).status,403)
})
test('Flow content script waits for the user to send and ignores older results',async()=>{
 const source=readFileSync('flow-extension/flow.js','utf8').replace(/\nmonitor\(\)\s*$/,'')
 for(const scenario of ['ok','quota','draft','multiple','unsent','edited','stopped']){
  const events=[],reasons=[],box={innerText:scenario==='draft'?'existing':'',isConnected:true,focus(){}}
  let clock=0
  const img={naturalWidth:512,complete:true,click(){events.push('editor clicked')}}
  const reply={innerText:scenario==='quota'?'daily limit reached':'Here',matches:()=>false,querySelectorAll:()=>scenario==='quota'?[]:scenario==='multiple'?[img,img]:[img]}
  const rows=[reply].map(r=>({...r,innerText:'older response'}))
  const go={isConnected:true,style:{},click(){events.push('scripted send')}}
  const userSends=text=>{box.innerText='';rows.push({innerText:text,matches:s=>s==='.user-row'},reply)}
  const control=name=>({innerText:name,getAttribute:()=>'',click(){events.push(name)}})
  const document={
   querySelector:s=>s.includes('ProseMirror')?box:s.includes('generate-icon')?go:null,
   querySelectorAll:s=>s.includes('message-row')?rows:s.includes('haspopup')?[control('הורדת מדיה')]:s.includes('menuitem')?[control('הגודל המקורי (1K)')]:[],
   createRange:()=>({selectNodeContents(){}}),execCommand:(name,_,text)=>{box.innerText=name==='delete'?'':text;return true}
  }
  await vm.runInNewContext(source+'\nrun({id:"job",prompt:"test"})',{document,Date:{now:()=>clock+=1000},setTimeout:fn=>fn(),getSelection:()=>({removeAllRanges(){},addRange(){}}),chrome:{runtime:{onMessage:{addListener(){}},sendMessage:m=>{
   if(scenario==='stopped'&&events.includes('send'))return {error:'Inactive job'}
   if(m.stage==='send'&&!events.includes('send')&&!['unsent','stopped'].includes(scenario))userSends(scenario==='edited'?'other':'test')
   if(events.at(-1)!==m.stage)events.push(m.stage)
   if(m.reason)reasons.push(m.reason)
   return {ok:true}
  }}}})
  assert(!events.includes('scripted send'))
  assert.equal(events.includes('send'),scenario!=='draft')
  assert.equal(events.includes('sent'),['ok','quota','multiple'].includes(scenario))
  assert.equal(reasons[0],({multiple:'multiple',unsent:'unsent',edited:'changed'})[scenario])
  assert.equal(box.innerText,scenario==='draft'?'existing':'')
  assert.equal(events.at(-1),({ok:'הגודל המקורי (1K)',quota:'quota',draft:'blocked',multiple:'failed',unsent:'failed',edited:'failed',stopped:'send'})[scenario])
 }
})
