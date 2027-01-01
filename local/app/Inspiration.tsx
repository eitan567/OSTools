'use client'
import {tr,say} from './language'
import {useState} from 'react'

const themes=[
 ['Landscapes','Misty wilderness','Layers of mist, quiet open space and soft morning light','misty wilderness',1],
 ['People','Everyday connection','Candid moments of shared activity, warm window light and expressive gestures','friends together candid',0],
 ['Food','Tactile freshness','Macro food details, glistening surfaces and bold color contrast','fresh fruit macro',0],
 ['Travel','Local craft','Documentary views of artisan work with regional materials and natural colors','artisan workshop',0],
 ['Design','Playful objects','Unexpected scale, playful still life and pastel studio lighting','surreal still life',0],
 ['Business','Creative teams','People solving a practical problem together in an accessible workspace','creative team collaboration',0],
 ['Backgrounds','Soft geometry','Glossy translucent shapes, tactile materials and negative space','translucent abstract background',1]
] as const
const reports=['https://blog.adobe.com/en/publish/2026/01/08/how-creators-leveraging-adobe-2026-creative-trends','https://business.pinterest.com/blog/pinterest-predicts-2026-turn-trends-into-unlimited-possibilities/']
type Sample={src:string,title:string,link:string}
type Research={summary:string,sources:{url:string,title:string}[],suggestions:string}
export function Inspiration({call,apply,stock,writer,writerModel}:{call:(body:object)=>Promise<Response>,apply:(s:string)=>void,stock:boolean,writer:string,writerModel:string}){
 const [index,choose]=useState(0),[samples,list]=useState<Sample[]>([]),[info,setInfo]=useState<Research|null>(null)
 const [busy,setBusy]=useState(''),[error,warn]=useState(''),[custom,setCustom]=useState('')
 const [,name,style,words,source]=themes[index]
 const query=custom.trim()||words
 const search='https://stock.adobe.com/search/images?k='+encodeURIComponent(query)+'&order=nb_downloads&filters%5Bcontent_type%3Aphoto%5D=1'
 function clear(){setInfo(null);list([]);warn('')}
 async function load(action:string){
  setBusy(action);warn('')
  try{
   const data=await (await call(action==='research'?{action,provider:writer,model:writerModel,topic:query}:{action,query})).json()
   if(action==='research')setInfo(data)
   else{list(data);if(!data.length)warn('No ranked photos returned. Try a broader search.')}
  }catch(e){warn((e as Error).message)}finally{setBusy('')}
 }
 return <details className="inspire"><summary>{tr("Discover topics & styles")}</summary>
 <div className="topics">{themes.map(([cat],i)=><button key={cat} disabled={!!busy} aria-pressed={i===index} onClick={()=>{choose(i);setCustom('');clear()}}>{tr(cat)}</button>)}</div>
 <strong>{tr(name)}</strong><p>{tr(style)}</p>
 <small>{tr("Inspired by")} <a href={reports[source]} target="_blank" rel="noreferrer">{source?'Pinterest Predicts':'Adobe Creative Trends'} 2026</a> {tr("· Curated idea")}</small>
 <button onClick={()=>apply(style)}>{tr("Use this style")}</button>
 <label>{tr("Explore a subject")}<input maxLength={140} disabled={!!busy} placeholder={words} value={custom} onChange={e=>{setCustom(e.target.value);clear()}}/></label>
 <a href={search} target="_blank" rel="noreferrer">{tr("Adobe Stock · sort by downloads ↗")}</a>
 {stock?<button disabled={!!busy} onClick={()=>load('examples')}>{tr("Show ranked previews")}</button>:<small>{tr("Add a Stock API key in Settings → Creation for inline examples.")}</small>}
 <div className="examples">{samples.map((x,i)=><div key={x.link}>
 <a target="_blank" rel="noreferrer" href={x.link}><img src={x.src} referrerPolicy="no-referrer" alt={x.title}/>#{i+1} · Adobe Stock</a>
 <button onClick={()=>apply(style+'. Explore the general subject of '+x.title+' with an original scene and different composition. No names, logos or copied details.')}>{tr("Use subject & style")}</button></div>)}</div>
 <small>{tr("Live research sends this topic to")} {writer} / {writerModel||tr('choose a model')}{tr(". Search charges may apply.")}</small>
 <button disabled={!!busy||!writerModel} onClick={()=>load('research')}>{tr(busy?'Loading…':'Research on the web')}</button>
 {error&&<div role="alert">{say(error)}</div>}
 {info&&<div><p>{info.summary}</p>{info.sources.map((s,i)=><a key={i} href={s.url} target="_blank" rel="noreferrer">{s.title} ↗ </a>)}
 {info.suggestions&&<iframe title={tr("Google Search suggestions")} sandbox="allow-popups allow-popups-to-escape-sandbox" srcDoc={info.suggestions}/>}
 <button onClick={()=>apply('Develop original scenes from this research: '+info.summary)}>{tr("Use research for prompts")}</button></div>}
 </details>
}
