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
test('Flow content script submits one job and ignores older results',async()=>{
 const source=readFileSync('flow-extension/flow.js','utf8').replace(/\nmonitor\(\)\s*$/,'')
 for(const scenario of ['ok','quota','draft','multiple']){
  const events=[],box={innerText:scenario==='draft'?'existing':'',focus(){}}
  const img={naturalWidth:512,complete:true,click(){events.push('editor clicked')}}
  const reply={innerText:scenario==='quota'?'daily limit reached':'Here',matches:()=>false,querySelectorAll:()=>scenario==='quota'?[]:scenario==='multiple'?[img,img]:[img]}
  const rows=[reply].map(r=>({...r,innerText:'older response'}))
  const go={isConnected:true,click(){events.push('submit');rows.push({innerText:'test'},reply)}}
  const control=name=>({innerText:name,getAttribute:()=>'',click(){events.push(name)}})
  const document={
   querySelector:s=>s.includes('ProseMirror')?box:s.includes('generate-icon')?go:null,
   querySelectorAll:s=>s.includes('message-row')?rows:s.includes('haspopup')?[control('הורדת מדיה')]:s.includes('menuitem')?[control('הגודל המקורי (1K)')]:[],
   createRange:()=>({selectNodeContents(){}}),execCommand:(_,__,text)=>{box.innerText=text;return true}
  }
  await vm.runInNewContext(source+'\nrun({id:"job",prompt:"test"})',{document,setTimeout:fn=>fn(),getSelection:()=>({removeAllRanges(){},addRange(){}}),chrome:{runtime:{onMessage:{addListener(){}},sendMessage:m=>{events.push(m.stage);return {ok:true}}}}})
  assert.equal(events.filter(e=>e==='submit').length,scenario==='draft'?0:1)
  assert.equal(events.at(-1),({ok:'הגודל המקורי (1K)',quota:'quota',draft:'blocked',multiple:'failed'})[scenario])
 }
})
