import {tr,say} from './language'
import {EtsyConnect,shopsChanged} from './EtsyConnect'
import {CategoryPicker,type Category} from './CategoryPicker'
import {listingText} from './listing-text.mjs'
import {suggestCategory} from './etsy-categories.mjs'
import {useState,useEffect,useRef,type ComponentType} from 'react'
import {types,places,frames,angles,tones,mats,framedTypes} from './product-types.mjs'
import {planShots,startPer,perMockup,maxShots} from './mockup-plan.mjs'
type Shot={key:string,ids:string[],place:string,frame:string,angle:string,tone:string,mat?:string,mockupId?:string}
type Setup={places:string[],frames:string[],angles:string[],tone:string,mat:string,per:string,whole:boolean}
let serial=0
const fresh=(shots:Omit<Shot,'key'>[]):Shot[]=>shots.map(s=>({...s,key:'shot'+ ++serial}))
function Toggles({label,options,value,change}:{label:string,options:string[],value:string[],change:(v:string[])=>void}){
 // One option always stays on. The order of the list is kept.
 return <div className="toggles" role="group" aria-label={tr(label)}><span>{tr(label)}</span><div>{options.map(o=><button type="button" key={o} aria-pressed={value.includes(o)} onClick={()=>{const next=options.filter(x=>x===o?!value.includes(o):value.includes(x));if(next.length)change(next)}}>{tr(o)}</button>)}</div></div>
}
// One click instead of opening a list, for a choice with few values.
function Pick({label,options,value,change,swatch}:{label:string,options:string[],value:string,change:(v:string)=>void,swatch?:boolean}){
 return <div className={'toggles'+(swatch?' swatches':'')} role="group" aria-label={tr(label)}><span>{tr(label)}{swatch&&<> · <b>{tr(value)}</b></>}</span><div>{options.map(o=><button type="button" key={o} aria-pressed={value===o} aria-label={swatch?tr(o):undefined} data-tip={swatch?tr(o):undefined} data-tone={swatch?o:undefined} onClick={()=>change(o)}>{swatch?'':tr(o)}</button>)}</div></div>
}
type Shop={name:string,id:string,currency:string}
type Send=(body:object)=>Promise<Response>
type Design={id:string,name:string,title?:string,keywords?:unknown,generated?:string,alpha?:string}
type Props={same:boolean,writer:{provider:string,model:string}|null,generator:string,approve:(text:string)=>Promise<boolean>,models:()=>void,source:{provider:string,model:string},version:number,label:(row:any)=>string,remove:(id:string)=>void,selected:number,start:()=>void,library:()=>void,settings:()=>void,locked:boolean,request:Send,rows:Design[],lock:(b:boolean)=>void,Choice:ComponentType<{value:string,options:string[],change:(v:string)=>void,label:string}>}
const titleOf=(rows:Design[])=>(rows[0]?.title||'').slice(0,140)
const tagsOf=(rows:Design[])=>String(rows[0]?.keywords||'').split(',').map(t=>t.trim()).filter(t=>t&&t.length<=20).slice(0,13).join(', ')
export function ProductStudio({same,writer,generator,approve,models,source,rows,version,label,remove,selected:picked,start,library,settings,locked,request,lock,Choice}:Props){
 const generated=rows.some(r=>r.generated)
 const [type,format]=useState(types[0]),[scene,style]=useState('AI mockup')
 const [coverId,setCover]=useState('')
 const realistic=scene==='AI mockup',lead=rows.some(r=>r.id===coverId)?coverId:rows[0]?.id||''
 const framed=framedTypes.includes(type),ids=rows.map(r=>r.id)
 const [setup,arrange]=useState<Setup>({places:[places[0]],frames:[frames[0]],angles:[angles[0]],tone:tones[0],mat:mats[0],per:startPer(types[0],rows.length),whole:false})
 const [shots,setShots]=useState<Shot[]>([]),[big,enlarge]=useState(''),[progress,advance]=useState<{key:string,at:number,of:number}|null>(null)
 const halt=useRef(false),[stopping,stop]=useState(false)
 const done=shots.filter(s=>s.mockupId),waiting=shots.filter(s=>!s.mockupId)
 const [title,name]=useState(titleOf(rows)),[typed,describe]=useState<string|null>(null)
 const [tags,tag]=useState(tagsOf(rows))
 // The ready text follows the product until the seller writes something else.
 const description=typed??listingText(type,title,rows)
 const [ai,disclose]=useState(false),[stores,list]=useState<Shop[]>([]),[selected,select]=useState('')
 const [price,cost]=useState(''),[taxonomy,category]=useState(''),[chosen,choose]=useState(false),[categories,setCategories]=useState<Category[]>([])
 const [preview,show]=useState<{image:string,native:boolean,pairs:number[][]}|null>(null)
 const [message,note]=useState(''),[pending,confirm]=useState(''),[busy,wait]=useState(false)
 const shop=stores.find(s=>s.id===selected)
 async function refresh(){
  const found:Shop[]=await (await request({action:'shops'})).json()
  list(found);select(old=>found.some(s=>s.id===old)?old:found.length===1?found[0].id:'')
 }
 useEffect(()=>{if(shop&&!categories.length)request({action:'etsyCategories'}).then(r=>r.json()).then(setCategories).catch(e=>note(e.message))},[selected])
 // The suggestion follows the product format until a category is chosen by hand.
 useEffect(()=>{if(!chosen)category(suggestCategory(type,categories)?.id||'')},[type,categories,chosen])
 useEffect(()=>{
  const load=()=>{refresh().catch(e=>note(e.message))}
  load();addEventListener(shopsChanged,load)
  return ()=>removeEventListener(shopsChanged,load)
 },[])
 // A new product replaces the text. Shop connection fields stay as they are.
 useEffect(()=>{name(titleOf(rows));tag(tagsOf(rows));describe(null);disclose(false);choose(false);note('')},[version])
 const designs=rows.map(r=>r.id).join()
 useEffect(()=>{show(null);confirm('')},[designs])
 // A new product or format starts a new plan. Mockups already made for these designs come back with it.
 useEffect(()=>{
  let live=true
  const next={...setup,per:startPer(type,ids.length)}
  arrange(next);show(null);enlarge('');setShots(fresh(planShots(ids,type,next)))
  if(ids.length)request({action:'productMockups',ids,product:{type}}).then(r=>r.json()).then((made:Omit<Shot,'key'>[])=>{if(live&&made.length)setShots(old=>[...fresh(made),...old])}).catch(e=>{if(live)note(e.message)})
  return ()=>{live=false}
 },[designs,type])
 function adjust(part:Partial<Setup>){
  const next={...setup,...part}
  arrange(next);setShots(old=>[...old.filter(s=>s.mockupId),...fresh(planShots(ids,type,next))])
 }
 const revise=(key:string,part:Partial<Shot>)=>setShots(old=>old.map(s=>s.key===key?{...s,...part}:s))
 // DISABLED, kept on request: one empty scene was reused for every design.
 // async function createScene(){
 //  if(!await approve('Create one scene image with '+generator+'? Charges may apply. Your design is not sent.'))return
 //  lock(true);wait(true);note('');show(null)
 //  try{
 //   const made=await (await request({action:'productScene',id:lead,...source,product:{type,place}})).json()
 //   setScene(made.sceneId);await render(lead,made.sceneId)
 //  }catch(e){note((e as Error).message)}
 //  finally{wait(false);lock(false)}
 // }
 // async function render(cover:string,using=sceneId){
 //  show(await (await request({action:'productPreview',ids:rows.map(r=>r.id),product:{type,scene,place,sceneId:using,coverId:cover,ai:ai||generated}})).json())
 // }
 // // Changing the design reuses the scene, so nothing is generated again.
 // async function showDesign(id:string){
 //  setCover(id)
 //  if(!preview)return
 //  lock(true);wait(true);note('')
 //  try{await render(id)}catch(e){show(null);note((e as Error).message)}finally{wait(false);lock(false)}
 // }
 // One request at a time. The first failure stops the run, so a provider problem is not paid for repeatedly.
 async function create(list:Shot[]){
  if(!list.length||!await approve('Create mockups: '+list.length+' with '+generator+'? The designs are sent to this provider. Charges may apply to each image.'))return
  lock(true);wait(true);note('');halt.current=false;stop(false)
  setShots(old=>[...old,...list.filter(s=>!old.some(o=>o.key===s.key))])
  let made=0
  try{
   for(const shot of list){
    if(halt.current)break
    advance({key:shot.key,at:made+1,of:list.length})
    const result=await (await request({action:'productMockup',ids,...source,product:{type,scene,shot}})).json()
    revise(shot.key,{mockupId:result.mockupId});made++
   }
   note('Mockups created: '+made+' of '+list.length)
  }catch(e){note((e as Error).message+' · Mockups created: '+made+' of '+list.length)}
  finally{advance(null);wait(false);lock(false)}
 }
 async function drop(shot:Shot){
  if(shot.mockupId){
   if(!await approve('Remove this mockup from the product?'))return
   try{await request({action:'hideMockup',id:shot.mockupId})}catch(e){return note((e as Error).message)}
  }
  setShots(old=>old.filter(s=>s.key!==shot.key))
 }
 async function render(cover:string){
  show(await (await request({action:'productPreview',ids,product:{type,scene,coverId:cover,ai:ai||generated}})).json())
 }
 async function showDesign(id:string){
  setCover(id)
  if(!preview)return
  lock(true);wait(true);note('')
  try{await render(id)}catch(e){show(null);note((e as Error).message)}finally{wait(false);lock(false)}
 }
 async function perform(action:string){
  lock(true);wait(true);note('');confirm('')
  try{
   const product={title,description,tags,ai:ai||generated,type,scene,mockupIds:done.map(s=>s.mockupId),coverId:lead,price,taxonomy,confirmShop:shop?.name,currency:shop?.currency,confirmId:selected}
   const res=await request({action,ids:rows.map(r=>r.id),shopId:selected,product})
   if(action==='productKit'){
    const a=document.createElement('a')
    a.href=URL.createObjectURL(await res.blob());a.download='Etsy-Product.zip';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
    note('Kit ready • Buyer ZIPs and separate listing materials.')
   }else{
    const data=await res.json()
    if(action==='productPreview')show(data)
    if(action==='removeShop'){
     select('');await refresh();note('Shop removed from this workspace.')
    }
    if(action==='etsyDraft'){note('Draft '+data.id+' saved to '+data.shop+'. Review in Shop Manager.')}
   }
  }catch(e){note((e as Error).message)}
  finally{wait(false);lock(false)}
 }
 async function write(){
  lock(true);wait(true);note('')
  try{describe((await (await request({action:'listingText',ids,...writer,product:{type,title,tags}})).json()).description)}
  catch(e){note((e as Error).message)}finally{wait(false);lock(false)}
 }
 return <div className="productStudio">
 <fieldset disabled={busy||!!pending}>
 <section className="setup"><h3>{tr('Designs')}{rows.length>0&&<small>{rows.length}</small>}</h3>
 {rows.length?<div className="packStrip">{rows.map(r=><div key={r.id} data-tip={label(r)}>{realistic?<img loading="lazy" src={'/api/batch?thumb='+r.id} alt={label(r)}/>:<button className="packCover" aria-pressed={r.id===lead} aria-label={say('Show in mockup')+' · '+label(r)} disabled={busy||!!pending} onClick={()=>showDesign(r.id)}><img loading="lazy" src={'/api/batch?thumb='+r.id} alt=""/></button>}
 <button disabled={busy||!!pending} className="packRemove" aria-label={say('Remove '+label(r))} onClick={()=>remove(r.id)}>×</button></div>)}</div>:<p className="packEmpty">{tr('Select images in the library, then return here to build a product.')}</p>}
 <div className="packActions"><button type="button" onClick={library}>{tr('Choose from library')}</button>
 {picked>0&&!same&&<button type="button" className="blue" disabled={picked>100} onClick={start}>{tr('Use selected images')} ({picked})</button>}</div>
 <h3 className="next">{tr('Product and mockup style')}</h3>
 <div className="split"><div className="toggles"><span>{tr('Product format')}</span><Choice label="Product format" options={types} value={type} change={s=>{format(s);show(null)}}/></div>
 <div className="toggles"><span>{tr('Mockup')}</span><Choice label="Mockup" options={['AI mockup','Gallery','Frame','Card']} value={scene} change={s=>{style(s);show(null)}}/></div></div>
 <small>{tr(({'Image set':'Original proportions','Clip art':'Requires transparent PNGs',Stickers:'Requires transparent PNGs','Digital paper':'Square','Wall art':'4 × 5','Greeting cards':'5 × 7','Phone wallpapers':'9 × 16','Desktop wallpapers':'16 × 9','Printable bookmarks':'1 × 3','Coloring pages':'17 × 22'} as Record<string,string>)[type])} {tr("· Fixed ratios crop from the center. Supply finished artwork.")}</small>
 {realistic&&<>
 {framed&&<Toggles label="Rooms" options={places} value={setup.places} change={v=>adjust({places:v})}/>}
 {framed&&<Toggles label="Frames" options={frames} value={setup.frames} change={v=>adjust({frames:v})}/>}
 {framed&&setup.frames.some(f=>f!=='Canvas')&&<><Pick label="Passepartout" options={mats} value={setup.mat} change={v=>adjust({mat:v})}/>
 <Pick swatch label="Frame color" options={tones} value={setup.tone} change={v=>adjust({tone:v})}/></>}
 <Toggles label="Camera angles" options={angles} value={setup.angles} change={v=>adjust({angles:v})}/>
 {rows.length>1&&<Pick label="Designs in each mockup" options={perMockup.filter(n=>Number(n)<=rows.length||n==='1')} value={Number(setup.per)<=rows.length?setup.per:'1'} change={v=>adjust({per:v})}/>}
 {rows.length>Number(setup.per)&&rows.length<=9&&<label><input type="checkbox" checked={setup.whole} onChange={e=>adjust({whole:e.target.checked})}/> {tr('Also show the whole set together')}</label>}</>}
 </section>
 <section className="shots"><div className="shotsHead"><h3>{tr(realistic?'Mockup set':'Mockup')}{realistic&&rows.length>0&&<small>{done.length} {tr('ready')} · {waiting.length} {tr('planned')}</small>}</h3>
 <div className="shotActions">{rows.length>1&&<button onClick={()=>perform('productPreview')}>{tr('Check similar designs')}</button>}
 {realistic&&<button disabled={!rows.length||waiting.length>=maxShots} onClick={()=>setShots(old=>[...old,...fresh(planShots(ids,type,setup).slice(0,1))])}>{tr('Add mockup')}</button>}
 {!realistic?<button className="primary" disabled={!rows.length} onClick={()=>perform('productPreview')}>{tr('Render mockup')}</button>:
 generator?<button className="primary" disabled={!waiting.length} onClick={()=>create(waiting)}>{tr('Create mockups')} ({waiting.length})</button>:<button className="primary" onClick={models} disabled={locked}>{tr('Connect an image generator')}</button>}</div></div>
 {preview&&rows.length>1&&<small>{!preview.native?tr('Similarity tool unavailable'):preview.pairs.length?<>{tr('Review similar items by position')}: <bdi dir="ltr">{preview.pairs.map(p=>p.join(' & ')).join(', ')}</bdi></>:tr('No close matches detected')}</small>}
 {!realistic?<>{preview?.image?<img className="template" src={'data:image/jpeg;base64,'+preview.image} alt={tr("Product mockup")}/>:<div className="coverHint">{tr("Preview")} {tr(scene==='Gallery'?'up to nine designs':'the first design')}</div>}
 <small>{tr('Simple template. No image generator is used.')}</small></>:!rows.length?<div className="coverHint">{tr('Your mockups will appear here')}</div>:<>
 <div className="shotGrid">{shots.map(s=><article key={s.key} className={big===s.key?'big':''} aria-busy={progress?.key===s.key}>
 {s.mockupId?<button className="shotImage" aria-label={tr('Enlarge mockup')} onClick={()=>enlarge(big===s.key?'':s.key)}><img src={'/api/batch?mockup='+s.mockupId} alt={tr('Product mockup')}/>{s===done[0]&&<em>★ {tr('Cover image')}</em>}</button>:
 <div className="shotPlan">{s.ids.map(id=><img key={id} src={'/api/batch?thumb='+id} alt=""/>)}</div>}
 <small>{[...(framed?[s.place,s.frame,...(s.frame!=='Canvas'&&s.mat?[s.mat]:[])]:[]),s.angle].map(x=>tr(x)).join(' · ')}</small>
 {!s.mockupId&&<details><summary>{tr('Change this mockup')}</summary>
 {framed&&<Choice label="Room" options={places} value={s.place} change={v=>revise(s.key,{place:v})}/>}
 {framed&&<Choice label="Frame" options={frames} value={s.frame} change={v=>revise(s.key,{frame:v})}/>}
 {framed&&s.frame!=='Canvas'&&<Choice label="Passepartout" options={mats} value={s.mat||mats[0]} change={v=>revise(s.key,{mat:v})}/>}
 <Choice label="Camera angle" options={angles} value={s.angle} change={v=>revise(s.key,{angle:v})}/>
 {rows.length>1&&<div className="shotPick">{rows.map(r=><button key={r.id} aria-label={label(r)} aria-pressed={s.ids.includes(r.id)} disabled={s.ids.includes(r.id)?s.ids.length===1:s.ids.length>=9} onClick={()=>revise(s.key,{ids:ids.filter(id=>id===r.id?!s.ids.includes(id):s.ids.includes(id))})}><img loading="lazy" src={'/api/batch?thumb='+r.id} alt=""/></button>)}</div>}</details>}
 <div className="shotActions">{s.mockupId?<>{s!==done[0]&&<button onClick={()=>setShots(old=>[s,...old.filter(o=>o!==s)])}>{tr('Use as cover')}</button>}
 {generator&&<button onClick={()=>create(fresh([{ids:s.ids,place:s.place,frame:s.frame,angle:s.angle,tone:s.tone,mat:s.mat}]))}>{tr('Create another version')}</button>}</>:
 generator&&waiting.length>1&&<button onClick={()=>create([s])}>{tr('Create only this')}</button>}
 <button onClick={()=>drop(s)}>{tr('Remove')}</button></div></article>)}</div>
 <small>{tr('The image generator receives your designs and creates every mockup as one picture. Compare the results with the originals before listing.')}</small></>}
 </section>
 <section className="listing"><h3>{tr('Listing details')}<button type="button" className="quiet" disabled={locked} onClick={settings}>{tr('Etsy settings')}</button></h3>
 <label>{tr("Listing title")}<input value={title} maxLength={140} onChange={e=>name(e.target.value)}/></label>
 <div className="describe"><div><label htmlFor="listing-text">{tr("Description")}</label>{writer&&<button type="button" data-tip={writer.provider+(writer.model?' / '+writer.model:'')} disabled={!rows.length} onClick={write}>✨ {tr('Write with AI')}</button>}</div>
 <textarea id="listing-text" dir="auto" rows={9} maxLength={4000} value={description} onChange={e=>describe(e.target.value)}/>
 <small>{tr('The file list, sizes and AI disclosure are added automatically.')}{typed!==null&&<> <button type="button" className="quiet" onClick={()=>describe(null)}>{tr('Restore the ready text')}</button></>}</small></div>
 <label>{tr("Tags · up to 13")}<textarea rows={2} value={tags} onChange={e=>tag(e.target.value)}/></label>
 <label><input type="checkbox" checked={ai||generated} disabled={generated} onChange={e=>disclose(e.target.checked)}/> {tr("Include AI disclosure")}</label>
 <div className="shopBox">{stores.length?<><div className="toggles"><span>{tr('Shop')}</span><div>{stores.map(s=><button type="button" key={s.id} aria-pressed={selected===s.id} onClick={()=>select(s.id)}><bdi>{s.name}</bdi></button>)}</div></div>
 {shop&&<><CategoryPicker list={categories} value={taxonomy} suggested={!chosen} change={id=>{choose(true);category(id)}}/>
 <label className="price">{tr("Price in")} {shop.currency}<input inputMode="decimal" placeholder="0.00" value={price} onChange={e=>cost(e.target.value)}/></label>
 <button className="primary" disabled={!rows.length||realistic&&!done.length||!price||!taxonomy||!title.trim()} onClick={()=>confirm('etsyDraft')}>{tr("Review draft for")} <bdi>{shop.name}</bdi></button></>}</>:
 <EtsyConnect request={request} disabled={locked} label="Connect Etsy shop"/>}
 <button disabled={!rows.length||!title.trim()||realistic&&!done.length} onClick={()=>perform('productKit')}>{tr("Download seller kit")}</button>
 {shop&&<button className="quiet" onClick={()=>confirm('removeShop')}>{tr("Disconnect")} <bdi>{shop.name}</bdi></button>}</div>
 </section></fieldset>
 <div role="status">{progress?<>{tr('Creating mockup')} <bdi dir="ltr">{progress.at} / {progress.of}</bdi> <button disabled={stopping} onClick={()=>{halt.current=true;stop(true)}}>{tr(stopping?'Stopping after this mockup':'Stop after this mockup')}</button></>:busy?tr('Working…'):say(message)}
 {pending&&shop&&<><p>{pending==='removeShop'?tr('Disconnect this shop locally?'):<>{tr('Upload this product as an unpublished draft?')} <bdi>“{title}”</bdi> · {rows.length} {tr('designs')} · {realistic?done.length:1} {tr('mockups')} · <bdi dir="ltr">{price} {shop.currency}</bdi></>}</p>
 <strong>{shop.name} · #{shop.id} </strong><button onClick={()=>confirm('')}>{tr("Cancel")}</button> <button className="primary" onClick={()=>perform(pending)}>{tr(pending==='removeShop'?'Disconnect':'Upload draft')}</button></>}</div></div>
}
