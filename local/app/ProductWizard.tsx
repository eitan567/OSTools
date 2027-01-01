import {useState,useRef} from 'react'
import {types} from './product-types.mjs'
import {tr,say} from './language'
type Asset={id:string,name:string,original?:string,exportName?:string,title?:string,keywords?:unknown,generated?:string,alpha?:string}
type Preview={image:string,pairs:number[][]}
export function ProductWizard({rows,initial,request,refresh,lock,close}:{
 rows:Asset[],initial:string[],request:(data:object|File)=>Promise<Response>,refresh:()=>Promise<Asset[]>,lock:(v:boolean)=>void,close:()=>void
}){
 const [ids,select]=useState(initial.slice(0,100)),[step,go]=useState(0),[query,search]=useState('')
 const [type,format]=useState(types[0]),[scene,style]=useState('Gallery'),[title,name]=useState(''),[description,describe]=useState(''),[tags,tag]=useState('')
 const [ai,disclose]=useState(false),[preview,show]=useState<Preview|null>(null),[busy,wait]=useState(false),[error,warn]=useState('')
 const picker=useRef<HTMLInputElement>(null)
 const selected=rows.filter(r=>ids.includes(r.id))
 const generated=selected.some(r=>r.generated)
 const cutout=['Clip art','Stickers'].includes(type)
 const incompatible=cutout&&selected.some(r=>!r.alpha)
 const label=(r:Asset)=>r.exportName||r.original||r.name
 const scoped=rows.filter(r=>(label(r)+' '+(r.title||'')).toLowerCase().includes(query.toLowerCase()))
 const product={title:title.trim(),description,tags,ai:ai||generated,type,scene}
 function move(to:number){warn('');go(to)}
 function change(next:string[]){select(next);name('');tag('');describe('');disclose(false);show(null)}
 async function perform(files?:File[]){
  wait(true);lock(true);warn('')
  try{
   if(files){
    const next=new Set(ids)
    try{
     for(const file of files){
      if(next.size>=100)throw Error(tr('Select up to 100 files'))
      const result=await (await request(file)).json()
      if(result.errors?.length||!result.imported?.length)throw Error(tr('Could not import')+' '+file.name)
      for(const id of result.imported)next.add(id)
     }
    }finally{change([...next]);await refresh()}
   }else if(step===1){
    show(await (await request({action:'productPreview',product,ids})).json());move(2)
   }else{
    const response=await request({action:'productKit',product,ids})
    const a=document.createElement('a')
    a.download=(title.replace(/[^a-zA-Z0-9-]+/g,'-').slice(0,50)||'Product')+'-Etsy.zip'
    a.href=URL.createObjectURL(await response.blob());a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);move(3)
   }
  }catch(e){warn((e as Error).message)}finally{wait(false);lock(false)}
 }
 function next(){
  if(step===0){
   if(!title)name((selected[0]?.title||label(selected[0]).replace(/\.[^.]+$/,'')).slice(0,140))
   if(!tags)tag([...new Set(selected.flatMap(r=>String(r.keywords||'').split(',').map(t=>t.trim()).filter(t=>/^[\p{L}\p{N}][\p{L}\p{N} '-]{0,19}$/u.test(t))))].slice(0,13).join(', '))
   move(1)
  }else void perform()
 }
 return <div className="wizard">
 <div className="wizardSteps">{['Choose images','Product details','Review','Done'].map((s,i)=><strong key={s} aria-current={i===step?'step':undefined}>{i+1} · {tr(s)}</strong>)}</div>
 <fieldset disabled={busy}>
 {step===0&&<>
 <p>{tr('Choose one image for a single product or several for a set. Nothing is published.')}</p>
 <div className="researchRow"><input dir="auto" placeholder={tr('Search library')} value={query} onChange={e=>search(e.target.value)}/>
 <input type="file" hidden multiple accept=".jpg,.jpeg,.webp,.png" ref={picker} onChange={e=>{const files=Array.from(e.target.files||[]);e.target.value='';if(files.length)void perform(files)}}/>
 <button onClick={()=>picker.current?.click()}>{tr('Import files')}</button><button disabled={!ids.length} onClick={()=>change([])}>{tr('Clear selection')}</button></div>
 <div className="wizardGrid">{scoped.map(r=><button key={r.id} aria-pressed={ids.includes(r.id)} disabled={ids.length>=100&&!ids.includes(r.id)} onClick={()=>change(ids.includes(r.id)?ids.filter(x=>x!==r.id):[...ids,r.id])}>
 <img loading="lazy" src={'/api/batch?thumb='+r.id} alt=""/><bdi>{label(r)}</bdi></button>)}</div></>}
 {step===1&&<>
 <strong>{tr('Product type')}</strong><div className="shopTabs">{types.map(t=><button key={t} aria-pressed={t===type} onClick={()=>format(t)}>{tr(t)}</button>)}</div>
 {incompatible&&<p role="alert">{tr('This format requires transparent artwork.')}</p>}
 <label>{tr('Title')}<input dir="auto" maxLength={140} value={title} onChange={e=>name(e.target.value)}/></label>
 <label>{tr('Description')}<textarea dir="auto" rows={3} maxLength={4000} value={description} onChange={e=>describe(e.target.value)}/></label>
 <label>{tr('Up to 13 comma-separated tags, 20 characters each')}<input dir="auto" value={tags} onChange={e=>tag(e.target.value)}/></label>
 <div className="shopTabs">{tr('Mockup')}{['Gallery','Frame','Card'].map(s=><button key={s} aria-pressed={s===scene} onClick={()=>style(s)}>{tr(s)}</button>)}</div>
 <label className="inlineCheck"><input type="checkbox" checked={generated||ai} disabled={generated} onChange={e=>disclose(e.target.checked)}/>{tr('Created using AI')}</label></>}
 {step===2&&preview&&<div className="dashGrid"><img className="kitCover" alt={tr('Mockup')} src={'data:image/jpeg;base64,'+preview.image}/><div><h3 dir="auto">{title}</h3><p>{tr(type)} · {ids.length} {tr('files')}</p><p dir="auto">{description}</p><small dir="auto">{tags}</small>
 {preview.pairs.length>0&&<p role="alert">{tr('Similar pairs')} · {preview.pairs.length}</p>}
 <p>{tr('Includes buyer ZIPs, mockup and listing text. No upload.')}</p></div></div>}
 {step===3&&<><h3>{tr('Product ZIP prepared')}</h3><p dir="auto">{title}</p><div className="shopTabs">
 <button className="primary" onClick={()=>{change([]);search('');move(0)}}>{tr('Make another product')}</button>
 <button onClick={()=>move(1)}>{tr('Reuse these images')}</button><button onClick={close}>{tr('Close')}</button></div></>}
 {error&&<p role="alert">{say(error)}</p>}
 {step<3&&<div className="wizardNav"><span>{ids.length} {tr('selected')}</span>
 {step>0&&<button onClick={()=>move(step-1)}>{tr('Back')}</button>}
 <button className="primary" disabled={!ids.length||step===1&&(!title.trim()||incompatible)} onClick={next}>{busy?tr('Working'):tr(['Next','Preview product','Download product ZIP'][step])}</button></div>}
 </fieldset></div>
}
