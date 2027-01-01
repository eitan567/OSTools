'use client'
import {useEffect,useState} from 'react'
import {tr,say} from './language'
type Send=(body:object)=>Promise<Response>
export const shopsChanged='ostools-etsy-shops'
export function EtsyConnect({request,prepare,disabled,label,list}:{list?:boolean,request:Send,prepare?:()=>Promise<void>,disabled?:boolean,label:string}){
 const [link,setLink]=useState(''),[phase,setPhase]=useState<''|'auto'|'paste'>('')
 const [pasted,paste]=useState(''),[message,note]=useState(''),[busy,wait]=useState(false)
 const connected=(name:string)=>{setPhase('');setLink('');paste('');note('Connected '+name);dispatchEvent(new Event(shopsChanged))}
 const [shops,setShops]=useState<{id:string,name:string}[]>([])
 useEffect(()=>{
  if(!list)return
  const load=()=>{request({action:'shops'}).then(r=>r.json()).then(setShops).catch(()=>{})}
  load();addEventListener(shopsChanged,load)
  return ()=>removeEventListener(shopsChanged,load)
 },[])
 // A wait that began before this screen was opened continues here.
 useEffect(()=>{request({action:'etsyStatus'}).then(r=>r.json()).then(s=>{if(s.state==='waiting')setPhase('auto')}).catch(()=>{})},[])
 useEffect(()=>{
  if(phase!=='auto')return
  let live=true
  const timer=setInterval(async()=>{
   try{
    const s=await (await request({action:'etsyStatus'})).json()
    if(!live||['waiting','finishing'].includes(s.state))return
    live=false
    if(s.state==='done')connected(s.name)
    else{setPhase('');setLink('');note(s.error||'')}
   }catch(e){if(live)note((e as Error).message)}
  },1500)
  return ()=>{live=false;clearInterval(timer)}
 },[phase])
 const good=message.startsWith('Connected ')
 async function run(work:()=>Promise<void>){
  wait(true);note('')
  try{await work()}catch(e){note((e as Error).message)}finally{wait(false)}
 }
 const start=()=>run(async()=>{
  await prepare?.()
  const data=await (await request({action:'connectEtsy'})).json()
  setLink(data.url);setPhase(data.automatic?'auto':'paste')
 })
 const complete=(value:string)=>run(async()=>{
  connected((await (await request({action:'finishEtsy',callback:value.trim()})).json()).name)
 })
 return <div className="etsyConnect">
 {shops.map(s=><div key={s.id} className="good">✓ <bdi>{s.name}</bdi></div>)}
 {!phase?<button type="button" className="primary" disabled={disabled||busy} onClick={start}>{tr(shops.length?'Connect another shop':label)}</button>:<>
 <strong aria-live="polite">{tr(phase==='auto'?'Waiting for your approval on Etsy…':'Approve on Etsy, then paste the address of the page that opens')}</strong>
 <small>{tr(phase==='auto'?'Press Allow access in the browser. The shop connects here by itself.':'The page itself may be empty or show an error. Only its address matters. It works once, for ten minutes.')}</small>
 {phase==='paste'&&<input autoFocus dir="ltr" aria-label={tr('Paste full redirected URL')} placeholder={tr('Paste full redirected URL')} value={pasted} disabled={busy} onChange={e=>{const v=e.target.value;paste(v);if(/[?&]code=/.test(v)&&/[?&]state=/.test(v))void complete(v)}}/>}
 {link&&<details><summary>{tr('The browser did not open, or a different Etsy account is needed')}</summary>
 <a href={link} target="_blank" rel="noreferrer">{tr('Authorize on Etsy ↗')}</a>
 <input readOnly dir="ltr" aria-label={tr('Authorization link to copy')} value={link} onFocus={e=>e.target.select()}/></details>}
 <button type="button" disabled={busy} onClick={()=>run(async()=>{await request({action:'etsyCancel'});setPhase('');setLink('');paste('')})}>{tr('Cancel')}</button></>}
 {message&&<small role={good?undefined:'alert'} className={good?'good':''} aria-live="polite">{good?'✓ ':''}{say(message)}</small>}
 </div>
}
