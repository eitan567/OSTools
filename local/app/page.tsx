'use client'
import {FlowConnect,runFlow} from './FlowConnect'
import {EtsyConnect} from './EtsyConnect'
import {localCallback} from './etsy-address.mjs'
import {tr,say} from './language'
import {Hints} from './Hints'
import {creationGroup} from './creation-dates.mjs'
import './workbench.css'
import {useLibraryNavigation} from './LibraryNavigation'
import {splash} from './splash.mjs'
import {createPortal} from 'react-dom'
import manifest from '../package.json'
import {Inspiration} from './Inspiration'
import {resolveImage,imageChoices,imageProviders,outputOptions,openSize} from './image-models.mjs'
import {uniqueNames} from './names'
import {Children,isValidElement,useEffect,useRef,useState,useMemo} from 'react'
import {Welcome} from './Welcome'
import {ProductWizard} from './ProductWizard'
import {QueueBanner,TaskPanel,useTaskQueue,type Progress} from './TaskPanel'
import {ProductStudio} from './ProductStudio'
type Settings=Record<string,string>
import {family,method,methods,providersList,assignments,inventory,activate,revise,unassigned,equal,tasks,permitted} from './provider-shelf.mjs'
import {ConnectorManager,type CliCatalog} from './ConnectorManager'
import {credentialFor,connector,providers,cliWriters,googleModels,configured as isConfigured,writerFor,roleEnabled} from './connectors/index.mjs'
const labels:Settings={en:'English',he:'עברית',Fal:'fal.ai','google/nano-banana-3':'Nano Banana 3 · Google','fal-ai/nano-banana-2':'Nano Banana 2','fal-ai/nano-banana-pro':'Nano Banana Pro','gemini-nano-banana-3':'Nano Banana 3','gpt-image-2.6-sunburst':'GPT-Image-2.6 Sunburst','gpt-image-2.6-flare':'GPT-Image-2.6 Flare',Vertex:'Google Vertex AI',VertexExpress:'Vertex AI Express',Custom:'OpenAI compatible'}
const defaults={language:'en',vertexAuth:'OAuth token',provider:'Vertex',size:'1024',target:'4',view:'Auto',density:'Comfortable',SFTP_PORT:'22',SFTP_DIR:'.',GOOGLE_CLOUD_LOCATION:'global'}
const api='/api/batch'
const version=manifest.version
function About({edition}:{edition:string}){
 const [open,toggle]=useState(false)
 const close=()=>toggle(false)
 return <>
  <button className="aboutBadge" type="button" aria-label={'About OSTools · '+edition+' v'+version} aria-haspopup="dialog" data-tip={tr("About OSTools")} onClick={()=>toggle(true)}>
   <svg width="15" height="15" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden><circle cx="10" cy="10" r="8"/><path d="M10 9v5M10 5.5v1.8"/></svg>
   <strong>{edition}</strong> v{version}
  </button>
  {open&&createPortal(<div className="aboutLayer shell"><Modal title="About OSTools" close={close}>
   <div className="aboutBody">
    <div className="appSignature"><svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden><path d="M3 4h18v16H3zM3 17l6-6 4 4 3-3 5 5"/><circle cx="16" cy="8.5" r="1"/></svg>
    <div><strong>OSTools</strong><small>{tr("Image workspace")}</small></div></div>
    <p>{tr("Organize images, edit metadata and prepare upload packages.")}</p>
    <dl>
     <div><dt>{tr("Edition")}</dt><dd>{edition==='Web'?'Web':tr('Desktop')+' · '+edition}</dd></div>
     <div><dt>{tr("Version")}</dt><dd>{version}</dd></div>
     <div><dt>{tr("Storage")}</dt><dd>{tr("Local SQLite")}</dd></div>
    </dl>
   </div>
   <footer><button type="button" className="primary" onClick={close}>{tr("Done")}</button></footer>
  </Modal></div>,document.body)}
 </>
}

function Brand(){return <strong className="brand"><i/>OSTools</strong>}
// The saved language is encrypted with the workspace. This cookie only carries it to the sign-in screen.
function showLanguage(he:boolean){
 document.documentElement.lang=he?'he':'en'
 document.documentElement.dir=he?'rtl':'ltr'
}
const displayModel=(v:string)=>v==='CLI default'||v==='image-generator'?tr('Automatic · provider default'):v==='nano-banana-3'?'Nano Banana 3':v==='nano-banana-2.1'?'Nano Banana 2.1':v==='nano-banana-2-lite'?'Nano Banana 2 Lite':v
function Choice({value,options,change,label,names={}}:{names?:Settings,value:string,options:string[],change:(s:string)=>void,label:string}){
 const [open,toggle]=useState(false)
 const menu=useRef<HTMLDivElement>(null)
 useEffect(()=>{
  const list=menu.current
  if(!list||!open)return
  const panel=list.closest('.modalBody,.createPane,.composer')
  const button=list.previousElementSibling
  if(!button||!panel||getComputedStyle(list).position!=='absolute')return
  const place=()=>{
   const bounds=panel.getBoundingClientRect(),anchor=button.getBoundingClientRect()
   const above=anchor.top-bounds.top,below=bounds.bottom-anchor.bottom
   const flip=below<Math.min(list.scrollHeight,180)&&above>below
   list.style.top=flip?'auto':'100%'
   list.style.bottom=flip?'100%':'auto'
   list.style.maxHeight=Math.max(72,Math.min(180,(flip?above:below)-6))+'px'
  }
  place()
  const current=list.querySelector<HTMLElement>('[aria-pressed=true]')
  if(current)list.scrollTop=current.offsetTop-(list.clientHeight-current.offsetHeight)/2
  window.addEventListener('resize',place)
  return ()=>window.removeEventListener('resize',place)
 },[open])
 return <div className="choice" onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();toggle(false)}}} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))toggle(false)}}>
 <button type="button" aria-label={tr(label)} aria-expanded={open} onClick={()=>toggle(!open)}><bdi>{names[value]||labels[value]||tr(displayModel(value))}</bdi></button>
 {open&&<div className="options" ref={menu}>{options.map(s=><button type="button" key={s} aria-pressed={s===value} onClick={()=>{change(s);toggle(false)}}><bdi>{names[s]||labels[s]||tr(displayModel(s))}</bdi></button>)}</div>}</div>
}
function Modal({title,close,children}:{title:string,close:()=>void,children:React.ReactNode}){
 const ref=useRef<HTMLDialogElement>(null)
 useEffect(()=>{const el=ref.current!;el.showModal();return ()=>el.close()},[])
 const content=Children.toArray(children)
 const tail=content.at(-1)
 const footer=isValidElement(tail)&&tail.type==='footer'?content.pop():null
 return <dialog ref={ref} aria-label={tr(title)} onCancel={e=>{e.preventDefault();close()}}>
 <div className="line"><h2>{tr(title)}</h2><button aria-label={tr("Close")} onClick={close}>×</button></div>
 <div className="modalBody">{content}</div>
 {footer}</dialog>
}
async function session(body?:object){
 const r=await fetch(api+'?session',{cache:'no-store',...(body?{method:'POST',headers:{'x-ost':'local'},body:JSON.stringify(body)}:{})})
 const data=await r.json()
 if(!r.ok)throw Error(data.error)
 return data
}
export default function Page(){
 const [edition,setEdition]=useState('Web')
 const [state,set]=useState<'loading'|'login'|'create'|'active'>('loading')
 const [error,warn]=useState(''),[saving,save]=useState(false)
 const [settings,update]=useState<Settings>({}),[keys,configure]=useState<string[]>([])
 function apply(data:{settings:Settings,configured:string[]}){
  const next={...data.settings}
  for(const [k,v] of Object.entries(defaults))if(!next[k])next[k]=v
  const he=next.language==='he'
  showLanguage(he)
  document.cookie='ost_language='+(he?'he':'en')+'; Path=/; Max-Age=31536000; SameSite=Strict'
  update(next);configure(data.configured)
 }
 async function load(){
  const d=await session()
  const label=d.edition||'Web'
  setEdition(label)
  document.title='OSTools · '+label+' v'+version
  if(d.active)apply(d)
  else showLanguage(/(^|; )ost_language=he(;|$)/.test(document.cookie))
  set(d.active?'active':d.exists?'login':'create')
 }
 useEffect(()=>{load().catch(()=>{set('login');warn('Unable to connect. Reload to retry.')})},[])
 if(state==='loading'&&!error)return <div dangerouslySetInnerHTML={{__html:splash}}/>
 if(state==='active')return <Workspace edition={edition} settings={settings} keysSet={keys} persist={async settings=>apply(await session({action:'save',settings}))} logout={async()=>{await session({action:'logout'});location.reload()}}/>
 const create=state==='create'
 return <main className="entry"><div className="scene"><Brand/><div className="frame"><i/><i/><i/><i/></div><div className="caption">{tr("OSTOOLS   /   IMAGE WORKSPACE")}</div></div>
 <form noValidate onSubmit={async e=>{
  e.preventDefault()
  const f=new FormData(e.currentTarget),password=f.get('password')
  if(create&&password!==f.get('repeat'))return warn('Passwords do not match.')
  save(true);warn('')
  try{await session({action:state,password});await load()}catch(e){warn((e as Error).message)}finally{save(false)}
 }}>
 <Brand/><h1>{tr(state==='loading'?'Opening workspace…':create?'Create your password':'Welcome back')}</h1>
 {state!=='loading'&&<><p>{tr(create?'Set a local password for this workspace. Keep it safe. There is no email recovery.':'Sign in to your local image library.')}</p>
 <label>{tr("Password")}<input name="password" type="password" placeholder={tr(create?'At least 10 characters':'Enter password')} autoComplete={create?'new-password':'current-password'}/></label>
 {create&&<label>{tr("Confirm password")}<input name="repeat" type="password" autoComplete="new-password"/></label>}
 <button className="primary" disabled={saving}>{tr(create?'Create workspace password':'Sign in')} <span className="trailArrow" aria-hidden>→</span></button></>}
 <p role="alert">{say(error)}</p>{state!=='loading'&&<About edition={edition}/>}</form></main>
}
type PlanItem={topic:string,reason:string,text:string}
function studioOptions(settings:Settings){
 const base={writer:'Use vision provider',writerModel:'',generator:'Auto',imageModel:'Auto',ratio:'4:3',resolution:'4K',ideas:'1',variants:'1',audience:'',style:'',avoid:'',autoMeta:true,autoScale:false,autoZip:false}
 try{return {...base,...JSON.parse(settings.studioDefaults||'{}')} as typeof base}catch{return base}
}
type Options=ReturnType<typeof studioOptions>
function useCatalog(provider:string,enabled:boolean,version=0,role='vision'){
 const [list,setList]=useState<string[]>([]),[info,setInfo]=useState('')
 useEffect(()=>{
  let live=true
  setList([]);setInfo('')
  if(!enabled||!connector(provider)?.catalog)return
  setInfo(tr('Loading models…'))
  request({action:'catalog',provider,role}).then(r=>r.json()).then((ids:string[])=>{
   if(live){setList(ids);setInfo(provider==='Fal'?tr('Compatible fal.ai catalog · generation access not tested'):tr('Provider catalog')+' · '+ids.length+' '+tr('models · access may vary'))}
  }).catch(e=>{if(live)setInfo(say(e.message))})
  return ()=>{live=false}
 },[provider,enabled,version,role])
 return {list,info}
}
function Preferences({value:v,update,side,source,image}:{source:string,image:string,side?:"left"|"right",value:Options,update:(v:Options)=>void}){
 const pick=(k:keyof Options,label:string,options:string[])=><div>{tr(label)}<Choice value={source==='Flow'&&k==='resolution'&&!options.includes(String(v[k]))?'1K':String(v[k])} label={label} options={options} change={x=>update({...v,[k]:x,...(k==='generator'?{imageModel:'Auto'}:{})})}/></div>
 const text=(k:keyof Options,label:string,example:string)=><label>{tr(label)}<input maxLength={400} value={String(v[k])} placeholder={tr(example)} onChange={e=>update({...v,[k]:e.target.value})}/></label>
 const toggle=(k:keyof Options,label:string)=><label><input type="checkbox" checked={!!v[k]} onChange={e=>update({...v,[k]:e.target.checked})}/> {tr(label)}</label>
 const {ratios,sizes,promptOnly}=outputOptions(source,image)
 const dimensions=<><div className="pair">{pick('ratio','Aspect ratio',ratios)}{pick('resolution','Resolution',sizes)}</div>
 <small>{promptOnly?tr('Requested in the prompt. Actual dimensions may differ.'):source==='OpenAI'?tr('Requested pixels')+' · '+openSize(v.ratio,v.resolution):tr('Sent as image settings')}{v.resolution==='8K'&&' · '+tr('8K uses more memory and may cost more.')}</small></>
 const nums=Array.from({length:100},(_,i)=>String(i+1))
 return <>
 {side!=='right'&&<div className="studioGroup">
 <div className="pair">{pick('ideas','Topics',nums)}{pick('variants','Variations per topic',nums.slice(0,10))}</div>
 {!side&&<> <details><summary>{tr("Creative preferences ·")} <bdi dir="ltr">{v.ratio} · {v.resolution}</bdi></summary>
 {text('audience','Audience & intended use','Travel campaigns, web banners')}
 {text('style','Style & composition','Natural light, space for headlines')}
 {text('avoid','Exclude','People, text, busy backgrounds')}
 {dimensions}
 </details>
</>}
 </div>}
 {side!=='left'&&<div className="studioGroup">
 {side==='right'&&<>
 {text('audience','Audience & intended use','Travel campaigns, web banners')}
 {text('style','Style & composition','Natural light, space for headlines')}
 {text('avoid','Exclude','People, text, busy backgrounds')}
 {dimensions}

</>}
 {!side&&<strong>{tr('Automatic actions')}</strong>}
 {toggle('autoMeta','Analyze previews, add metadata and name files')}
 {toggle('autoScale','Upscale undersized images via Vertex Imagen')}
 {toggle('autoZip','Download ZIP + CSV when all images are ready')}
 </div>}
 </>
}
type Check={ok:boolean,message:string}
const settingsSections=['Workspace','AI models','Creation','SFTP','Etsy']
function SettingsMenu({select,disabled}:{select:(section:string)=>void,disabled:boolean}){
 const [open,setOpen]=useState(false)
 const trigger=useRef<HTMLButtonElement>(null)
 return <div className="settingsMenu" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOpen(false)}}
 onKeyDown={e=>{
  if(e.key==='Escape'){setOpen(false);trigger.current?.focus()}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
   e.preventDefault()
   const menu=e.currentTarget
   setOpen(true)
   requestAnimationFrame(()=>{
    const items=Array.from(menu.querySelectorAll<HTMLButtonElement>('[role=menuitem]'))
    const i=items.indexOf(document.activeElement as HTMLButtonElement)
    items[e.key==='ArrowDown'?(i+1)%items.length:i<=0?items.length-1:i-1]?.focus()
   })
  }
 }}>
 <button ref={trigger} disabled={disabled} aria-haspopup="menu" aria-expanded={open} onClick={()=>setOpen(!open)}>{tr("Settings")}</button>
 {open&&<div role="menu">{settingsSections.map(section=><button role="menuitem" key={section} onClick={()=>{setOpen(false);select(section)}}>{tr(section)}</button>)}</div>}
 </div>
}
function modelOptions(s:Settings){
 const {generator,imageModel,writer,writerModel}=studioOptions(s)
 const legacy={generator,imageModel,writer,writerModel}
 try{return {...legacy,...JSON.parse(s.modelRoles||'{}')} as typeof legacy}catch{return legacy}
}
type Binding={task:string,id:string,model:string}
const taskLabels:Settings={vision:'Image recognition',metadata:'Metadata',plan:'Prompts',image:'Image generation'}
function AssignmentPicker({id,s,rows,current,keysSet,version,cliModels,store,enable,remove,editing,beginEdit}:{
 id:string,s:Settings,rows:Binding[],current:Binding[],keysSet:string[],version:number,cliModels:CliCatalog,
 editing:Binding|null,beginEdit:(r:Binding|null)=>void,store:(row:Binding)=>void,enable:(row:Binding)=>void,remove:(row:Binding)=>void
}){
 const valid=tasks.filter(t=>permitted(s,id,t))
 const [task,select]=useState(editing?.task||valid[0]||'')
 const role=valid.includes(task)?task:valid[0]||''
 const [choice,pick]=useState(editing?.model||'')
 const [deleting,confirmDelete]=useState<Binding|null>(null)
 const anchor=useRef<HTMLHeadingElement>(null)
 useEffect(()=>{if(editing)anchor.current?.scrollIntoView({block:'center'})},[editing])
 const [manual,type]=useState(false)
 const cli=cliWriters.includes(id)
 const catalog=useCatalog(id,!!role&&!!connector(id)?.catalog&&keysSet.includes(credentialFor(id,s.vertexAuth)),version,role==='metadata'?'vision':role)
 const available=cliModels.models.filter(m=>role!=='vision'||!cliModels.noVision.includes(m))
 const options:string[]=cli?[...new Set([...available,role==='image'&&id==='Antigravity CLI'?'image-generator':'CLI default'])]:catalog.list.length?catalog.list:role==='image'?imageChoices(id):['Vertex','VertexExpress'].includes(id)?googleModels:[]
 const example=options.find(m=>m!=='CLI default'&&m!=='image-generator')
 const input=manual||!options.length
 const row={task:role,id,model:choice.trim()}
 const [probe,setProbe]=useState({key:'',message:'',running:false})
 const candidate=JSON.stringify(row)
 async function test(){
  setProbe({key:candidate,message:'Testing…',running:true})
  try{
   const result=await (await request({action:'cliProbe',role,id,provider:id,model:row.model})).json()
   setProbe({key:candidate,message:result.status==='verified'?'Test request passed':'Unexpected test response',running:false})
  }catch(e){setProbe({key:candidate,message:(e as Error).message,running:false})}
 }
 const exists=rows.some(r=>equal(r,row))
 return <>
 <h3 ref={anchor}>{tr("Models and tasks")}</h3>
 {editing&&<div className="bindNotice">{tr('Editing')} · <bdi>{displayModel(editing.model)}</bdi> · {tr(taskLabels[editing.task])} <button onClick={()=>beginEdit(null)}>{tr('Cancel')}</button>
 {current.some(a=>equal(a,editing))&&editing.task!==role&&<small>{tr('Moving an active row leaves the previous task unassigned and replaces the target assignment.')}</small>}</div>}
 {role?<><div className="pickLine">
 <div>{tr('Task')}<Choice label="Task" value={tr(taskLabels[role])} options={valid.map(t=>tr(taskLabels[t]))} change={v=>{select(valid.find(t=>tr(taskLabels[t])===v)||'');pick('');type(false)}}/></div>
 <div className="modelEntry"><div className="modelCaption"><span>{tr('Model')}</span>
 {options.length>0&&role!=='image'&&<button type="button" className="manualID" onClick={()=>{type(!manual);if(!manual&&choice==='CLI default'||manual&&!options.includes(choice))pick('')}}>{tr(manual?'Choose model':'Enter model ID')}</button>}</div>
 {input?<input autoFocus={manual} aria-label={tr('Model')} dir="ltr" value={choice} placeholder={tr('Model ID')+(example?' ('+tr('Example')+' '+example+')':'')} title={example||tr('Model ID')} maxLength={180} onChange={e=>pick(e.target.value)}/>:<Choice label="Model" names={cli?cliModels.labels:undefined} value={choice||'Choose model'} options={options} change={pick}/>}</div>
 <button disabled={!/^[a-zA-Z0-9][\w./:@-]{0,179}$/.test(row.model)&&!(cli&&row.model==='CLI default')||exists||!input&&!options.includes(row.model)} onClick={()=>{store(row);pick('')}}>{tr(editing?'Update row':'Add to list')}</button>
 </div>

 {id==='Antigravity CLI'&&role==='vision'&&<small>{tr('Antigravity reads a reduced JPEG in a temporary folder. Google may retain the session.')}</small>}
 {id==='Antigravity CLI'&&!valid.includes('vision')&&<small>{tr('Enable Image recognition in Connection permissions.')}</small>}
 {cli&&role!=='image'&&<div className="modelProbe">
 <button disabled={probe.running||!row.model||!permitted(s,id,role)} onClick={test}>{tr('Test selected task')}</button>
 <small role="status">{probe.key===candidate?say(probe.message):tr(role==='vision'?'Recognition sends a reduced preview. Test uses a synthetic image.':'Test uses sample text and may consume quota.')}</small>
 </div>}
 {cli&&['CLI default','image-generator'].includes(row.model)&&<small>{tr('The CLI chooses the model. The active model is not reported.')}</small>}
 {cli&&role==='image'&&<small>{tr('The selected CLI model controls the built-in image tool. The image engine and quota are managed by the provider.')}</small>}
 {exists&&!equal(row,editing)&&<small>{tr('Already in list')}</small>}</>:<small>{tr('Disabled')}</small>}
 <div className="bindRow bindHead"><span>{tr('Model')}</span><span>{tr('Task')}</span><span>{tr('Active')}</span><span/></div>
 {rows.filter(r=>family(r.id)===family(id)).map(r=>{
  const on=current.some(a=>equal(a,r))
  const old=current.find(a=>a.task===r.task)
  const hint=old?.model?tr('Replaces')+' '+method(old.id)+' / '+old.model:tr('Activate')
  return <div key={r.id+'|'+r.task+'|'+r.model}><div className="bindRow">
   <bdi dir="ltr">{r.id===id&&cli?cliModels.labels[r.model]||displayModel(r.model):displayModel(r.model)}<small>{method(r.id)}</small></bdi><span>{tr(taskLabels[r.task])}</span>
   {on?<strong className="taskBadge">✓ {tr('Active')}</strong>:<button disabled={!permitted(s,r.id,r.task)} data-tip={hint} onClick={()=>enable(r)}>{tr('Activate')}</button>}
   <div className="bindTools"><button aria-label={tr('Edit row')+' '+r.model} data-tip={tr('Edit row')} onClick={()=>beginEdit(r)}>✎</button>
   <button aria-label={tr('Remove')+' '+r.model} data-tip={tr('Remove')} onClick={()=>confirmDelete(r)}>×</button></div>
  </div>
  {equal(r,deleting)&&<div className="bindNotice" role="alert">{tr(on?'Remove active model? This task will remain unassigned.':'Remove this row?')}
   <button onClick={()=>confirmDelete(null)}>{tr('Cancel')}</button> <button onClick={()=>{confirmDelete(null);remove(r)}}>{tr('Remove')}</button></div>}</div>
 })}
 {catalog.info&&<small role="status">{catalog.info}</small>}
 <small>{tr("Only one model is active per task. Activating another keeps the previous model in your list.")}</small>
 {!rows.some(r=>family(r.id)===family(id))&&<small>{tr('Add a model, then activate it when needed.')}</small>}
 </>
}
type FlowStep={text:string,count:number,finish:(files:File[])=>void}
function FlowDialog({step,analysis}:{step:FlowStep,analysis:string}){
 const [files,pick]=useState<File[]>([])
 const [info,report]=useState('')
 const close=()=>step.finish([])
 async function open(){
  try{await navigator.clipboard.writeText(step.text)}
  catch{report('Copy the prompt manually, then open flow.google.com');return}
  try{await request({action:'openFlow'});report('Copied. Paste into Flow with Ctrl+V.')}
  catch{report('Prompt copied. Open flow.google.com in your browser.')}
 }
 function accept(list:File[]){
  if(list.some(f=>!/^image\/(png|jpeg|webp)$/.test(f.type)||!f.size||f.size>45000000)){report('Choose JPEG, PNG or WebP files up to 45 MB each.');return}
  pick(list);report('')
 }
 return <Modal title="Google Flow Browser" close={close}>
 <div className="flowStep" onDrop={e=>{e.preventDefault();e.stopPropagation();accept(Array.from(e.dataTransfer.files))}}>
 <p>{tr('Paste the prompt in Flow, check your account and quota, then confirm generation there.')}</p>
 <textarea dir="ltr" readOnly rows={5} value={step.text} onFocus={e=>e.target.select()}/>
 <button className="primary" onClick={open}>{tr('Copy prompt & open Flow')}</button>
 <p>{tr('Download the results and drop them here or choose files.')} · {files.length} / {step.count}</p>
 <input type="file" accept="image/png,image/jpeg,image/webp" multiple onChange={e=>accept(Array.from(e.target.files||[]))}/>
 {files.map((f,i)=><bdi key={i}>{f.name}</bdi>)}
 {analysis&&<small>{tr('After import, previews go to')} <bdi>{analysis}</bdi></small>}
 <small role="status">{tr(info)}</small>
 </div>
 <footer><button onClick={close}>{tr('Cancel')}</button><button className="primary" disabled={files.length!==step.count} onClick={()=>step.finish(files)}>{tr('Import results')}</button></footer>
 </Modal>
}
function SettingsPanel({initial,settings,keysSet,persist,close,check,reportCheck}:{initial:string,check:Check|null,reportCheck:(c:Check|null)=>void,settings:Settings,keysSet:string[],persist:(s:Settings)=>Promise<void>,close:()=>void}){
 // example.com was only a stand-in address, so it opens as the automatic connection.
 const [s,set]=useState<Settings>(/^https:\/\/(www\.)?example\.com\b/.test(settings.ETSY_CALLBACK||'')?{...settings,ETSY_CALLBACK:''}:settings),[tab,show]=useState(initial),[err,warn]=useState(''),[busy,wait]=useState(false)
 const [dirty,mark]=useState(false)
 const [ownAddress,useOwn]=useState(!!s.ETSY_CALLBACK),[developer,showDeveloper]=useState(!['ETSY_KEY','ETSY_SECRET'].every(k=>keysSet.includes(k))),[copied,copy]=useState(false)
 const roles=modelOptions(s)
 const current:Binding[]=assignments(s,roles)
 const shelf:{names:string[],rows:Binding[]}=inventory(s,current,keysSet)
 const [focus,focusOn]=useState(s.provider)
 const [editingRow,setEditingRow]=useState<Binding|null>(null)
 const [adding,add]=useState(false)
 const [cliModels,setCliModels]=useState<CliCatalog>({models:[],labels:{},noVision:[]})
 const [message,notify]=useState('')
 const group=family(focus)
 const cli=cliWriters.includes(focus)
 const textKey=focus==='Gemini CLI'?'GEMINI_API_KEY':credentialFor(focus,s.vertexAuth)

 function openProvider(id:string){setEditingRow(null);if(focus!==id)setCliModels({models:[],labels:{},noVision:[]});focusOn(id);add(false);notify('')}
 function saveShelf(rows:Binding[],names=shelf.names){
  change('providerShelf',JSON.stringify({names,rows}))
 }
 function selectRow(row:Binding){
  const old=current.find(a=>a.task===row.task)
  mark(true)
  set({...activate(s,current,row),providerShelf:JSON.stringify(shelf)})
  notify(tr(taskLabels[row.task])+' · '+(old?.model?method(old.id)+' / '+old.model+' → ':'')+method(row.id)+' / '+row.model)
 }
 function reviseRow(old:Binding,next:Binding|null){
  set(revise(s,current,shelf,old,next));mark(true);setEditingRow(null);notify(tr('Save settings to apply changes.'))
 }
 const split=!!s.metadataModel&&(s.metadataModel!==s.model||s.metadataProvider!==s.provider)
 const change=(k:string,v:string)=>{
  mark(true)
  set(old=>{
   return {...old,[k]:v}
  })
 }
 const field=(k:string,name:string,secret=false)=><label>{tr(name)}<input type={secret?'password':'text'} autoComplete={secret?'new-password':'off'} value={s[k]||''} placeholder={keysSet.includes(k)?tr('Configured · leave blank to keep'):''} onChange={e=>change(k,e.target.value)}/></label>
 const choice=(k:string,name:string,options:string[])=><div className="field">{tr(name)}<Choice label={name} value={s[k]} options={options} change={v=>change(k,v)}/></div>
 const browserAuth=focus==='Vertex'&&s.vertexAuth==='Google account'
 const [connecting,connect]=useState(false)
 const service=focus==='Vertex'&&s.vertexAuth==='Service account JSON'
 const credential=textKey
 const [version,reload]=useState(0)
 async function saveConnections(){
  wait(true);warn('')
  try{
   await persist(s)
   set(old=>Object.fromEntries(Object.entries(old).filter(([k])=>!k.endsWith('_API_KEY')&&!['VERTEX_ACCESS_TOKEN','VERTEX_SERVICE_JSON'].includes(k))))
   reload(i=>i+1);reportCheck(null)
  }catch(e){warn((e as Error).message)}finally{wait(false)}
 }
 const missing=[!s.model?.trim()&&'model ID',s.provider==='Vertex'&&!s.GOOGLE_CLOUD_PROJECT?.trim()&&'project ID',s.provider==='Custom'&&!s.CUSTOM_BASE_URL?.trim()&&'base URL',!cli&&!browserAuth&&!s[credential]?.trim()&&!keysSet.includes(credential)&&(service?'service account JSON':s.provider==='Vertex'?'OAuth access token':'API key')].filter(Boolean)
 async function testModel(signIn=false){
  wait(true);warn('');reportCheck(null)
  try{
   await persist(s)
   set(old=>Object.fromEntries(Object.entries(old).filter(([k])=>!k.endsWith('_API_KEY')&&!['VERTEX_ACCESS_TOKEN','VERTEX_SERVICE_JSON'].includes(k))))
   mark(false)
   if(signIn){
    connect(true)
    await request({action:'googleLogin'})
    warn('')
    setSignedIn(true)
    return
   }
   const result=await (await request({action:'checkModel'})).json()
   reportCheck({ok:true,message:result.model+' · Vision verified at '+new Date(result.checkedAt).toLocaleTimeString()})
  }catch(e){reportCheck({ok:false,message:(e as Error).message})}
  finally{wait(false);connect(false)}
 }
 const [signedIn,setSignedIn]=useState(false)
 return <Modal title={tr("Settings")} close={()=>{if(!busy)close()}}>
 <nav>{settingsSections.map(t=><button key={t} aria-pressed={tab===t} onClick={()=>show(t)}>{tr(t)}</button>)}</nav>
 <fieldset disabled={busy} className="fields" data-section={tab}>{tab==='Etsy'?<><div className="fullRow etsySetup">
 <EtsyConnect list request={request} prepare={async()=>{await persist(s);mark(false)}} disabled={['ETSY_KEY','ETSY_SECRET'].some(k=>!s[k]?.trim()&&!keysSet.includes(k))} label="Connect Etsy shop"/>
 <details className="etsyDeveloper" open={developer} onToggle={e=>showDeveloper(e.currentTarget.open)}><summary>{tr('Developer settings · set once')}</summary>
 <div className="pair">{field('ETSY_KEY','Etsy keystring',true)}{field('ETSY_SECRET','Shared secret',true)}</div>
 {ownAddress?<>{field('ETSY_CALLBACK','Registered HTTPS redirect URL')}
 <small>{tr('With your own address, each new shop needs one copy and paste. The automatic connection does not.')}</small>
 <button type="button" onClick={()=>{useOwn(false);change('ETSY_CALLBACK','')}}>{tr('Switch to automatic connection')}</button></>:<>
 <strong>{tr('One-time setup on Etsy')}</strong>
 <small>{tr('Open your app on Etsy, choose Edit callback URLs, add this address exactly and save.')}</small>
 <div className="copyRow"><input readOnly dir="ltr" aria-label={tr('Callback address for Etsy')} value={localCallback} onFocus={e=>e.target.select()}/>
 <button type="button" onClick={()=>navigator.clipboard.writeText(localCallback).then(()=>copy(true)).catch(()=>{})}>{tr(copied?'Copied':'Copy')}</button>
 <a target="_blank" rel="noreferrer" href="https://www.etsy.com/developers/your-apps">{tr('Open my Etsy apps')} ↗</a></div>
 <button type="button" className="quiet" onClick={()=>useOwn(true)}>{tr('Etsy does not accept this address? Use your own')}</button></>}
 </details></div></>:tab==='Workspace'?<>
 {choice('language','Language',['en','he'])}
 {choice('view','Default view',['Auto','Table','Gallery','Cards'])}
 {choice('density','Table spacing',['Comfortable','Compact'])}
 {choice('target','Minimum size (MP)',['4','6','8','12','16','24'])}
 <p>{tr("Auto uses a table on desktop and cards on small screens. The size threshold determines export readiness.")}</p>
 <label className="inlineCheck fullRow"><input type="checkbox" checked={s.showWelcome!=='off'} onChange={e=>change('showWelcome',e.target.checked?'on':'off')}/>{tr('Show the welcome window at startup')}</label>
 </>:tab==='Creation'?<div className="studio">
 <Preferences source={current[1].id} image={current[1].model} value={studioOptions(s)} update={v=>change('studioDefaults',JSON.stringify(v))}/>
 <details className="stockPreview"><summary>{tr('Preview examples')}</summary>
 {field('ADOBE_STOCK_KEY','Adobe Stock API key · optional previews',true)}</details>
 </div>:tab==='AI models'?<>

 <section className="providerHub">
 <h3>{tr("Active tasks")}</h3><div className="activeMap">{current.map(r=><button key={r.task} onClick={()=>openProvider(r.id)}>
 <strong>{tr(taskLabels[r.task])}</strong><bdi dir="ltr">{displayModel(r.model)||tr('Choose model')}</bdi><small><bdi>{r.model?method(r.id):tr('Unassigned')}</bdi>{r.model&&!isConfigured(r.id,s,keysSet)&&' · '+tr('Connection required')}</small></button>)}</div>
 {split&&<div className="splitNote">{tr('Two requests per image. The metadata model receives the description only. Extra costs may apply.')}</div>}
 <div className="providerSplit">
 <aside><div className="shelfTitle">{tr('My providers')} <button aria-label={tr('Add provider')} onClick={()=>add(!adding)}>{adding?'×':'＋'}</button></div>
 {adding&&<div className="addList">{providersList.filter(n=>!shelf.names.includes(n)).map(n=><button key={n} onClick={()=>{saveShelf(shelf.rows,[...shelf.names,n]);openProvider(methods(n)[0])}}>＋ <bdi>{n}</bdi></button>)}</div>}
 {shelf.names.map(n=><button className="vendor" key={n} aria-pressed={group===n} onClick={()=>openProvider(current.find(r=>r.model&&family(r.id)===n)?.id||shelf.rows.find(r=>family(r.id)===n)?.id||methods(n)[0])}>
 <bdi>{n}</bdi><div>{current.filter(r=>r.model&&family(r.id)===n).map(r=><span key={r.task} className="taskBadge">✓ {tr(taskLabels[r.task])}</span>)}</div></button>)}
 </aside>
 <div className="vendorBody">
 <div className="shelfTitle"><bdi>{group}</bdi>
 {!shelf.names.includes(group)?<button onClick={()=>saveShelf(shelf.rows,[...shelf.names,group])}>{tr('Add provider')}</button>:!shelf.rows.some(r=>family(r.id)===group)&&<button onClick={()=>{saveShelf(shelf.rows,shelf.names.filter(n=>n!==group));openProvider(s.provider)}}>{tr('Remove')}</button>}</div>
 <div className="ways">{methods(group).map(id=><button key={id} aria-pressed={id===focus} onClick={()=>openProvider(id)}><bdi>{method(id)}</bdi>{current.some(r=>r.model&&r.id===id)?' ✓':''}</button>)}</div>
 {focus==='Flow'&&<FlowConnect/>}
 {focus!=='Flow'&&(!cli||focus==='Gemini CLI')&&<details className="authFold" key={'auth-'+focus} open={!isConfigured(focus==='Gemini CLI'?'Gemini':focus,s,keysSet)}>
 <summary>{tr('Connection settings')} · <bdi>{method(focus)}</bdi> · {tr(isConfigured(focus==='Gemini CLI'?'Gemini':focus,s,keysSet)?'Configured':'Not configured')}</summary>
 <div className="providerAuth">
 {(!cli||focus==='Gemini CLI')&&<>
  {focus==='Vertex'&&choice('vertexAuth','Authentication',['Google account','OAuth token','Service account JSON'])}
 {focus==='Vertex'&&<>{field('GOOGLE_CLOUD_PROJECT','Project ID')}{field('GOOGLE_CLOUD_LOCATION','Location')}</>}
 {focus==='Custom'&&field('CUSTOM_BASE_URL','HTTPS base URL')}
 {browserAuth?<div className="field">{tr("Google account")}<small>{tr("Sign in once in your browser. Google Cloud CLI refreshes access automatically.")}</small></div>:service?<label>{tr("Service account JSON")}
 <input type="file" accept=".json" onChange={async e=>{
  const file=e.target.files?.[0]
  if(!file)return
  try{
   if(file.size>32000)throw Error()
   const data=JSON.parse(await file.text())
   if(data.type!=='service_account'||typeof data.client_email!=='string'||!data.private_key?.startsWith('-----BEGIN PRIVATE KEY-----'))throw Error()
   change(credential,JSON.stringify({type:data.type,client_email:data.client_email,private_key:data.private_key}))
   if(!s.GOOGLE_CLOUD_PROJECT&&data.project_id)change('GOOGLE_CLOUD_PROJECT',data.project_id)
   warn('')
  }catch{warn('Choose a valid Google service account JSON key.')}
 }}/>
 <small>{tr(s[credential]?'Key selected':keysSet.includes(credential)?'Key configured':'Encrypted locally when saved')}</small></label>:field(credential,focus==='Vertex'?'Access token':'API key',true)}

 <button disabled={!browserAuth&&!s[credential]&&!keysSet.includes(credential)} onClick={saveConnections}>{tr("Save all & refresh")}</button>
 {browserAuth&&<button disabled={!s.GOOGLE_CLOUD_PROJECT} onClick={()=>testModel(true)}>{tr('Sign in with Google')}</button>}
 </>}
 </div>
 </details>}
 <ConnectorManager key={"credentials-"+focus+version} settings={s} method={focus} onModels={setCliModels} keysSet={keysSet} change={change} call={request}
 active={[current[2].model?s.provider:'',current[1].model?current[1].id:'',current[0].model?current[0].id:'',studioOptions(s).autoScale?'Vertex':'',current[3].model?current[3].id:'']} model={current[0].id===focus?current[0].model:''}/>
 <AssignmentPicker key={focus+JSON.stringify(editingRow)} editing={editingRow} beginEdit={r=>{if(r)openProvider(r.id);setEditingRow(r)}} id={focus} s={s} rows={shelf.rows} current={current} keysSet={keysSet} version={version} cliModels={cliModels}
 store={r=>{if(editingRow)return reviseRow(editingRow,r);saveShelf([...shelf.rows,r]);notify('')}} enable={selectRow} remove={r=>reviseRow(r,null)}/>
 <small role="status" dir="auto">{say(message)}</small>
 {focus===s.provider&&current[2].model&&<details className="verify"><summary>{tr('Recognition settings and test')}</summary>
 {choice('size','Preview long edge (px)',['640','1024','1536'])}
  <div className="testPanel">
 <strong aria-live="polite" data-result={busy||dirty||!check?'unknown':check.ok?'pass':'fail'}>{connecting?tr('Finish Google sign-in in your browser…'):busy?tr('Testing…'):missing.length?tr('Missing')+' '+missing.map(m=>tr(String(m))).join(', '):dirty?tr('Changes not tested'):say(check?.message||'Not tested in this session')}</strong>
 {s.provider==='Vertex'&&<small>{tr("Model availability depends on your project and location. You can also type a model ID. For a Vertex Express API key choose Vertex AI Express.")}</small>}
 {browserAuth&&<small>{tr(signedIn?'Google sign-in completed. Test the model separately.':'Sign-in saves settings and opens Google. No model call is made.')}</small>}
 <small>{tr("Testing sends one synthetic 128 × 128 image. Usage beyond eligible credits may be billed. No library files are sent.")}</small>

 <button disabled={busy||!!missing.length} onClick={()=>testModel()}>{tr("Save & test connection")}</button>
 </div>

 </details>}
 </div></div></section>
 </>:<>
 {field('SFTP_HOST','Server')}{field('SFTP_PORT','Port')}{field('SFTP_USER','Username')}{field('SFTP_PASSWORD','Password',true)}
 {field('SFTP_DIR','Remote folder')}{field('SFTP_FINGERPRINT','Host fingerprint (SHA256:…)')}
 <p>{tr("Verify the fingerprint with your server operator. Private keys can be configured in .env.local.")}</p>
 </>}</fieldset>
 <div role="alert">{say(err)}</div><footer><button disabled={busy} onClick={close}>{tr("Cancel")}</button><button className="primary" disabled={busy} onClick={async()=>{
 wait(true);try{await persist(s);if(dirty)reportCheck(null);close()}catch(e){warn((e as Error).message)}finally{wait(false)}
 }}>{tr("Save settings")}</button></footer></Modal>
}
const categories=['Animals','Buildings and Architecture','Business','Drinks','The Environment','States of Mind','Food','Graphic Resources','Hobbies and Leisure','Industry','Landscapes','Lifestyle','People','Plants and Flowers','Culture and Religion','Science','Social Issues','Sports','Technology','Transport','Travel']
function categoryName(id?:number){return categories[(id||0)-1]||'Choose category'}
type Field='title'|'keywords'|'category'
type Meta={title:string,keywords:string,category:number}
type Row=Partial<Meta>&{alpha?:string,generated?:string,generatedAt?:number,fileTime?:number,exportName?:string,original?:string,releases?:string,metadataSource?:string,id:string,name:string,width:number,height:number,issue:string}

const preview=(id:string)=>api+'?thumb='+id
async function request(body:object|File){
 const upload=body instanceof File
 const r=await fetch(api+(upload?'?includeIds=1&name='+encodeURIComponent(body.name):''),{method:'POST',headers:{'x-ost':'local'},body:upload?body:JSON.stringify(body)})
 if(r.status===401)location.reload();if(!r.ok)throw Error((await r.json()).error)
 return r
}

const splitTags=(value:string)=>value.split(/[,\n]/).map(t=>t.trim()).filter(Boolean)
function TagPreview({text}:{text:string}){
 const ref=useRef<HTMLSpanElement>(null)
 useEffect(()=>{
  const box=ref.current
  if(!box)return
  const measure=()=>{
   const chips=Array.from(box.querySelectorAll('span'))
   const more=box.querySelector('i')!
   const clipped=box.scrollHeight>box.clientHeight+1
   more.hidden=!clipped
   for(const chip of chips){
    chip.style.visibility=clipped&&chip.offsetTop>0&&chip.offsetLeft+chip.offsetWidth>box.clientWidth-30?'hidden':'visible'
   }
  }
  const observer=new ResizeObserver(measure)
  observer.observe(box);measure()
  return ()=>observer.disconnect()
 },[text])
 if(!text)return <>{tr("Add keywords")}</>
 return <span className="tagPreview" ref={ref}>{splitTags(text).map((tag,i)=><span key={i}>{tag}</span>)}<i hidden>…</i></span>
}
function TagEditor({row,rows,draft,change,save,close,regenerate,busy}:{
 row:Row,rows:Row[],draft:{text:string,error?:string,suggested?:boolean},change:(text:string)=>void,save:(text:string)=>void,close:()=>void,regenerate:()=>void,busy:boolean
}){
 const [input,type]=useState(''),[index,edit]=useState(-1),[error,warn]=useState(''),[active,highlight]=useState(-1)
 const ref=useRef<HTMLInputElement>(null)
 const tags=splitTags(draft.text)
 const vocabulary=useMemo(()=>{
  const counts=new Map<string,number>()
  for(const r of rows)for(const word of splitTags(r.keywords||'')){
   const key=word.toLowerCase()
   counts.set(key,(counts.get(key)||0)+1)
  }
  return [...counts].sort((a,b)=>b[1]-a[1]).map(([word])=>word)
 },[rows])
 const prefix=input.trim().toLowerCase()
 const suggestions=prefix?vocabulary.filter(w=>w.startsWith(prefix)&&!tags.some(t=>t.toLowerCase()===w)).slice(0,7):[]
 function reset(){type('');edit(-1);highlight(-1);warn('')}
 function commit(value:string,finish=false){
  const added=splitTags(value)
  if(!added.length&&(!finish||index>=0))return warn('Enter a keyword or cancel editing.')
  const next=[...tags]
  next.splice(index<0?tags.length:index,index<0?0:1,...added)
  if(new Set(next.map(t=>t.toLowerCase())).size!==next.length)return warn('This keyword is already in the list.')
  if(next.length>49)return warn('Use up to 49 keywords.')
  if(finish&&!next.length)return warn('Add at least one keyword.')
  const result=next.join(', ')
  if(finish){save(result);return}
  change(result);reset();ref.current?.focus()
 }
 return <Modal title="Edit keywords" close={close}>
 <p>{row.original||row.name} · {tags.length} / 49</p>
 <small>{tr("Click a tag to edit it. Use × to remove it. Press Enter or comma to add.")}</small>
 <div className="tagList">{tags.map((tag,i)=><div key={i} className={index===i?'activeTag':''}>
 <button disabled={busy} onClick={()=>{edit(i);type(tag);warn('');highlight(-1);ref.current?.focus();ref.current?.select()}}>{tag}</button>
 <button disabled={busy} aria-label={say('Remove '+tag)} onClick={()=>{change(tags.filter((_,n)=>n!==i).join(', '));reset()}}>×</button></div>)}</div>
 <div className="tagAdd"><input autoFocus aria-label={tr("Keyword")} ref={ref} value={input} placeholder={tr("Add or paste keywords")} disabled={busy} onChange={e=>{type(e.target.value);highlight(-1);warn('')}} onKeyDown={e=>{
  if(e.nativeEvent.isComposing)return
  if(e.key==='Escape'&&(index>=0||input)){e.stopPropagation();e.preventDefault();reset()}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();highlight(Math.max(-1,Math.min(suggestions.length-1,active+(e.key==='ArrowDown'?1:-1))))}
  if(e.key==='Enter'||e.key===','){e.preventDefault();commit(suggestions[active]||input)}
 }}/>
 <button disabled={busy} onClick={()=>commit(input)}>{tr(index<0?'Add':'Update')}</button>
 {index>=0&&<button disabled={busy} onClick={reset}>{tr("Undo")}</button>}</div>
 {suggestions.length>0&&<div className="suggestions">{suggestions.map((s,i)=><button key={s} aria-pressed={i===active} disabled={busy} onClick={()=>commit(s)}>{s}</button>)}</div>}
 {draft.suggested&&<small>{tr("Previous ·")} {row.keywords}</small>}
 <div role="alert">{say(error||draft.error||"")}</div>
 <footer><button disabled={busy||!!input.trim()} onClick={regenerate}>{tr("↻ Regenerate")}</button>
 <button disabled={busy} onClick={close}>{tr("Cancel")}</button><button disabled={busy} className="primary" onClick={()=>commit(input,true)}>{tr("Save")}</button></footer>
 </Modal>
}

const tools={
 home:'M3 10L12 3l9 7v11H3z M9 21v-8h6v8',
 models:'M5 5h14v14H5zM9 9h6v6H9zM9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3',
 wizard:'M3 18L16 5l3 3L6 21zM12 9l3 3M6 2v6M3 5h6M19 13v6M16 16h6',
 creations:'M2 5h16v13H2zM6 22h16V9M2 15l5-5 4 4 2-2 5 5M13 8h.2',
 gallery:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 cards:'M3 3h18v7H3zM3 14h18v7H3zM9 3v7M9 14v7',
 ready:'M20 12v8H4V4h11M9 10l4 4 8-9',
 rename:'M4 15 16 3l5 5L9 20l-6 1zM13 6l5 5M14 21h7',
 upscale:'M14 3h7v7M21 3l-7 7M10 21H3v-7M3 21l7-7',
 more:'M5 12h.5M12 12h.5M19 12h.5',
 chevron:'M5 9l7 7 7-7',
 library:'M3 6h7l2 2h9v12H3z M3 6V4h7l2 2h7v2',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
 create:'M10 3q0 9 9 9-9 0-9 9 0-9-9-9 9 0 9-9ZM19 2v6M16 5h6M18 17v5M15.5 19.5h5',
 shop:'M3 10l2-6h14l2 6q-3 4-6 0-3 4-6 0-3 4-6 0ZM5 12v8h14v-8M10 20v-5h4v5',
 export:'M4 15v5h16v-5M12 3v12M7 8l5-5 5 5',
 settings:'M4 7h9m4 0h3M4 17h3m4 0h9M17 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M11 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 logout:'M10 4H4v16h6M9 12h12m-5-5 5 5-5 5',
 left:'M3 4h18v16H3zM9 4v16',
 right:'M3 4h18v16H3zM15 4v16',
 bottom:'M3 4h18v16H3zM3 15h18',
 image:'M3 4h18v16H3zM3 17l6-6 4 4 3-3 5 5M16 8h.1',
 plus:'M12 4v16M4 12h16',
 import:'M4 15v5h16v-5M12 3v12M7 10l5 5 5-5',
 close:'M6 6l12 12M6 18 18 6',
 table:'M3 4h18v16H3zM3 9h18M3 14h18M10 9v11'
}
function Glyph({k}:{k:keyof typeof tools}){return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={tools[k]}/></svg>}
type LibraryAction={icon:keyof typeof tools,label:string,hint?:string,run:()=>void,disabled:boolean}
function actionButton({icon,label,hint,run,disabled}:LibraryAction){
 return <button key={label} aria-label={say(label)} data-tip={tr(hint||label)} disabled={disabled} onClick={run}><Glyph k={icon}/><span>{say(label)}</span></button>
}
function ActionMenu({exports=false,items}:{exports?:boolean,items:LibraryAction[]}){
 const id=exports?'library-export':'library-more'
 const trigger=useRef<HTMLButtonElement>(null)
 const panel=useRef<HTMLDivElement>(null)
 const label=exports?'Export':'More actions'
 function position(){
  const menu=panel.current,button=trigger.current
  if(!menu||!button||!menu.matches(':popover-open'))return
  const box=button.getBoundingClientRect()
  if(!box.width){menu.hidePopover();return}
  menu.style.left=Math.max(6,box.right-menu.offsetWidth)+'px'
  menu.style.top=Math.max(6,Math.min(box.bottom+5,innerHeight-menu.offsetHeight-6))+'px'
 }
 useEffect(()=>{
  const observer=new ResizeObserver(position)
  observer.observe(trigger.current!.closest('.bar')!)
  window.addEventListener('resize',position)
  return ()=>{observer.disconnect();window.removeEventListener('resize',position)}
 },[])
 return <div className={exports?'exportActions':'moreActions'}>
 <button ref={trigger} popoverTarget={id} className={exports?'primary':''} aria-label={tr(label)} data-tip={tr(exports?(items.every(a=>a.disabled)?'Select ready images to export':'Export options'):label)} disabled={exports&&items.every(a=>a.disabled)}>
 <Glyph k={exports?'export':'more'}/>{exports&&<><span>{tr("Export")}</span><Glyph k="chevron"/></>}</button>
 <div ref={panel} id={id} popover="auto" className="actionList" aria-label={tr(label)} onToggle={position}
 onKeyDown={e=>{
  if(!['ArrowDown','ArrowUp'].includes(e.key))return
  e.preventDefault()
  const buttons=Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('button:enabled'))
  const i=buttons.indexOf(document.activeElement as HTMLButtonElement)
  buttons[e.key==='ArrowDown'?(i+1)%buttons.length:i<=0?buttons.length-1:i-1]?.focus()
 }}>
 {items.map(item=>actionButton({...item,run:()=>{panel.current?.hidePopover();item.run()}}))}
 </div></div>
}
// Measure a bounded sample once per result set, so pages share the same widths.
function columnLayout(rows:Row[],compact:boolean,status:(r:Row)=>string){
 const ctx=document.createElement('canvas').getContext('2d')
 if(ctx)ctx.font='12px "Segoe UI", sans-serif'
 const width=(text:string)=>Math.ceil(ctx?.measureText(text.slice(0,180)).width??text.length*6)
 let filename=95,category=100,title=130,keywords=125,state=60,dimensions=78
 for(const row of rows.slice(0,120)){
  filename=Math.max(filename,width(row.exportName||row.original||row.name)+12)
  category=Math.max(category,width(tr(categoryName(row.category)))+40)
  title=Math.max(title,width(row.title||'')/2+48)
  keywords=Math.max(keywords,width(row.keywords||'')/2+48)
  state=Math.max(state,width(tr(status(row)))+22)
  dimensions=Math.max(dimensions,width(row.width+'×'+row.height)+10)
 }
 return (root:HTMLDivElement,scale:number)=>{
  const available=Math.floor(root.clientWidth/scale)
  const image=available<250?42:compact?59:70
  const statusWidth=Math.min(state,82)
  const size=available>=785?Math.min(dimensions,98):0
  const remaining=available-28-image-statusWidth-size
  const cat=available>=685?Math.min(category,Math.floor(remaining*.19),138):0
  const content=remaining-cat
  const file=available<390?Math.max(1,content):Math.min(filename,Math.floor(content*(available<535 ? .39 : .27)))
  const space=Math.max(0,content-file)
  // Give titles enough room for two lines, then favour the keyword preview.
  const titleBudget=Math.min(space*.59,Math.max(space*.40,space-keywords,title))
  const tags=available>=535?Math.round(space-titleBudget):0
  const widths=[28,image,file,statusWidth,size,space-tags,tags,cat]
  const table=root.querySelector('table')!
  widths.forEach((value,i)=>{
   const cell=table.tHead!.rows[0].cells[i]
   cell.style.width=value+'px'
   table.classList.toggle('omit'+(i+1),!value)
  })
 }
}
function ImageCanvas({row,label}:{row:Row,label:string}){
 const viewport=useRef<HTMLDivElement>(null)
 const [zoom,scale]=useState(0)
 const drag=useRef<{x:number,y:number,left:number,top:number,moved:boolean}|null>(null)
 function resize(value:number,x?:number,y?:number){
  const el=viewport.current,img=el?.querySelector('img')
  if(!el||!img)return
  const box=el.getBoundingClientRect(),r=img.getBoundingClientRect()
  const px=x??box.left+box.width/2,py=y??box.top+box.height/2
  const fx=(px-r.left)/r.width,fy=(py-r.top)/r.height
  scale(value)
  requestAnimationFrame(()=>{
   const next=img.getBoundingClientRect()
   el.scrollBy(next.left+fx*next.width-px,next.top+fy*next.height-py)
  })
 }
 function step(delta:number,x?:number,y?:number){
  const current=zoom||(viewport.current?.querySelector('img')?.clientWidth||row.width)/row.width
  resize(Math.max(.05,Math.min(8,current*(delta>0?1.25:.8))),x,y)
 }
 useEffect(()=>{
  const el=viewport.current!
  function wheel(e:WheelEvent){if(e.deltaY){e.preventDefault();step(-e.deltaY,e.clientX,e.clientY)}}
  el.addEventListener('wheel',wheel,{passive:false})
  return ()=>el.removeEventListener('wheel',wheel)
 })
 return <section className="imageViewport">
 <div className="imageScale"><button onClick={()=>resize(0)}>{tr('Fit')}</button><button onClick={()=>step(-1)} aria-label={tr("Zoom out")} data-tip={tr("Zoom out")}>−</button>
 <button onClick={()=>resize(1)} data-tip={tr("Actual size")}>{zoom?Math.round(zoom*100)+'%':'1:1'}</button>
 <button onClick={()=>step(1)} aria-label={tr("Zoom in")} data-tip={tr("Zoom in")}>+</button></div>
 <div className="panView" ref={viewport} dir="ltr" onKeyDown={e=>{if(e.key==='Escape')resize(0)}}>
 <button data-tip={tr('Click to zoom. Drag when enlarged.')} aria-label={tr(zoom?'Fit image':'Zoom image')} className={zoom?'actual':'fit'}
 style={zoom?{width:row.width*zoom,height:row.height*zoom}:{width:'min(100%, '+row.width+'px, '+(row.width/row.height*100)+'cqh)',aspectRatio:row.width+'/'+row.height}}
 onPointerDown={e=>{const el=viewport.current!;drag.current={x:e.clientX,y:e.clientY,left:el.scrollLeft,top:el.scrollTop,moved:false};e.currentTarget.setPointerCapture(e.pointerId)}}
 onPointerMove={e=>{const d=drag.current;if(!d||!e.buttons||!zoom)return
 if(Math.hypot(e.clientX-d.x,e.clientY-d.y)>4)d.moved=true
 if(d.moved)viewport.current!.scrollTo(d.left+d.x-e.clientX,d.top+d.y-e.clientY)}}
 onClick={e=>{if(!drag.current?.moved||!e.detail)resize(zoom?0:1,e.detail?e.clientX:undefined,e.detail?e.clientY:undefined);drag.current=null}}>
 <img draggable={false} src={api+'?full='+row.id} alt={label}/></button></div>
 </section>
}

function Creations({rows,open,create,language}:{rows:Row[],open:(row:Row)=>void,create:()=>void,language:string}){
 const [now,tick]=useState(()=>new Date())
 useEffect(()=>{
  const tomorrow=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1)
  const timer=setTimeout(()=>tick(new Date()),Math.max(1,tomorrow.getTime()-Date.now()+100))
  return ()=>clearTimeout(timer)
 },[now])
 const groups=useMemo(()=>{
  const timestamp=(r:Row)=>r.generatedAt||r.fileTime||0
  const byDate=new Map<string,Row[]>()
  for(const r of [...rows].sort((a,b)=>timestamp(b)-timestamp(a))){
   const key=creationGroup(timestamp(r),now)
   if(!byDate.has(key))byDate.set(key,[])
   byDate.get(key)!.push(r)
  }
  return [...byDate]
 },[rows,now])
 const format=new Intl.DateTimeFormat(language==='he'?'he-IL':'en-US',{dateStyle:'medium',timeStyle:'short'})
 return <div className="creations">
 <div className="creationHead"><h2>{tr('Creations')} <small>({rows.length})</small></h2><button className="blue" onClick={create}><Glyph k="create"/>{tr('Create images')}</button></div>
 {!rows.length&&<p>{tr('Images you generate will appear here, grouped by date.')}</p>}
 {groups.map(([key,items])=><details open key={key}>
 <summary data-tip={tr('Expand or collapse this date group')}>{tr(key)} <small>({items.length})</small></summary>
 <div className="creationGrid">{items.map(row=>{
  const label=row.exportName||row.original||row.name
  const date=row.generatedAt||row.fileTime
  const info=[label,row.title,date&&((row.generatedAt?'':tr('Estimated')+' · ')+format.format(date)),
   row.width+' × '+row.height+' px · '+(row.width*row.height/1e6).toFixed(2)+' MP',row.category&&tr(categoryName(row.category)),row.keywords].filter(Boolean).join('\n')
  return <div className="creationTile" key={row.id}>
   <button className="openCreation" aria-label={tr('Open image')+' · '+label} onClick={()=>open(row)}><img loading="lazy" alt={label} src={preview(row.id)}/></button>
   <button className="creationInfo" aria-label={tr('Image details')+' · '+label} data-tip={info}><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7v2"/></svg></button>
  </div>
 })}</div></details>)}
 </div>
}

function Workspace({edition,settings,keysSet,persist,logout}:{edition:string,settings:Settings,keysSet:string[],persist:(s:Settings)=>Promise<void>,logout:()=>void}){
 const [packing,lockPack]=useState(false)
 const [etsyOpen,setEtsyOpen]=useState(false),[pack,setPack]=useState<string[]>([]),[packVersion,renewPack]=useState(0)
 const [rows,setRows]=useState<Row[]>([]),[selected,setSelected]=useState<string[]>([]),[filter,setFilter]=useState('All')
 const [message,note]=useState(''),[busy,setBusy]=useState(false)
 const {provider}=settings,model=unassigned(settings,'vision')||unassigned(settings,'metadata')?'':settings.model,target=Number(settings.target),size=Number(settings.size)
 const [editing,edit]=useState(''),[query,search]=useState(''),[detail,inspect]=useState<Row|null>(null)
 const [layout,switchTo]=useState(''),[mobile,small]=useState(false)
 const [prompt,ask]=useState<{text:string,finish:(v:boolean)=>void}|null>(null)
 function approve(text:string){return new Promise<boolean>(finish=>ask({text,finish:v=>{ask(null);finish(v)}}))}
 useEffect(()=>{
  const mq=matchMedia('(max-width:760px)')
  const resize=()=>small(mq.matches)
  resize();mq.addEventListener('change',resize)
  return ()=>mq.removeEventListener('change',resize)
 },[])
 const view=layout||(settings.view==='Auto'?(mobile?'Cards':'Table'):settings.view)
 const picker=useRef<HTMLInputElement>(null)
 async function refresh(){const response=await fetch(api,{cache:'no-store'});if(response.status===401)location.reload();if(!response.ok)throw Error('Local server unavailable');const data:Row[]=await response.json();setRows(data);return data}
 const [welcome,home]=useState(settings.showWelcome!=='off')
 const [wizard,guide]=useState(false)
 function launchWizard(){home(false);guide(true)}
 const [opening,setOpening]=useState(true)
 useEffect(()=>{refresh().catch(e=>note(e.message)).finally(()=>setOpening(false))},[])
 const incomplete=(r:Row)=>!r.title||!r.keywords||!r.category
 const status=(r:Row)=>r.alpha||r.issue?'Review':incomplete(r)?'Pending':r.width*r.height<target*1e6?'Too small':'Ready'
 const visible=rows.filter(r=>(filter==='All'||status(r)===filter)&&[r.name,r.original,r.exportName,r.title,r.keywords,categoryName(r.category)].join(' ').toLowerCase().includes(query.toLowerCase().trim()))
 const ready=rows.filter(r=>status(r)==='Ready')
 const chosen=rows.filter(r=>selected.includes(r.id))
 const [tabs,setTabs]=useState<string[]>([]),[tab,setTab]=useState(''),[cursor,focusFile]=useState('')
 const [history,setHistory]=useState<string[]>([])
 const find=useRef<HTMLInputElement>(null)
 useEffect(()=>{if(message)setHistory(h=>[...h.slice(-99),message])},[message])
 const creating=tab==='creation',browsing=tab==='creations',selling=tab==='etsy'
 const [hasCreations,setHasCreations]=useState(false)
 const [fromCreations,setFromCreations]=useState<string[]>([])
 const generated=useMemo(()=>rows.filter(row=>row.generated),[rows])
 function browseCreations(){setHasCreations(true);setTab('creations')}
 const active=rows.find(r=>r.id===tab)
 const packed=useMemo(()=>rows.filter(r=>pack.includes(r.id)),[rows,pack])
 const fitColumns=useMemo(()=>view==='Table'&&typeof document!=='undefined'
  ?columnLayout(visible,settings.density==='Compact',status):undefined,
  [rows,filter,query,target,view,settings.density,settings.language])
 const {shown,scope,scroller,pageKey,controls,pages,modes}=useLibraryNavigation(visible,view,filter,query,creating||browsing||selling||!!active,settings.density,settings.libraryNavigation,value=>persist({libraryNavigation:value}),note,fitColumns)
 const all=scope.length>0&&scope.every(r=>selected.includes(r.id))
 async function run(files:File[]=[]){
  if(busy)return
  setBusy(true)
  let added=0,skipped=0,failed=0
  try{
   const csv=(f:File)=>Number(/\.csv$/i.test(f.name))
   const sheets=files.filter(csv)
   files=files.filter(f=>!csv(f))
   if(sheets.length&&!await approve('Replace matching metadata with imported CSV values?'))return
   const imported=new Set<string>()
   let matched=0
   for(const [i,f] of files.entries()){
    note('Importing '+(i+1)+' / '+files.length+' · '+f.name)
    const result=await (await request(f)).json()
    for(const id of result.imported)imported.add(id)
    added+=result.added;skipped+=result.duplicates;failed+=result.errors.length
   }
   if(sheets.length){
    const form=new FormData()
    for(const sheet of sheets)form.append('csv',sheet)
    const response=await fetch(api+'?csv=1&includeIds=1',{method:'POST',headers:{'x-ost':'local'},body:form})
    const result=await response.json()
    if(!response.ok)throw Error(result.error)
    for(const id of result.imported)imported.add(id)
    matched=result.matched
   }
   const data=await refresh()
   last([...imported])
   note(matched+' CSV matches · '+added+' added · '+skipped+' duplicates · '+failed+' unsupported · '+data.filter(r=>r.issue).length+' need review')
  }catch(e){note((e as Error).message);await refresh().catch(()=>{})}finally{setBusy(false)}
 }
 const queue=useTaskQueue(note)
 const [panel,selectPanel]=useState<'jobs'|'log'>('jobs')
 function showQueue(){selectPanel('jobs');setOutput(true)}
 async function processSelected(action:string){
  setBusy(true)
  try{
   if(action==='cloud'){
    const batch=chosen.length?chosen:rows.filter(r=>incomplete(r)&&r.metadataSource!=='csv'&&r.metadataSource!=='manual')
    if(!batch.length)throw Error('No pending images. Use the refresh icon to update an individual field.')
    if(batch.some(r=>r.metadataSource==='csv'))throw Error('CSV rows are protected. Use the refresh icon for an individual field.')
    if(!await approve('Send '+batch.length+' previews to '+provider+' / '+model+'? Charges may apply. Successful results replace existing metadata.'))return
    queue.add('Analyze · '+provider+' / '+model,batch.length,batch.map(r=>'cloud:'+r.id),async task=>{
     for(const [i,r] of batch.entries()){
      await task.before(labelOf(r))
      await request({action,id:r.id,size,provider,model:model.trim(),previous:[r.title??null,r.category??null,r.keywords??null,r.metadataSource??null]})
      task.completed(i+1)
      await refresh()
     }
    })
    showQueue()
   }else if(action==='sftp'){
    const {destination}=await (await request({action:'destination'})).json()
    if(!await approve('Upload '+chosen.length+' processed JPEGs and matching CSV to '+destination+' in a new folder?'))return
    const {folder}=await (await request({action,ids:selected,target,destination})).json()
    note('Uploaded to '+destination+' / '+folder)
   }else if(action==='export'){
    note('Preparing ZIP…')
    await downloadBatch(selected);note('ZIP prepared · '+selected.length+' images and CSV')
   }else{
    const smallImages=chosen.filter(r=>!r.alpha&&r.width*r.height<target*1e6)
    if(!smallImages.length)throw Error('Select a non-transparent image below the target size.')
    if(!vertexReady)throw Error('Configure Vertex AI in Settings for cloud upscaling.')
    if(!await approve('Send '+smallImages.length+' full images to Vertex Imagen ('+region+') for cloud upscaling? Charges may apply. Originals and CSV data are preserved.'))return
    queue.add('Upscale · Vertex · '+target+' MP',smallImages.length,smallImages.map(r=>'upscale:'+r.id),async task=>{
     for(const [i,r] of smallImages.entries()){
      await task.before(labelOf(r))
      await request({action,id:r.id,target})
      task.completed(i+1)
      await refresh()
     }
    })
    showQueue()
   }
  }catch(e){note((e as Error).message)}finally{setBusy(false)}
 }

 const [studio,openStudio]=useState(false),[brief,setBrief]=useState('')
 const [options,configureStudio]=useState(()=>studioOptions(settings))
 const [prompts,setPrompts]=useState<PlanItem[]>([]),[planning,waitPlan]=useState(false),[problem,explain]=useState('')
 const [remember,setRemember]=useState(false)
 const roles=modelOptions(settings)
 const {provider:generator,model:imageModel}=resolveImage(provider,roles.generator,roles.generator==='Auto'&&roles.imageModel==='Auto'&&imageChoices(provider).includes(model)?model:roles.imageModel)
 const {ratio,autoMeta,autoScale,autoZip}=options
 const resolution=generator==='Flow'&&options.resolution!=='2K'?'1K':options.resolution
 const dimensions=outputOptions(generator,imageModel)
 const supportedSize=dimensions.ratios.includes(ratio)&&dimensions.sizes.includes(resolution)
 const [automaticFlow,automateFlow]=useState(false)
 const [flowStep,setFlowStep]=useState<FlowStep|null>(null)
 function flowFiles(text:string,count:number){
  return new Promise<File[]>(resolve=>setFlowStep({text,count,finish:files=>{setFlowStep(null);resolve(files)}}))
 }
 async function importFlow(file:File){
  const r=await fetch(api+'?flowResult=1',{method:'POST',headers:{'x-ost':'local'},body:file})
  if(!r.ok)throw Error((await r.json()).error)
  return r.json()
 }
 const [actual,showActual]=useState('')

 const ideas=Number(options.ideas),variants=Number(options.variants),total=ideas*variants
 const {writer,writerModel}=writerFor(provider,model,roles)
 const plan={ideas,variants,brief,ratio,audience:options.audience,style:options.style,avoid:options.avoid}
 const needsPlan=!prompts.length&&(total>1||!brief.trim())
 const region=settings.GOOGLE_CLOUD_LOCATION&&settings.GOOGLE_CLOUD_LOCATION!=='global'?settings.GOOGLE_CLOUD_LOCATION:'us-central1'
 const configured=(p:string)=>isConfigured(p,settings,keysSet)
 const vertexReady=roleEnabled('Vertex','image',settings)&&configured('Vertex')
 const canPlan=!unassigned(settings,'plan')&&(writer!=='Gemini CLI'||keysSet.includes('GEMINI_API_KEY'))&&roleEnabled(writer,'plan',settings)&&(cliWriters.includes(writer)||!!writerModel&&configured(writer))
 const validCount=Number.isInteger(total)&&total>=1&&total<=100
 const metaReady=!unassigned(settings,'metadata')&&(settings.metadataModel?configured(settings.metadataProvider)&&permitted(settings,settings.metadataProvider,'metadata'):permitted(settings,provider,'metadata'))
 const generatorReady=!unassigned(settings,'image')&&roleEnabled(generator,'image',settings)&&!!imageModel&&configured(generator)
 const visionReady=roleEnabled(provider,'vision',settings)&&!!model.trim()&&configured(provider)
 const runMeta=autoMeta&&metaReady&&visionReady
 const runScale=autoScale&&vertexReady
 const omissions=[
  autoMeta&&!runMeta&&tr(!metaReady?'Metadata is unavailable. Analysis and automatic naming will be skipped.':'Image recognition is unavailable. Metadata and automatic naming will be skipped.'),
  autoScale&&!runScale&&tr('Vertex Imagen is unavailable. Images will keep their original dimensions.')
 ].filter(Boolean).join(' ')
 const blocker=!validCount?tr('Choose up to 100 images per batch.'):
  !generatorReady?tr('Select and connect an image generator in AI models.'):
  !supportedSize?tr('Choose a supported aspect ratio and resolution in Output & style.'):
  needsPlan&&!canPlan?tr('Connect a prompt writer or enter a direct prompt for one image.'):
  prompts.some(p=>!p.text.trim())?tr('Fill in the empty prompts before creating images.'):''
 const canCreate=!blocker
 async function planBatch(task?:Progress):Promise<PlanItem[]>{
  const all:PlanItem[]=[]
  const group=Math.floor(20/variants)
  for(let offset=0;offset<ideas;offset+=group){
   if(task)await task.before('Planning prompts · '+(offset+1)+' / '+ideas)
   else if(stop.current)throw Error('Stopped before generation.')
   const previous=Array.from(new Set(all.map(p=>p.topic))).join(', ').slice(-880)
   const next={...plan,ideas:Math.min(group,ideas-offset),brief:brief+(previous?' Avoid repeating prior topics: '+previous:'')}
   const result=await (await request({action:'plan',provider:writer,model:writerModel,plan:next})).json()
   all.push(...result.prompts)
  }
  if(new Set(all.map(p=>p.text.trim().toLowerCase())).size!==total)throw Error('Repeated prompts. Try a broader brief.')
  return all
 }
 async function previewPlan(){
  stop.current=false;waitPlan(true);explain('')
  try{setPrompts(await planBatch())}catch(e){explain((e as Error).message)}finally{waitPlan(false)}
 }
 async function downloadBatch(ids:string[]){
  const response=await request({action:'export',ids,target})
  const a=document.createElement('a');a.href=URL.createObjectURL(await response.blob());a.download='OSTools.zip';a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),60000)
 }
 async function createBatch(){
  if(busy||!validCount||!canCreate)return
  const flowConfirmation=generator==='Flow'&&automaticFlow?tr('Fill prompts in the paired Flow project? Press Send in Flow for each image. Check the account first. Generation can consume credits.')+' × '+total:''
  const confirmation=[omissions,flowConfirmation,omissions&&tr('Continue without these steps for this batch only?')].filter(Boolean).join(' ')
  if(confirmation&&!await approve(confirmation))return
  if(remember){
   setBusy(true)
   try{await persist({studioDefaults:JSON.stringify(options)})}
   catch(e){note((e as Error).message);return}
   finally{setBusy(false)}
  }
  queue.add('Create · '+generator+' / '+imageModel+' · '+ratio+' · '+resolution,total,[],async task=>{
  setBatchSize(total);setProducing(true);setMade(0)
  const created:string[]=[]
  if(omissions)task.warn(omissions)
  let analyze=runMeta,upscale=runScale
  try{
   const direct=[brief,options.style,options.audience,options.avoid&&'Exclude '+options.avoid].filter(Boolean).join('. ')
   const batch=prompts.length?prompts:needsPlan?await planBatch(task):[{text:direct}]
   if(batch.length!==total||batch.some(p=>!p.text.trim()||p.text.length>4000))throw Error('Check prompt lengths and count.')

   let pending:File[]=[]
   for(let i=1;i<=total;i++){
    const progress=i+' / '+total
    if(generator==='Flow'&&automaticFlow){
     await task.before('Google Flow · '+progress)
     pending=[await runFlow(task,'Generate exactly one image using '+displayModel(imageModel)+', aspect ratio '+ratio+', requested resolution '+resolution+'. One original only. '+batch[i-1].text.trim(),progress)]
    }else if(generator==='Flow'&&!pending.length){
     const chunk=batch.slice(i-1,i+3)
     await task.before('Waiting for Google Flow downloads '+progress)
     const text='Generate '+(chunk.length===1?'one image':chunk.length+' separate images')+' using '+displayModel(imageModel)+', aspect ratio '+ratio+', requested resolution '+resolution+'. One image per prompt. No collage.\n'+chunk.map((p:{text:string},j:number)=>(j+1)+'. '+p.text.trim()).join('\n')
     pending=await flowFiles(text,chunk.length)
     if(!pending.length)throw Error('Flow import cancelled')
    }
    await task.before((generator==='Flow'?'Importing Flow image ':'Creating image ')+progress)
    const {row,added}:{row:Row,added:boolean}=generator==='Flow'?await importFlow(pending.shift()!):await (await request({action:'createImage',prompt:batch[i-1].text.trim(),provider:generator,model:imageModel,ratio,resolution})).json()
    if(!added)throw Error('Duplicate result. Existing image and metadata preserved.')
    created.push(row.id);last([...created])
    showActual(row.width+' × '+row.height+' px · '+(row.width*row.height/1e6).toFixed(2)+' MP')
    setMade(created.length)
    if(created.length===1)setHasCreations(true)
    await refresh()
    if(analyze){
     await task.before('Analyzing preview '+progress)
     try{
      await request({action:'cloud',id:row.id,provider,model:model.trim(),size,previous:[row.title??null,row.category??null,row.keywords??null,row.metadataSource??null]})
      const library=await refresh();const current=library.find(r=>r.id===row.id)
      if(current?.title&&current.metadataSource==='cloud'&&!current.exportName){
       await task.before('Naming '+progress)
       const name=uniqueNames(library,[{id:row.id,text:current.title}])[0]
       await request({action:'rename',changes:[{id:row.id,text:current.title,previous:current.name,expected:name}]})
      }
     }catch(e){
      if(!(e instanceof Error))throw e
      analyze=false
      task.warn('Metadata or naming stopped at '+progress+' · '+e.message)
     }
    }
    if(upscale&&row.width*row.height<target*1e6){
     await task.before('Upscaling in Vertex AI '+progress)
     try{await request({action:'upscale',id:row.id,target})}
     catch(e){
      if(!(e instanceof Error))throw e
      upscale=false
      task.warn('Upscaling stopped at '+progress+' · '+e.message)
     }
    }
    task.completed(i)
    await refresh()
   }
   if(autoZip){
    await task.before('ZIP export')
    const library=await refresh()
    if(library.filter(r=>created.includes(r.id)&&status(r)==='Ready').length!==total){
     task.warn('ZIP skipped. Review metadata and image sizes in the library.')
    }else{
     try{await downloadBatch(created)}
     catch(e){if(!(e instanceof Error))throw e;task.warn('ZIP export failed · '+e.message)}
    }
   }
  }finally{setProducing(false);await refresh().catch(()=>{})}
  })
 }
 const [draft,changeDraft]=useState<{id:string,field:Field,text:string,error?:string,suggested?:boolean}|null>(null)
 const [sending,send]=useState(false)
 async function begin(row:Row,field:Field,regenerate=false){
  if(sending||busy)return
  const current=draft?.id===row.id&&draft.field===field
  if(draft&&!current&&!await approve('Discard your unsaved field change?'))return
  const edit=current?draft!:{id:row.id,field,text:String(row[field]??'')}
  changeDraft(edit)
  if(!regenerate)return
  if(!model.trim())return changeDraft({...edit,error:'Choose a vision model in Settings → AI models first.'})
  if(!await approve('Send one '+size+' px preview to '+provider+' / '+model+' for a new '+field+'? Charges may apply. Review the suggestion before saving.'))return
  send(true);setBusy(true)
  try{
   const result=await (await request({action:'suggest',id:row.id,field,provider,model:model.trim(),size})).json()
   changeDraft({...edit,text:String(result.value),error:'',suggested:true})
  }catch(e){changeDraft({...edit,error:(e as Error).message})}
  finally{send(false);setBusy(false)}
 }
 async function saveField(row:Row,override?:string){
  if(!draft||busy)return
  const {field,text}=draft
  setBusy(true)
  try{
   const value=field==='category'?Number(text):override??text
   const updated:Row=await (await request({action:'edit',id:row.id,field,value,previous:row[field]??null})).json()
   setRows(old=>old.map(r=>r.id===row.id?updated:r))
   if(detail?.id===row.id)inspect(updated)
   changeDraft(null);note('Saved '+field+' · '+(row.original||row.name))
  }catch(e){changeDraft({...draft,error:(e as Error).message})}
  finally{setBusy(false)}
 }
 const [inPanel,editPanel]=useState(false)
 function cell(row:Row,field:Field,inDialog=false,panel=false){
  const text=field==='category'?tr(categoryName(row.category)):row[field]||say('Add '+field)
  const refreshButton=<button className="regen" data-tip={tr("Regenerate this field with AI")} disabled={busy} aria-label={say('Regenerate '+field)} onClick={()=>{editPanel(panel);begin(row,field,true)}}>↻</button>
  if(field==='keywords'||!draft||draft.id!==row.id||draft.field!==field||!!detail!==inDialog||(!inDialog&&inPanel!==panel))
   return <div className="meta"><button className="value" disabled={busy} aria-label={say('Edit '+field)+' · '+text} onClick={()=>{editPanel(panel);begin(row,field)}}>{field==='keywords'?<TagPreview key={text} text={row.keywords||''}/>:text}</button>{refreshButton}</div>
  return <div className="editor" onKeyDown={e=>{
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();if(!busy)changeDraft(null)}
   if(e.key==='Enter'&&e.target instanceof HTMLTextAreaElement&&!e.nativeEvent.isComposing){e.preventDefault();saveField(row)}
  }}>
   <small>{tr(draft.suggested?'AI suggestion · review before saving':field)}</small>
   {field==='category'?<Choice label="Category" options={categories} value={categoryName(Number(draft.text))} change={v=>changeDraft({...draft,text:String(categories.indexOf(v)+1),error:''})}/>:
   <textarea autoFocus aria-label={tr(field)} disabled={busy} rows={3} value={draft.text} onChange={e=>changeDraft({...draft,text:e.target.value,error:''})}/>}
   {draft.suggested&&<small>{tr("Previous ·")} {text}</small>}
   {draft.error&&<div role="alert">{say(draft.error)}</div>}
   <div className="editActions"><button disabled={busy} className="primary" onClick={()=>saveField(row)}>{tr("Save")}</button><button disabled={busy} onClick={()=>changeDraft(null)}>{tr("Cancel")}</button>{refreshButton}</div>
   {sending&&<small>{tr("Generating…")}</small>}
  </div>
 }
 const tagRow=draft?.field==='keywords'?rows.find(r=>r.id===draft.id):undefined
 const [check,reportCheck]=useState<Check|null>(null)
 const blocked=busy||!chosen.length||chosen.some(r=>status(r)!=='Ready')
 const selectBox=(r:Row)=><input type="checkbox" aria-label={r.name} disabled={busy} checked={selected.includes(r.id)} onChange={e=>setSelected(e.target.checked?[...selected,r.id]:selected.filter(id=>id!==r.id))}/>
 function libraryClick(event:React.MouseEvent<HTMLElement>,row:Row){
  focusFile(row.id)
  const target=event.target
  // Only the layout surface itself opens details. Child controls keep their own actions.
  if(target instanceof Element&&target.matches('tr,td,article,.assetText,.assetState,.assetInfo'))inspect(row)
 }
 const picture=(r:Row)=><button className="picture" data-tip={tr("Open in a zoomable tab")} aria-label={say('Preview '+r.name)} onClick={e=>{e.stopPropagation();openFile(r)}}><img loading="lazy" alt="" src={preview(r.id)}/></button>
 const [lastIds,last]=useState<string[]>([])
 const [batchSize,setBatchSize]=useState(0)
 const [made,setMade]=useState(0)
 const [producing,setProducing]=useState(false)
 const [rename,propose]=useState<{row:Row,text:string}[]>([])
 const [progress,report]=useState('')
 const stop=useRef(false)
 function startNames(batch:Row[]){
  if(batch.length>5000)return note('Select up to 5000 images.')
  report('')
  propose(batch.map(row=>({row,text:row.exportName||row.title||row.original||row.name})))
 }
 const proposed=uniqueNames(rename.length?rows:[],rename.map(({row,text})=>({id:row.id,text})))
 async function suggestNames(){
  if(!model.trim())return report('Set a vision model in Settings → AI models first.')
  if(!await approve('Send '+rename.length+' image previews to '+provider+' / '+model+' for filename suggestions? Charges may apply. No metadata will change.'))return
  stop.current=false;setBusy(true)
  try{
   for(const [i,{row}] of rename.entries()){
    if(stop.current)break
    report('Generating '+(i+1)+' / '+rename.length)
    const {value}=await (await request({action:'suggest',field:'filename',id:row.id,size,model:model.trim(),provider})).json()
    propose(old=>old.map(item=>item.row.id===row.id?{...item,text:value}:item))
   }
   report(stop.current?'Stopped. Review the suggestions below.':'Review the names before applying.')
  }catch(e){report((e as Error).message)}finally{setBusy(false)}
 }
 async function saveNames(){
  setBusy(true)
  try{
   const changes=rename.map(({row,text},i)=>({id:row.id,text,expected:proposed[i],previous:row.exportName||row.name}))
   await request({action:'rename',changes})
   await refresh();note('Saved '+changes.length+' export filenames');propose([])
  }catch(e){report((e as Error).message)}finally{setBusy(false)}
 }
 const [filesPane,setFilesPane]=useState(true),[propsPane,setPropsPane]=useState(true),[output,setOutput]=useState(false)
 const [leftWidth,setLeftWidth]=useState(208),[rightWidth,setRightWidth]=useState(280)
 const current=active||(browsing?generated.find(r=>r.id===cursor)||generated[0]:shown.find(r=>r.id===cursor)||shown[0])
 const labelOf=(r:Row)=>r.exportName||r.original||r.name
 function openFile(r:Row){
  setFromCreations(old=>browsing?[...old.filter(id=>id!==r.id),r.id]:old.filter(id=>id!==r.id))
  setTabs(t=>t.includes(r.id)?t:[...t,r.id]);focusFile(r.id);setTab(r.id);requestAnimationFrame(()=>document.querySelector('.desk .tabs [aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'}));if(mobile)setFilesPane(false)}
 function closeFile(id:string){setTabs(t=>t.filter(i=>i!==id));if(tab===id)setTab(hasCreations&&fromCreations.includes(id)?'creations':'');setFromCreations(old=>old.filter(i=>i!==id))}
 function resizePanel(side:'left'|'right',e:React.PointerEvent<HTMLDivElement>){
  if(!e.currentTarget.hasPointerCapture(e.pointerId))return
  if(side==='left')setLeftWidth(Math.max(156,Math.min(340,(document.dir==='rtl'?innerWidth-e.clientX:e.clientX)-48)))
  else setRightWidth(Math.min(440,Math.max(236,document.dir==='rtl'?e.clientX:innerWidth-e.clientX)))
 }
 function library(s='All'){setTab('');setFilter(s);search('');if(mobile)setFilesPane(false)}
 function launchStudio(){
  if(!studio){configureStudio(studioOptions(settings));setPrompts([]);explain('');openStudio(true)}
  setTab('creation')
 }
 useEffect(()=>{document.querySelector('.desk .tabs [aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'})},[tab])
 function showSearch(){setTab('');find.current?.focus();find.current?.select()}
 useEffect(()=>{
  const key=(e:KeyboardEvent)=>{
   if(document.querySelector('dialog[open]')||!e.ctrlKey)return
   const k=e.key.toLowerCase()
   if(!['b','j','f','o'].includes(k))return
   e.preventDefault()
   if(k==='b')setFilesPane(v=>!v)
   if(k==='j')setOutput(v=>!v)
   if(k==='f')showSearch()
   if(k==='o'&&!busy)picker.current?.click()
  }
  window.addEventListener('keydown',key)
  return ()=>window.removeEventListener('keydown',key)
 },[busy])
 const icon=(k:keyof typeof tools,title:string,act:()=>void,pressed?:boolean,disabled=false)=><button type="button" className="tool" data-tip={tr(title)} aria-label={tr(title)} aria-pressed={pressed} disabled={disabled} onClick={act}><Glyph k={k}/></button>
 const showLeft=filesPane&&!mobile,showRight=propsPane&&!mobile

 const name=(r:Row)=><button className="filename" onClick={()=>openFile(r)}>{r.exportName||r.original||r.name}{r.exportName&&<small>{tr("Original ·")} {r.original||r.name}</small>}</button>
 const selection:LibraryAction[]=[
  {icon:'ready',label:'Select ready',hint:'Select all ready images',disabled:busy||!ready.length,run:()=>setSelected(ready.map(r=>r.id))}
 ]
 if(selected.length)selection.push({icon:'close',label:'Clear ('+selected.length+')',hint:tr('Clear selection')+' · '+selected.length,disabled:busy,run:()=>setSelected([])})
 const processing:LibraryAction[]=[
  {icon:'rename',label:'Rename',hint:'Rename selected files',disabled:busy||!chosen.length,run:()=>startNames(chosen)},
  {icon:'create',label:model.trim()?'Analyze':'Set up AI',hint:model.trim()?'Generate titles, keywords and categories from image previews':'Manage AI connections',disabled:busy||(!model.trim()?!!queue.count:!rows.length),run:()=>model.trim()?processSelected('cloud'):edit('AI models')},
  {icon:'upscale',label:'Upscale',hint:tr('Upscale to')+' '+target+' MP',disabled:busy||!chosen.some(r=>!r.alpha&&r.width*r.height<target*1e6),run:()=>processSelected('upscale')}
 ]
 function openEtsy(){if(!etsyOpen&&chosen.length&&chosen.length<=100)fillPack();setEtsyOpen(true);setTab('etsy')}
 function fillPack(){setPack(chosen.map(r=>r.id));renewPack(n=>n+1)}
 // Keep the product in progress unless the user agrees to replace it.
 async function startProduct(){
  const same=chosen.length===packed.length&&chosen.every(r=>pack.includes(r.id))
  if(!same){
   if(packed.length&&!await approve('Start a new product with the selected images? The current title, description and tags will be replaced.'))return
   fillPack()
  }
  setEtsyOpen(true);setTab('etsy')
 }
 const etsy:LibraryAction={icon:'shop',label:'Etsy',hint:'Create Etsy products',disabled:busy||packing||!chosen.length||chosen.length>100,run:startProduct}
 const pane=(side:'left'|'right')=><fieldset className="studio createControls" disabled={planning}>
 <Preferences source={generator} image={imageModel} side={side} value={{...options,resolution}} update={v=>{configureStudio(v);if((['ideas','variants','ratio','style','avoid','audience'] as const).some(k=>v[k]!==options[k]))setPrompts([])}}/>
 {side==='left'&&<><strong>{ideas} × {variants} · {total} {tr(total===1?'image':'images')}</strong></>}
 </fieldset>
 return <main className="shell" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(!busy&&!editing&&!detail&&!creating&&!welcome&&!wizard)run([...e.dataTransfer.files])}}>
 {opening&&<div dangerouslySetInnerHTML={{__html:splash}}/>}
 <Hints/>
 <div className="desk" style={{'--l':showLeft?'min('+leftWidth+'px,22vw)':'0px','--r':showRight?'min('+rightWidth+'px,30vw)':'0px'} as React.CSSProperties}>
 <div className="titlebar"><strong><Glyph k="image"/> OSTools</strong>
 <button data-tip={tr('Import files')+' · Ctrl O'} onClick={()=>picker.current?.click()} disabled={busy}>{tr("Import")}</button><button onClick={launchStudio} disabled={busy}>{tr("Create")}</button>
 <SettingsMenu select={edit} disabled={busy||!!queue.count}/>
 <label data-tip={tr('Search by filename, title, keyword or category')+' · Ctrl F'}><Glyph k="search"/><input ref={find} type="search" placeholder={tr("Search library")} aria-label={tr("Search library")} value={query} onChange={e=>{setTab('');search(e.target.value)}}/><kbd>Ctrl F</kbd></label>
 {icon(settings.language==='he'?'right':'left','Toggle explorer · Ctrl B',()=>setFilesPane(!filesPane),showLeft)}
 {icon('bottom','Toggle output · Ctrl J',()=>setOutput(!output),output)}
 {icon(settings.language==='he'?'left':'right','Toggle properties',()=>setPropsPane(!propsPane),showRight)}
 </div>
 <div className="rail">
 {icon('home','Home',()=>home(true),welcome,busy||planning)}
 {icon('wizard','Product wizard',launchWizard,wizard,busy)}
 {icon('library','Explorer',()=>setFilesPane(!filesPane),showLeft)}
 {icon('search','Find assets',showSearch)}
 {icon('models','My providers',()=>edit('AI models'),editing==='AI models',busy||!!queue.count)}
 {icon('create','Create images',launchStudio,creating,busy)}
 {icon('creations','Browse creations by date',browseCreations,browsing)}
 {icon('shop','Etsy products',openEtsy,selling)}
 {icon('export','Export ZIP + CSV',()=>processSelected('export'),undefined,blocked)}
 <span className="space"/>
 {icon('settings','Settings',()=>edit('Workspace'),!!editing,busy||!!queue.count)}
 {icon('logout','Sign out',logout,undefined,busy||!!queue.count)}
 </div>
 {showLeft&&<aside className="explorer">
 {creating?<><div className="panelTitle">{tr("Batch")}</div><div className="createPane">{pane('left')}</div>
 <div className="source"><button disabled={busy||!!queue.count} onClick={()=>edit('Creation')}>{tr("Creation defaults")}</button></div></>:<>
 <div className="panelTitle">{tr("Explorer")}{icon('plus','Import files · Ctrl O',()=>picker.current?.click(),undefined,busy)}</div>
 <details open><summary>{tr("Workspace")}</summary>
 {['All','Pending','Too small','Review','Ready'].map((s,i)=><button className="folder" key={s} aria-pressed={filter===s&&!active} onClick={()=>library(s)}><i data-i={i}/>{tr(i?s:'All images')}<span>{i?rows.filter(r=>status(r)===s).length:rows.length}</span></button>)}</details>
 <details open className="tree"><summary>{tr("Files ·")} {visible.length}</summary>
 {visible.map(r=><button key={r.id} title={labelOf(r)} aria-pressed={current?.id===r.id} onClick={()=>openFile(r)}><Glyph k="image"/><span>{labelOf(r)}</span></button>)}
 {!visible.length&&<button disabled={busy} onClick={()=>picker.current?.click()}><Glyph k="import"/> {tr("Import files")}</button>}</details>
 <div className="source"><small>{tr("VISION MODEL")}</small><button onClick={()=>edit('AI models')} disabled={busy||!!queue.count}>{displayModel(model)||tr('Connect a model')}</button></div></>}
 <div className="sash" onPointerDown={e=>e.currentTarget.setPointerCapture(e.pointerId)} onPointerMove={e=>resizePanel('left',e)}/>
 </aside>}
 <div className="work">
 <QueueBanner queue={queue} open={showQueue}/>
 <div className="tabs"><button aria-pressed={!creating&&!browsing&&!selling&&!active} onClick={()=>setTab('')}><Glyph k="table"/>{tr("Image library")}</button>
 {studio&&<div aria-pressed={creating}><button onClick={launchStudio}><Glyph k="create"/>{tr("Creation")}</button>{icon("close","Close Creation",()=>{openStudio(false);if(creating)setTab("")},undefined,planning)}</div>}
 {hasCreations&&<div aria-pressed={browsing}><button onClick={browseCreations} data-tip={tr('Browse creations by date')}><Glyph k="creations"/>{tr('Creations')} ({generated.length})</button>{icon('close','Close creations',()=>{setHasCreations(false);if(browsing)setTab(studio?'creation':'')})}</div>}
 {etsyOpen&&<div aria-pressed={selling}><button onClick={()=>setTab('etsy')}><Glyph k="shop"/>{tr('Etsy products')}{packed.length>0&&' ('+packed.length+')'}</button>{icon('close','Close Etsy',()=>{setEtsyOpen(false);setPack([]);if(selling)setTab('')},undefined,packing)}</div>}
 {tabs.map(id=>{const r=rows.find(x=>x.id===id);return r&&<div key={id} aria-pressed={id===tab}><button title={labelOf(r)} onClick={()=>setTab(id)}><Glyph k="image"/><span>{labelOf(r)}</span></button>{icon('close',tr('Close')+' '+labelOf(r),()=>closeFile(id))}</div>})}</div>
 {!creating&&!browsing&&!selling&&<div className="crumb"><span>{tr("Workspace")}</span> <span aria-hidden="true" className="trailArrow">›</span> <span>{tr(filter==='All'?'All images':filter)}</span> <span aria-hidden="true" className="trailArrow">›</span> <strong dir={active?"ltr":undefined}>{active?labelOf(active):visible.length+" "+tr("files")}</strong><span className="space"/>
 <button disabled={busy} onClick={()=>picker.current?.click()}><Glyph k="import"/>{tr("Import files")}</button><button className="blue" disabled={busy} onClick={launchStudio}><Glyph k="create"/>{tr("Create images")}</button></div>}
 <input hidden multiple ref={picker} type="file" accept=".jpg,.jpeg,.png,.webp,.zip,.csv" onChange={e=>{run(Array.from(e.target.files||[]));e.target.value='';library()}}/>
 {hasCreations&&<div className="creationHost" hidden={!browsing}><Creations rows={generated} open={openFile} create={launchStudio} language={settings.language}/></div>}
 {etsyOpen&&<div className="creationHost" hidden={!selling}><ProductStudio same={chosen.length===packed.length&&chosen.every(r=>pack.includes(r.id))} writer={canPlan?{provider:writer,model:writerModel}:null} Choice={Choice} lock={lockPack} rows={packed} version={packVersion} request={request} approve={approve} models={()=>edit('AI models')}
  generator={generatorReady&&generator!=='Flow'?generator+' / '+displayModel(imageModel):''} source={{provider:generator,model:imageModel}}
  label={labelOf} remove={id=>setPack(old=>old.filter(x=>x!==id))} selected={chosen.length} start={startProduct} library={()=>setTab('')} settings={()=>edit('Etsy')} locked={busy||!!queue.count}/></div>}
 {browsing||selling?null:creating?<div className="composer">
 <div className="composeInner">
 <div className="creationHead"><h2>{tr("Create images")}</h2><button className="blue" onClick={browseCreations} data-tip={tr('Browse creations by date')}><Glyph k="creations"/>{tr('Creations')} ({generated.length})</button></div>
 {actual&&<small role="status">{tr('Last generated image')} · <bdi dir="ltr">{actual}</bdi></small>}
 {producing&&<button role="status" onClick={showQueue}>{tr('Processing batch')} · <bdi dir="ltr">{made} / {batchSize}</bdi> · {tr('Queue')}</button>}
 <fieldset className="studio" disabled={planning}>
 <label>{tr("Brief or topic · optional")}<textarea dir="auto" rows={4} maxLength={3000} placeholder={tr("Leave blank for suggested stock topics, or describe a creative direction…")} value={brief} onChange={e=>{setBrief(e.target.value);setPrompts([])}}/></label>
 <Inspiration call={request} stock={keysSet.includes('ADOBE_STOCK_KEY')} writer={writer} writerModel={cliWriters.includes(writer)?'':writerModel} apply={text=>{setBrief(old=>[old,text].filter(Boolean).join('\n').slice(0,3000));setPrompts([]);explain('')}}/>
 </fieldset>
 {!showLeft&&<details><summary>{tr("Batch ·")} {total} {tr("images")}</summary>{pane('left')}</details>}
 {!showRight&&<details><summary>{tr("Output & style ·")} {ratio} · {resolution}</summary>{pane('right')}</details>}
 <fieldset className="studio" disabled={planning}>
 {generator==='Flow'&&!unassigned(settings,'image')&&<>
 <label><input type="checkbox" checked={automaticFlow} onChange={e=>automateFlow(e.target.checked)}/> {tr('Use the Chrome extension · press Send in Flow for each image')}</label>
 {automaticFlow&&<FlowConnect/>}</>}
 {blocker&&<div className="creationWarning" role="alert">{blocker}</div>}
 {omissions&&<div className="creationWarning" role="status">
 <strong>{tr('Optional steps unavailable')}</strong>
 <span>{omissions} {autoZip&&tr('ZIP export requires all images to be ready.')}</span>
 <button disabled={busy||!!queue.count} onClick={()=>edit('AI models')}>{tr('AI models')}</button>
 </div>}
 <div className="composeActions"><button data-tip={tr('Plan prompts for review before generating images')} disabled={busy||!validCount||!canPlan} onClick={previewPlan}>{tr(planning?'Planning…':prompts.length?'Suggest new prompts':'Preview prompts')}</button>
 <button data-tip={tr('Start the batch with the selected generator. Usage charges may apply.')} className="primary" disabled={busy||planning||!canCreate} onClick={createBatch}>{generator==='Flow'&&!automaticFlow?tr('Prepare for Flow'):needsPlan?tr('Plan & create'):tr('Create')} {total} {tr(total===1?'image':'images')}</button></div>
 {prompts.map((p,i)=><label key={i}>{i+1}. {p.topic}<small>{p.reason}</small><textarea dir="ltr" rows={3} maxLength={4000} value={p.text} onChange={e=>setPrompts(prompts.map((q,j)=>i===j?{...q,text:e.target.value}:q))}/></label>)}
 {problem&&<div role="alert">{say(problem)}</div>}

 <div className="summary"><strong>{ideas} × {variants} = {total} {tr("images")}</strong>
 <small>{tr("Prompts ·")} <bdi dir="ltr">{writer} / {unassigned(settings,'plan')?tr('Choose model'):displayModel(writerModel)||tr('Choose model')}</bdi> {tr(needsPlan?'· automatic':prompts.length?'· reviewed below':'· direct prompt')}</small>
 <small>{tr("Images ·")} <bdi dir="ltr">{generator==='Flow'?'Google Flow Browser':generator} / {unassigned(settings,'image')?tr('Choose model'):displayModel(imageModel)||tr('Choose model')}</bdi> · {generator==='OpenAI'?openSize(ratio,resolution):resolution}</small>
 {resolution==='8K'&&<small>{tr('8K uses more memory and may cost more.')}</small>}
 {dimensions.promptOnly&&<small>{tr('Requested in the prompt. Actual dimensions may differ.')}</small>}
 {runMeta&&<small>{tr("Analysis ·")} <bdi dir="ltr">{provider} / {displayModel(model)||tr('Choose model')}</bdi> · {size}{tr("px previews")}</small>}
 {runMeta&&settings.metadataModel&&<small>{tr('Metadata')} · <bdi dir="ltr">{settings.metadataProvider} / {displayModel(settings.metadataModel)}</bdi></small>}
 {runScale&&<small>{tr("Below")} {target} {tr("MP · full images to Vertex Imagen in")} {region}</small>}
 {variants>1&&<small>{tr("Review variations for meaningful differences before submission. Avoid near duplicates.")}</small>}
 <small>{tr("API charges may apply for planning, generation, analysis and upscaling. Topic ideas are AI suggestions without live sales data.")}</small></div>
 {generator==='Flow'&&!automaticFlow&&!unassigned(settings,'image')&&<small>{tr('Flow uses your browser. Review the prompt in Flow and import the downloaded results. No API key required.')}</small>}
 {(!generatorReady||!canPlan)&&!omissions&&<button disabled={busy||!!queue.count} onClick={()=>{edit('AI models')}}>{tr("Set up models and credentials")}</button>}

 <label><input type="checkbox" checked={remember} onChange={e=>setRemember(e.target.checked)}/> {tr("Save these preferences as defaults")}</label>
 </fieldset>
 </div></div>:active?<div className="canvas"><ImageCanvas key={active.id} row={active} label={labelOf(active)}/><div>{selectBox(active)} {tr("Select for batch ·")} <bdi dir="ltr">{active.width} × {active.height}</bdi> {tr("px")} <button onClick={()=>inspect(active)}>{tr("Image details")}</button></div></div>:<>
 <section className={settings.density+(pages?" paged":"")}>
 <div className="bar libraryTools" role="group" aria-label={tr("Library actions")}>
 <nav aria-label={tr("Library view")}>{(['Table','Gallery','Cards'] as const).map((v,i)=><button key={v} data-tip={tr(v)} aria-label={tr(v)} aria-pressed={view===v} onClick={()=>switchTo(v)}><Glyph k={(['table','gallery','cards'] as const)[i]}/></button>)}</nav>
 {modes}
 <div className="selectionTools" role="group" aria-label={tr("Selection")}>{selection.map(actionButton)}{!!selected.length&&<b>{selected.length}</b>}</div>
 <div className="processingTools" role="group" aria-label={tr("Processing")}>{processing.map(actionButton)}</div>
 <div className="productTools">{actionButton(etsy)}</div>
 <ActionMenu items={[...processing,etsy]}/>
 <ActionMenu exports items={[
  {icon:'import',label:'Export ZIP + CSV',disabled:blocked,run:()=>processSelected('export')},
  {icon:'export',label:'SFTP + CSV',disabled:blocked,run:()=>processSelected('sftp')}
 ]}/>
 </div>
 {visible.length===0?null:view==='Table'?<div key={pageKey} ref={scroller} className="scroll"><table><thead><tr><th><input aria-label={tr(pages?"Select page":"Select all results")} type="checkbox" checked={all} disabled={busy||!visible.length} onChange={()=>setSelected(all?selected.filter(id=>!scope.some(r=>r.id===id)):[...new Set([...selected,...scope.map(r=>r.id)])])}/></th>
   {['Image','Filename','Status','Size','Title','Keywords','Category'].map(h=><th key={h}>{tr(h)}</th>)}</tr></thead>
   <tbody>{shown.map(r=><tr key={r.id} data-current={current?.id===r.id} onClick={e=>libraryClick(e,r)} className={selected.includes(r.id)?"picked":""}><td>{selectBox(r)}</td>
   <td>{picture(r)}</td><td>{name(r)}</td><td><b data-ready={status(r)==='Ready'}>{tr(status(r))}</b><small>{say(r.issue||r.metadataSource?.toUpperCase()||'')}</small></td>
   <td><span>{r.width}×{r.height}</span><small>{(r.width*r.height/1e6).toFixed(2)} MP</small></td><td>{cell(r,'title')}</td><td>{cell(r,'keywords')}</td><td>{cell(r,'category')}</td></tr>)}</tbody></table></div>
:<div key={pageKey} ref={scroller} className={view}>{shown.map(r=><article key={r.id} data-current={current?.id===r.id} onClick={e=>libraryClick(e,r)} className={selected.includes(r.id)?'picked':''}>
 {picture(r)}
 <div className="assetText">
  <div className="assetState">{selectBox(r)}<b data-ready={status(r)==='Ready'}>{tr(status(r))}</b><small>{tr(r.metadataSource?.toUpperCase()||'')}</small></div>
  <button className="filename" title={labelOf(r)} onClick={()=>openFile(r)}>{labelOf(r)}</button>
  {view==='Cards'&&r.title&&<div className="assetTitle" title={r.title}>{r.title}</div>}
  <div className="assetInfo"><span>{r.width} × {r.height}</span><span>{(r.width*r.height/1e6).toFixed(1)} MP</span></div>
  <small>{tr(categoryName(r.category))}</small>
  {view==='Cards'&&<button className="assetTags" disabled={busy} aria-label={say('Edit keywords for '+labelOf(r))} onClick={()=>begin(r,'keywords')}><TagPreview key={r.keywords} text={r.keywords||''}/></button>}
  {r.issue&&<small className="assetIssue">{say(r.issue)}</small>}
 </div>
 </article>)}</div>}
 {!!visible.length&&controls}
 {!visible.length&&<div className="welcome"><div className="art"><Glyph k="image"/></div>
 <h1>{tr(rows.length?'No matching files':'Image workspace')}</h1>
 <p>{tr(rows.length?'Try a different search or collection.':'Drop images, ZIP archives or CSV files here.')}</p>
 {rows.length?<button onClick={()=>library()}>{tr("Show all images")}</button>:<><button disabled={busy} onClick={()=>picker.current?.click()}><Glyph k="import"/>{tr("Import files")} <kbd>Ctrl O</kbd></button><button disabled={busy} onClick={launchStudio}><Glyph k="create"/>{tr("Create images")}</button><button disabled={busy||!!queue.count} onClick={()=>edit('AI models')}><Glyph k="settings"/>{tr("Configure models")}</button></>}</div>}
 </section></>}
 {output&&<div className="output"><div className="panelTitle">
 <button aria-pressed={panel==='jobs'} onClick={()=>selectPanel('jobs')}>{tr("Queue ·")} {queue.count}</button>
 <button aria-pressed={panel==='log'} onClick={()=>selectPanel('log')}>{tr("Output")}</button>
 {icon('close','Close output',()=>setOutput(false))}</div>
 {panel==='jobs'?<TaskPanel queue={queue}/>:<div className="logLines">{history.length?history.slice().reverse().map((m,i)=><div key={i} dir="auto">{say(m)}</div>):tr('No activity yet.')}</div>}</div>}
 </div>
 {showRight&&<aside className="props">
 <div className="sash" onPointerDown={e=>e.currentTarget.setPointerCapture(e.pointerId)} onPointerMove={e=>resizePanel('right',e)}/>
 {creating?<><div className="panelTitle">{tr("Output & style")}{icon('close','Hide properties',()=>setPropsPane(false))}</div><div className="createPane">{pane('right')}</div></>:<>
 <div className="panelTitle">{tr("Properties")}{icon('close','Hide properties',()=>setPropsPane(false))}</div>
 {current?<div className="inspector">
 <button className="hero" onClick={()=>openFile(current)}><img src={preview(current.id)} alt={tr("Open image")}/></button>
 <strong>{labelOf(current)}</strong><small><bdi dir="ltr">{current.width} × {current.height}</bdi> {tr("px ·")} <bdi dir="ltr">{(current.width*current.height/1e6).toFixed(2)} MP</bdi></small>
 <details open><summary>{tr("Metadata")}</summary>
 {(['title','category','keywords'] as Field[]).map(k=><div key={k}><small>{tr(k[0].toUpperCase()+k.slice(1))}</small>{cell(current,k,false,true)}</div>)}</details>
 <details><summary>{tr("File info")}</summary><small>{tr("Original")}</small><bdi dir="ltr">{current.original||current.name}</bdi><small>{tr("Export")}</small><bdi dir="ltr">{current.exportName||current.name}</bdi><small>{tr("Source")}</small><bdi>{tr(current.metadataSource||'—')}</bdi></details>
 <button className="blue" onClick={()=>inspect(current)}>{tr("Image details")}</button></div>:<div className="idle"><Glyph k="image"/>{tr("Select an image to view its details and edit metadata.")}</div>}</>}
 </aside>}
 <div className="foot"><button className="queueButton" data-tip={tr("Show batch progress and controls")} aria-pressed={output&&panel==='jobs'} onClick={()=>output&&panel==='jobs'?setOutput(false):showQueue()}>{tr("Queue ·")} {queue.count}</button>
 <button data-tip={tr('Show recent activity')} onClick={()=>{selectPanel('log');setOutput(!output||panel!=='log')}}><bdi dir="ltr">❯_</bdi> {tr(busy?"Working":"Output")}</button><span>{selected.length} {tr("selected")}</span><span>{ready.length} {tr("ready")}</span>
 <button className="msg" data-tip={say(message||"Show recent activity")} onClick={()=>{selectPanel('log');setOutput(true)}}><bdi>{say(message||'Local workspace')}</bdi></button>
 {lastIds.length>0&&<button className="recentBatch" disabled={busy} onClick={()=>startNames(rows.filter(r=>lastIds.includes(r.id)))}>{tr("Rename imported (")}{lastIds.length})</button>}
 <button data-tip={tr('Manage AI connections')} disabled={busy||!!queue.count} onClick={()=>edit('AI models')}>{check?.ok?'✓ ':''}{provider||tr('Settings')}</button>
 <About edition={edition}/></div>
 </div>


 {rename.length>0&&<Modal title="Export filenames" close={()=>{if(!busy)propose([])}}>
 <p>{tr("Review")} {rename.length} {tr("JPEG names for ZIP, SFTP and CSV. Original files and metadata stay unchanged.")}</p>
 <div className="editActions">
 <button disabled={busy} onClick={()=>propose(rename.map(({row})=>({row,text:row.title||row.original||row.name})))}>{tr("Use titles")}</button>
 <button disabled={busy} onClick={suggestNames}>{tr("✧ Suggest with AI")}</button>
 {busy&&<button onClick={()=>{stop.current=true}}>{tr("Stop after this file")}</button>}</div>
 <div aria-live="polite">{say(progress)}</div>
 <div className="renames">{rename.map(({row,text},i)=><div className="rename" key={row.id}>
 <img loading="lazy" alt="" src={preview(row.id)}/>
 <label>{row.original||row.name}<small>{tr("Current ·")} {row.exportName||row.name}</small>
 <input disabled={busy} maxLength={512} aria-label={say('New filename '+(i+1))} value={text} onChange={e=>propose(rename.map((v,j)=>j===i?{row,text:e.target.value}:v))}/>
 <strong>{proposed[i]||tr('Use English letters or numbers')}</strong></label></div>)}</div>
 <footer><button disabled={busy} onClick={()=>propose([])}>{tr("Cancel")}</button><button disabled={busy||proposed.some(n=>!n)} className="primary" onClick={saveNames}>{tr("Apply names")}</button></footer>
 </Modal>}
 {flowStep&&<FlowDialog step={flowStep} analysis={runMeta?provider:''}/>}
 {welcome&&!opening&&<Modal title={tr('Welcome to OSTools')} close={()=>home(false)}>
 <Welcome locked={!!queue.count} call={request} settings={settings} persist={persist} total={rows.length} ready={ready.length} writer={writer} model={canPlan?writerModel:''}
 close={()=>home(false)} wizard={launchWizard}
 models={()=>{home(false);edit('AI models')}} etsy={()=>{home(false);edit('Etsy')}}
 create={text=>{home(false);launchStudio();if(text){setBrief(old=>[old,text].filter(Boolean).join('\n').slice(0,3000));setPrompts([])}}}/>
 </Modal>}
 {wizard&&<Modal title={tr('Product wizard')} close={()=>{if(!packing)guide(false)}}>
 <ProductWizard rows={rows} initial={selected} request={request} refresh={refresh} lock={lockPack} close={()=>guide(false)}/>
 </Modal>}
 {editing&&<SettingsPanel initial={editing} check={check} reportCheck={reportCheck} settings={settings} keysSet={keysSet} persist={async v=>{await persist(v);if(studio&&v.studioDefaults!==settings.studioDefaults){configureStudio(studioOptions(v));setPrompts([])}if(v.view!==settings.view)switchTo('');note('Settings saved')}} close={()=>edit('')}/>}
 {prompt&&<Modal title={tr("Confirm action")} close={()=>prompt.finish(false)}><p>{say(prompt.text)}</p><footer><button onClick={()=>prompt.finish(false)}>{tr("Cancel")}</button><button className="primary" onClick={()=>prompt.finish(true)}>{tr("Continue")}</button></footer></Modal>}
 {detail&&<Modal title={tr("Image details")} close={()=>{if(!busy){changeDraft(null);inspect(null)}}}><div className="detailLayout"><img className="large" src={api+"?full="+detail.id} alt=""/><div><h3>{detail.title||detail.original||detail.name}</h3>
 <p><bdi dir="ltr">{detail.width} × {detail.height}</bdi> · {tr(detail.metadataSource||status(detail))}</p>
 {(['title','keywords','category'] as Field[]).map(k=><div key={k}><small>{tr(k[0].toUpperCase()+k.slice(1))}</small>{cell(detail,k,true)}</div>)}
 <small>{tr("Original")}</small>{detail.original||'—'}<small>{tr("Export filename")}</small>{detail.exportName||detail.name}<small>{tr("Releases")}</small>{detail.releases||'—'}
 </div></div>
 <footer>{selectBox(detail)} {tr("Select image")}<button disabled={busy} onClick={()=>{changeDraft(null);inspect(null)}}>{tr("Done")}</button></footer></Modal>}
 {tagRow&&draft&&<TagEditor row={tagRow} rows={rows} draft={draft} busy={busy}
  change={text=>changeDraft({...draft,text,error:''})} save={text=>saveField(tagRow,text)}
  close={()=>{if(!busy)changeDraft(null)}} regenerate={()=>begin(tagRow,'keywords',true)}/>}
 </main>
}
