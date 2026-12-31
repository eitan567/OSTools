import {useState,useEffect} from 'react'
import {tr} from './language'
import {cliWriters,connectors,roleEnabled,pluginRoles,disabledIds,configured} from './connectors/index.mjs'

type Settings=Record<string,string>
type Call=(body:object)=>Promise<Response>
const states:Settings={needsKey:'Gemini API key required',keySaved:'Gemini API key saved',missing:'Not installed',installed:'Installed · login unknown',signedIn:'Signed in locally',signedOut:'Sign-in required',unavailable:'Status unavailable',started:'Complete sign-in in the terminal, then refresh',verified:'Test request passed',unexpected:'Unexpected test response'}
export function ConnectorManager({settings,keysSet,active,change,call,writer,choose,model,picker,keyField}:{picker:(models:string[])=>React.ReactNode,keyField:React.ReactNode,settings:Settings,keysSet:string[],active:string[],change:(key:string,value:string)=>void,call:Call,writer:string,choose:(id:string)=>void,model:string}){
 const off:string[]=disabledIds(settings)
 const grants:Record<string,string[]>=pluginRoles(settings)
 const assigned:Settings={vision:active[0],image:active[1]==='Auto'?active[0]:active[1],plan:active[2]==='Use vision provider'?active[0]:active[2]}
 const [account,updateAccount]=useState<{models:string[],quotas:{group:string,period:string,amount:string,reset:string}[]}>({models:[],quotas:[]})
 const [status,setStatus]=useState<Settings>({})
 const [pending,setPending]=useState<Settings>({})
 const [expanded,expand]=useState(cliWriters.includes(writer))
 async function invoke(id:string,action:string){
  if(id==='Antigravity CLI'&&action!=='cliProbe')updateAccount({models:[],quotas:[]})
  setPending(old=>({...old,[id]:action}))
  try{
   const result=await (await call({action,provider:id,model:action==='cliProbe'&&id===writer?model:''})).json()
   if(id==='Antigravity CLI'&&result.status==='signedIn')updateAccount({models:result.models||[],quotas:result.quotas||[]})
   setStatus(old=>({...old,[id]:result.status}))
  }catch(e){setStatus(old=>({...old,[id]:(e as Error).message}))}
  finally{setPending(old=>({...old,[id]:''}))}
 }
 useEffect(()=>{
  if(expanded)for(const id of cliWriters)if(roleEnabled(id,'plan',settings))void invoke(id,'cliCheck')
 },[expanded])
 useEffect(()=>{setStatus(old=>Object.fromEntries(Object.entries(old).filter(([,s])=>s!=='verified')))},[writer,model])
 return <div className="connectorManager">
 <details open={expanded} onToggle={e=>expand(e.currentTarget.open)}>
 <summary>{tr('CLI connections')} · <bdi>{tr(writer)}</bdi></summary>
 <p>{tr('Prompt planning only. Sign in using the provider window. Test sends a fixed text request and may use credits. No library images are sent.')}</p>
 <div className="connectorGrid">{cliWriters.map(id=>{
  const state=status[id],disabled=!roleEnabled(id,'plan',settings)
  return <div className="connector" key={id}>
  <strong dir="ltr">{id}</strong><small role="status">{disabled?tr('Disabled'):pending[id]?'…':tr(states[state]||state||'Refresh status')}</small>
  {id==='Gemini CLI'&&!disabled&&<><small>{tr('API key only. Personal Google sign-in moved to Antigravity CLI. API billing may apply.')}</small>{keyField}</>}
  {id==='Antigravity CLI'&&!disabled&&<>
   {account.quotas.map(q=><small key={q.group+q.period}><bdi dir="ltr">{q.group}</bdi> · {tr(q.period)} <bdi dir="ltr">{q.amount}</bdi> · {tr('Resets')} <bdi>{new Date(q.reset).toLocaleString(settings.language==='he'?'he-IL':'en-US')}</bdi></small>)}
   {state==='signedIn'&&!account.quotas.length&&<small>{tr('Quota unavailable')}</small>}
   {account.models.length>0&&<small>{account.models.length} {tr('Available models')}</small>}
   {writer===id&&account.models.length>0&&<section>{picker(account.models)}</section>}
  </>}
  <div>
   <button disabled={disabled||!!pending[id]} onClick={()=>invoke(id,'cliCheck')}>{tr('Refresh status')}</button>
   {id!=='Gemini CLI'&&<button disabled={disabled||!!pending[id]||state==='missing'} onClick={()=>invoke(id,'cliLogin')}>{tr('Sign in')}</button>}
   <button disabled={disabled||!!pending[id]||state==='missing'||id==='Gemini CLI'&&!keysSet.includes('GEMINI_API_KEY')} onClick={()=>invoke(id,'cliProbe')}>{tr('Test CLI')}</button>
   <button aria-pressed={id===writer} disabled={disabled||!!pending[id]||(id!==writer&&state==='missing')} onClick={()=>choose(id===writer?'Use vision provider':id)}>{tr(id===writer?'Use vision provider':'Use for prompts')}</button>
  </div></div>
 })}</div></details>
 <details><summary>{tr('AI plugins')} · {connectors.length-off.length}/{connectors.length}</summary>
 <p>{tr('Choose permitted roles per plugin, then select the active providers below.')} {tr('Disabling preserves saved keys. Change assigned roles before disabling a connector.')}</p>
 <div className="connectorGrid">{connectors.map(c=>{
  const id=c.id,enabled=!off.includes(id)
  return <div className="connector plugin" key={id}>
  <label><input type="checkbox" disabled={enabled&&active.includes(id)} checked={enabled} onChange={()=>change('disabledConnectors',JSON.stringify(enabled?[...off,id]:off.filter(x=>x!==id)))}/><bdi>{c.label}</bdi></label>
  {c.roles.map((r:string)=>{
   const list:string[]=grants[id]||c.roles
   const used=assigned[r]===id||r==='image'&&id===active[3]
   return <label key={r}><input type="checkbox" checked={enabled&&list.includes(r)} disabled={!enabled||used&&list.includes(r)}
    onChange={e=>change('pluginRoles',JSON.stringify({...grants,[id]:e.target.checked?[...list,r]:list.filter(x=>x!==r)}))}/>
    {tr(r==='image'?'Image generation':r==='plan'?'Prompts':'Vision & metadata')}{used&&<small> · {tr('Assigned')}</small>}</label>
  })}
  <small>{!enabled?tr('Disabled'):active.includes(id)?tr('Assigned'):c.protocol==='cli'?'CLI':configured(id,settings,keysSet)?tr('Configured'):tr('Not configured')}</small>
  </div>
 })}</div></details></div>
}
