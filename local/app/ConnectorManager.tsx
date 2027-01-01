import {useState,useEffect,useRef} from 'react'
import {tr,say} from './language'
import {cliWriters,connectors,roleEnabled,pluginRoles,disabledIds,configured} from './connectors/index.mjs'

type Settings=Record<string,string>
type Call=(body:object)=>Promise<Response>
const states:Settings={needsKey:'Gemini API key required',keySaved:'Gemini API key saved',missing:'Not installed',installed:'Installed · login unknown',signedIn:'Signed in locally',signedOut:'Sign-in required',unavailable:'Status unavailable',started:'Complete sign-in in the terminal, then refresh',verified:'Test request passed',unexpected:'Unexpected test response'}
export type CliCatalog={models:string[],labels:Settings,noVision:string[]}
export function ConnectorManager({settings,keysSet,active,change,call,method,model,onModels}:{settings:Settings,keysSet:string[],active:string[],change:(key:string,value:string)=>void,call:Call,method:string,model:string,onModels:(catalog:CliCatalog)=>void}){
 const writer=method
 const revision=useRef(0)
 const off:string[]=disabledIds(settings)
 const grants:Record<string,string[]>=pluginRoles(settings)
 const assigned:Settings={vision:active[0],image:active[1]==='Auto'?active[0]:active[1],plan:active[2]==='Use vision provider'?active[0]:active[2]}
 const [account,updateAccount]=useState<{models:string[],quotas:{group:string,period:string,amount:string,reset:string}[]}>({models:[],quotas:[]})
 const [status,setStatus]=useState<Settings>({})
 const [pending,setPending]=useState<Settings>({})
 const expanded=cliWriters.includes(writer)
 async function invoke(id:string,action:string){
  const ticket=++revision.current
  if(action!=='cliProbe'){
   updateAccount({models:[],quotas:[]})
   onModels({models:[],labels:{},noVision:[]})
  }
  setPending(old=>({...old,[id]:action}))
  try{
   const result=await (await call({action,provider:id,model:action==='cliProbe'&&id===writer?model:''})).json()
   if(ticket!==revision.current)return
   if(action==='cliCheck'){
    onModels({models:result.models||[],labels:result.labels||{},noVision:result.noVision||[]})
    updateAccount({models:result.models||[],quotas:result.quotas||[]})
   }
   setStatus(old=>({...old,[id]:result.status}))
  }catch(e){setStatus(old=>({...old,[id]:(e as Error).message}))}
  finally{setPending(old=>({...old,[id]:''}))}
 }
 useEffect(()=>{
  if(expanded&&!off.includes(method))void invoke(method,'cliCheck')
  return ()=>{revision.current++}
 },[expanded,method,off.includes(method),keysSet.includes('GEMINI_API_KEY')])
 useEffect(()=>{setStatus(old=>Object.fromEntries(Object.entries(old).filter(([,s])=>s!=='verified')))},[writer,model])
 return <div className="connectorManager">
 {expanded&&<>
 <p>{tr('CLI tests use sample data and may consume quota. Supported tasks depend on the selected model and account.')}</p>
 <div className="connectorGrid">{[method].map(id=>{
  const state=status[id],disabled=off.includes(id)
  return <div className="connector" key={id}>
  <strong dir="ltr">{id}</strong><small role="status">{disabled?tr('Disabled'):pending[id]?'…':say(states[state]||state||'Refresh status')}</small>
  {id==='Gemini CLI'&&!disabled&&<><small>{tr('API key only. Personal Google sign-in moved to Antigravity CLI. API billing may apply.')}</small></>}
  {id==='Antigravity CLI'&&!disabled&&<>
   {account.quotas.map(q=><small key={q.group+q.period}><bdi dir="ltr">{q.group}</bdi> · {tr(q.period)} <bdi dir="ltr">{q.amount}</bdi> · {tr('Resets')} <bdi>{new Date(q.reset).toLocaleString(settings.language==='he'?'he-IL':'en-US')}</bdi></small>)}
   {state==='signedIn'&&!account.quotas.length&&<small>{tr('Quota unavailable')}</small>}
  </>}
  {!disabled&&account.models.length>0&&<small>{account.models.length} {tr('Catalog models · access may vary')}{id==='Gemini CLI'?' · Gemini API':''}</small>}
  {!disabled&&!pending[id]&&!account.models.length&&['signedIn','installed','keySaved'].includes(state)&&<small>{tr('No catalog returned. Use the CLI default or enter a model ID.')}</small>}
  <div>
   <button disabled={disabled||!!pending[id]} onClick={()=>invoke(id,'cliCheck')}>{tr('Refresh status')}</button>
   {id!=='Gemini CLI'&&<button disabled={disabled||!!pending[id]||state==='missing'} onClick={()=>invoke(id,'cliLogin')}>{tr('Sign in')}</button>}
   <button disabled={disabled||!!pending[id]||state==='missing'||!roleEnabled(id,'plan',settings)||id==='Gemini CLI'&&!keysSet.includes('GEMINI_API_KEY')} onClick={()=>invoke(id,'cliProbe')}>{tr('Test text')}</button>
  </div></div>
 })}</div></>}
 <details><summary>{tr('Connection permissions')}</summary>
 <div className="connectorGrid">{connectors.filter(c=>c.id===method).map(c=>{
  const id=c.id,enabled=!off.includes(id)
  return <div className="connector plugin" key={id}>
  <label><input type="checkbox" disabled={enabled&&active.includes(id)} checked={enabled} onChange={()=>change('disabledConnectors',JSON.stringify(enabled?[...off,id]:off.filter(x=>x!==id)))}/><bdi>{c.label}</bdi></label>
  {c.roles.map((r:string)=>{
   const list:string[]=grants[id]||c.roles
   const used=assigned[r]===id||r==='image'&&id===active[3]||r===(expanded?'metadata':'vision')&&id===active[4]
   return <label key={r}><input type="checkbox" checked={enabled&&list.includes(r)} disabled={!enabled||used&&list.includes(r)}
    onChange={e=>change('pluginRoles',JSON.stringify({...grants,[id]:e.target.checked?[...list,r]:list.filter(x=>x!==r)}))}/>
    {tr(r==='image'?'Image generation':r==='plan'?'Prompts':r==='metadata'?'Metadata':expanded?'Image recognition':'Vision & metadata')}{used&&<small> · {tr('Assigned')}</small>}</label>
  })}
  <small>{!enabled?tr('Disabled'):active.includes(id)?tr('Assigned'):c.protocol==='cli'?'CLI':configured(id,settings,keysSet)?tr('Configured'):tr('Not configured')}</small>
  </div>
 })}</div></details></div>
}
