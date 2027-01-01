import {useEffect,useState} from 'react'
import {tr,say} from './language'
import {upcoming} from './seasons.mjs'

type Call=(body:object)=>Promise<Response>
type Shop={name:string,id:string,currency:string}
type Metrics={listings:number,sales:number,favorites:number,reviews:number,rating:number,vacation:boolean}
type Research={summary:string,sources:{url:string,title:string}[]}
export function Welcome({locked,call,wizard,create,models,etsy,writer,model,ready,total,settings,persist,close}:{
 locked:boolean,call:Call,wizard:()=>void,create:(text:string)=>void,models:()=>void,etsy:()=>void,writer:string,model:string,ready:number,total:number,
 settings:Record<string,string>,persist:(s:Record<string,string>)=>Promise<void>,close:()=>void
}){
 const [shops,list]=useState<Shop[]|null>(null),[selected,pick]=useState('')
 const [stats,show]=useState<Metrics|null>(null),[error,warn]=useState(''),[version,refresh]=useState(0)
 const [research,setResearch]=useState<Research|null>(null),[searching,wait]=useState(false),[issue,report]=useState('')
 const dates=upcoming(new Date())
 const [topic,change]=useState(dates[0].idea)
 const [saving,save]=useState(false)
 useEffect(()=>{
  let live=true
  call({action:'shops'}).then(r=>r.json()).then((stores:Shop[])=>{if(live){list(stores);pick(stores[0]?.id||'')}}).catch(e=>{if(live)warn(e.message)})
  return ()=>{live=false}
 },[])
 useEffect(()=>{
  if(!selected)return
  let live=true
  show(null);warn('')
  call({action:'shopOverview',shopId:selected}).then(r=>r.json()).then(data=>{if(live)show(data)}).catch(e=>{if(live)warn(e.message)})
  return ()=>{live=false}
 },[selected,version])
 const canResearch=['Gemini','OpenAI','Vertex','VertexExpress'].includes(writer)&&!!model
 async function search(){
  wait(true);report('');setResearch(null)
  try{setResearch(await (await call({action:'research',destination:'market',topic,provider:writer,model})).json())}
  catch(e){report((e as Error).message)}finally{wait(false)}
 }
 return <div className="welcomeDesk">
 <div className="dashLead"><div><strong>{tr('Image library')} · {total}</strong> <small>{ready} {tr('ready')}</small></div>
 <button onClick={()=>create('')}>{tr('Create images')}</button>
 <button className="primary" onClick={wizard}>{tr('Product wizard')}</button></div>
 <div className="dashGrid">
 <div className="dashCard">
 <h3>{tr('My Etsy shops')}</h3>
 {shops?.length===0&&<><p>{tr('No connected shops yet.')}</p><button disabled={locked} onClick={etsy}>{tr('Etsy settings')}</button></>}
 {!!shops?.length&&<><div className="shopTabs">{shops.map(s=><button key={s.id} aria-pressed={s.id===selected} onClick={()=>pick(s.id)}>{s.name}</button>)}<button onClick={()=>refresh(n=>n+1)}>{tr('Refresh')}</button></div>
 {!stats&&!error&&<p>{tr('Loading shop…')}</p>}
 {stats&&<><div className="metrics">{([['Active listings',stats.listings],['Sales',stats.sales],['Shop favorites',stats.favorites],['Reviews',stats.reviews]] as const).map(([k,v])=><div key={k}><strong>{v??'—'}</strong><small>{tr(k)}</small></div>)}</div>
 <p>{tr('Rating')} {stats.rating??'—'} ★ {stats.vacation&&tr('Vacation mode')}</p></>}</>}
 {error&&<p role="alert">{say(error)}</p>}
 <a target="_blank" rel="noreferrer" href="https://www.etsy.com/messages">{tr('Open Etsy inbox')} ↗</a>
 <small>{tr('Messages open in the Etsy account signed in to your browser.')}</small>
 </div>
 <div className="dashCard"><h3>{tr('Seasonal calendar')}</h3>
 {dates.map(d=><div key={d.name} className="occasion"><div><strong>{tr(d.name)}</strong><small>{d.date.toLocaleDateString(settings.language==='he'?'he-IL':'en-US',{month:'short',day:'numeric'})} · {d.days<2?tr(d.days?'Tomorrow':'Today'):d.days+' '+tr('days away')}</small><span>{tr(d.idea)}</span></div>
 <div><button onClick={()=>{change(d.idea);setResearch(null)}} disabled={searching}>{tr('Research')}</button><button onClick={()=>create(d.idea)}>{tr('Use idea')}</button></div></div>)}</div>
 </div>
 <div className="dashCard"><h3>{tr('Product research')} · Etsy & Adobe Stock</h3>
 <div className="researchRow"><input dir="auto" aria-label={tr('Research topic')} maxLength={400} value={topic} disabled={searching} onChange={e=>{change(e.target.value);setResearch(null)}}/>
 {canResearch?<button disabled={searching||!topic.trim()} onClick={search}>{searching?tr('Searching…'):tr('Research on the web')}</button>:<button disabled={locked} onClick={models}>{tr('Configure models')}</button>}</div>
 <small>{canResearch?writer+' · '+tr('Search may use credits. Results are suggestions, not sales figures.'):tr('Web research requires a Google or OpenAI model.')}</small>
 {issue&&<p role="alert">{say(issue)}</p>}
 {research&&<div dir="auto"><p>{research.summary}</p>{research.sources.map((r,i)=><a target="_blank" rel="noreferrer" key={i} href={r.url}>{r.title} ↗ </a>)}<button onClick={()=>create(research.summary)}>{tr('Use research for prompts')}</button></div>}</div>
 <div className="dashLead"><label><input type="checkbox" checked={settings.showWelcome!=='off'} disabled={saving} onChange={e=>{save(true);persist({showWelcome:e.target.checked?'on':'off'}).catch(e=>warn(e.message)).finally(()=>save(false))}}/>{tr('Show at startup')}</label><button onClick={close}>{tr('Continue to library')}</button></div>
 </div>
}
