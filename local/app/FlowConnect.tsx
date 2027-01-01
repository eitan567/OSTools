'use client'
import {useEffect,useState} from 'react'
import {tr,say} from './language'
import type {Progress} from './TaskPanel'

async function call(role:string,id='',prompt=''){
 const r=await fetch('/api/batch',{method:'POST',headers:{'x-ost':'local'},body:JSON.stringify({action:'flowControl',role,id,prompt})})
 if(!r.ok)throw Error((await r.json()).error)
 return r
}
export function FlowConnect(){
 const [code,setCode]=useState(''),[error,warn]=useState('')
 const [state,set]=useState({connected:false,account:'',stage:''})
 useEffect(()=>{
  let active=true
  async function read(){
   try{
    const s=await (await call('status')).json()
    if(active){set(s);if(s.connected)setCode('')}
   }catch{if(active)warn('Flow unavailable')}
  }
  void read()
  const interval=setInterval(read,3000)
  return ()=>{active=false;clearInterval(interval)}
 },[])
 async function pair(){
  warn('')
  try{
   const data=await (await call(state.connected?'disconnect':'pair')).json()
   setCode(data.code||'')
   if(!data.code)set({connected:false,account:'',stage:''})
   else await navigator.clipboard.writeText(data.code)
  }catch(e){warn((e as Error).message)}
 }
 return <div className="bindNotice">
 <strong>{tr(state.connected?'Chrome connected':'Google Flow Browser')}</strong> <bdi>{state.account||''}</bdi>
 <button onClick={pair} disabled={!!state.stage}>{tr(state.connected?'Disconnect Flow':'Copy pairing code')}</button>
 {code&&<input aria-label={tr("Pairing code")} dir="ltr" readOnly value={code} onFocus={e=>e.currentTarget.select()}/>}
 <small>{tr(state.connected?'Keep the paired project open. Verify your Google account in Chrome.':'Open a dedicated Flow project, then paste the code in the OSTools Chrome extension within five minutes.')}</small>
 {error&&<small role="alert">{say(error)}</small>}
 </div>
}
const states:Record<string,string>={
 ready:'Waiting for Chrome',claimed:'Filling prompt',send:'Prompt is ready · press the Send arrow in Flow',sent:'Prompt submitted',waiting:'Generating image',approval:'Confirm in Flow',editor:'Opening original',downloading:'Downloading original'
}
const reasons:Record<string,string>={
 fill:'The prompt could not be entered in Flow. Reload the Flow tab, connect again and retry.',
 unsent:'Send was not pressed in Flow. Nothing was generated.',
 changed:'A different message was sent in Flow. Check the project before retrying.',
 multiple:'Flow returned more than one image. Import the one you want manually.',
 timeout:'Flow did not finish in time. Check the project before retrying.'
}
export async function runFlow(task:Progress,prompt:string,progress:string):Promise<File>{
 for(;;){
  const result=await attempt(task,prompt,progress)
  if(result)return result
  await task.before('Flow quota reached · Resume to request this image again')
 }
}
async function attempt(task:Progress,prompt:string,progress:string){
 const {id}=await (await call('start','',prompt)).json()
 try{
  const end=Date.now()+25*60*1000
  let stage='',since=Date.now()
  while(Date.now()<end){
   const s=await (await call('status')).json()
   if(s.id!==id)throw Error('Flow disconnected')
   if(stage!==s.stage){stage=s.stage;since=Date.now()}
   if(stage==='done'){
    const bytes=await (await call('result',id)).blob()
    return new File([bytes],'Flow.png')
   }
   if(['quota','failed','blocked'].includes(stage)||Date.now()-since>(['send','waiting','approval'].includes(stage)?600000:60000)){
    const reason=stage==='quota'?'Flow quota reached':stage==='blocked'?'Check verification or draft in Flow':reasons[s.reason]||'Check Flow before retrying'
    task.pause(stage==='quota'?reason:'Google Flow stopped')
    if(stage==='quota')return null
    throw Error(reason)
   }
   await task.before((states[stage]||'Flow')+' · '+progress)
   await new Promise(r=>setTimeout(r,1500))
  }
  task.pause('Flow timed out')
  throw Error('Check the Flow project. No automatic retry.')
 }finally{await call('cancel',id).catch(()=>{})}
}
