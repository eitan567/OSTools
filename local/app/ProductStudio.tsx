import {tr,say} from './language'
import {useState,useEffect,type ComponentType} from 'react'
import {types,places,framedTypes} from './product-types.mjs'
import {sheetTypes} from './mockup-prompts.mjs'
type Shop={name:string,id:string,currency:string}
type Send=(body:object)=>Promise<Response>
type Design={id:string,name:string,title?:string,keywords?:unknown,generated?:string,alpha?:string}
type Props={generator:string,approve:(text:string)=>Promise<boolean>,models:()=>void,source:{provider:string,model:string},version:number,label:(row:any)=>string,remove:(id:string)=>void,selected:number,start:()=>void,library:()=>void,settings:()=>void,locked:boolean,request:Send,rows:Design[],lock:(b:boolean)=>void,Choice:ComponentType<{value:string,options:string[],change:(v:string)=>void,label:string}>}
const titleOf=(rows:Design[])=>(rows[0]?.title||'').slice(0,140)
const tagsOf=(rows:Design[])=>String(rows[0]?.keywords||'').split(',').map(t=>t.trim()).filter(t=>t&&t.length<=20).slice(0,13).join(', ')
export function ProductStudio({generator,approve,models,source,rows,version,label,remove,selected:picked,start,library,settings,locked,request,lock,Choice}:Props){
 const generated=rows.some(r=>r.generated)
 const [type,format]=useState(types[0]),[scene,style]=useState('AI mockup')
 const [place,locate]=useState(places[0]),[mockups,keep]=useState<Record<string,string>>({}),[coverId,setCover]=useState('')
 const realistic=scene==='AI mockup',lead=rows.some(r=>r.id===coverId)?coverId:rows[0]?.id||''
 const mockupKey=(id:string)=>[type,framedTypes.includes(type)?place:'',id,sheetTypes.includes(type)?rows.map(r=>r.id).join():''].join('|')
 const mockupId=mockups[mockupKey(lead)]||''
 const [title,name]=useState(titleOf(rows)),[description,describe]=useState('')
 const [tags,tag]=useState(tagsOf(rows))
 const [ai,disclose]=useState(false),[stores,list]=useState<Shop[]>([]),[selected,select]=useState('')
 const [price,cost]=useState(''),[taxonomy,category]=useState('')
 const [auth,url]=useState(''),[callback,redirect]=useState('')
 const [preview,show]=useState<{image:string,native:boolean,pairs:number[][]}|null>(null)
 const [message,note]=useState(''),[pending,confirm]=useState(''),[busy,wait]=useState(false)
 const shop=stores.find(s=>s.id===selected)
 async function refresh(){list(await (await request({action:'shops'})).json())}
 useEffect(()=>{refresh().catch(e=>note(e.message))},[])
 // A new product replaces the text. Shop connection fields stay as they are.
 useEffect(()=>{name(titleOf(rows));tag(tagsOf(rows));describe('');disclose(false);note('')},[version])
 const designs=rows.map(r=>r.id).join()
 useEffect(()=>{show(null);confirm('')},[designs])
 useEffect(()=>{show(null)},[type,place])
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
 async function createMockup(){
  if(!await approve('Create one mockup of this design with '+generator+'? The design is sent to this provider. Charges may apply.'))return
  lock(true);wait(true);note('');show(null)
  try{
   const made=await (await request({action:'productMockup',ids:rows.map(r=>r.id),...source,product:{type,scene,place,coverId:lead}})).json()
   keep(all=>({...all,[mockupKey(lead)]:made.mockupId}));await render(lead,made.mockupId)
  }catch(e){note((e as Error).message)}
  finally{wait(false);lock(false)}
 }
 async function render(cover:string,made=mockupId){
  show(await (await request({action:'productPreview',ids:rows.map(r=>r.id),product:{type,scene,place,mockupId:made,coverId:cover,ai:ai||generated}})).json())
 }
 // Each design has its own mockup. Choosing a design shows the one already made, and never creates another.
 async function showDesign(id:string){
  setCover(id);show(null)
  const made=mockups[mockupKey(id)]||''
  if(realistic?!made:!preview)return
  lock(true);wait(true);note('')
  try{await render(id,made)}catch(e){note((e as Error).message)}finally{wait(false);lock(false)}
 }
 async function perform(action:string){
  lock(true);wait(true);note('');confirm('')
  try{
   const product={title,description,tags,ai:ai||generated,type,scene,place,mockupId,coverId:lead,price,taxonomy,confirmShop:shop?.name,currency:shop?.currency,confirmId:selected}
   const res=await request({action,ids:rows.map(r=>r.id),shopId:selected,callback:action==='finishEtsy'?callback.trim():undefined,product})
   if(action==='productKit'){
    const a=document.createElement('a')
    a.href=URL.createObjectURL(await res.blob());a.download='Etsy-Product.zip';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
    note('Kit ready • Buyer ZIPs and separate listing materials.')
   }else{
    const data=await res.json()
    if(action==='productPreview')show(data)
    if(action==='connectEtsy')url(data.url)
    if(action==='finishEtsy'||action==='removeShop'){
     redirect('');url('');select('');await refresh();note(data.name?'Connected '+data.name:'Shop removed from this workspace.')
    }
    if(action==='etsyDraft'){note('Draft '+data.id+' saved to '+data.shop+'. Review in Shop Manager.');select('')}
   }
  }catch(e){note((e as Error).message)}
  finally{wait(false);lock(false)}
 }
 return <div className="productStudio">
 <div className="creationHead"><h2>{tr('Etsy products')}</h2><div>
 <button disabled={busy} onClick={library}>{tr('Choose from library')}</button>
 <button className="blue" disabled={busy||!picked||picked>100} onClick={start}>{tr('Use selected images')} ({picked})</button>
 <button disabled={busy||locked} onClick={settings}>{tr('Etsy settings')}</button></div></div>
 {rows.length?<div className="packStrip">{rows.map(r=><div key={r.id} data-tip={label(r)}><button className="packCover" aria-pressed={r.id===lead} aria-label={say('Show in mockup')+' · '+label(r)} disabled={busy||!!pending} onClick={()=>showDesign(r.id)}><img loading="lazy" src={'/api/batch?thumb='+r.id} alt=""/></button>
 <button disabled={busy||!!pending} className="packRemove" aria-label={say('Remove '+label(r))} onClick={()=>remove(r.id)}>×</button></div>)}</div>:
 <p className="packEmpty">{tr('Select images in the library, then return here to build a product.')}</p>}
 <fieldset disabled={busy||!!pending}>
 <section><strong>{rows.length} {tr("designs ·")} {rows.filter(r=>r.alpha).length} {tr("transparent")}</strong>
 <Choice label="Product format" options={types} value={type} change={s=>{format(s);show(null)}}/>
 <small>{tr(({'Image set':'Original proportions','Clip art':'Requires transparent PNGs',Stickers:'Requires transparent PNGs','Digital paper':'Square','Wall art':'4 × 5','Greeting cards':'5 × 7','Phone wallpapers':'9 × 16','Desktop wallpapers':'16 × 9','Printable bookmarks':'1 × 3','Coloring pages':'17 × 22'} as Record<string,string>)[type])} {tr("· Fixed ratios crop from the center. Supply finished artwork.")}</small>
 <Choice label="Mockup" options={['AI mockup','Gallery','Frame','Card']} value={scene} change={s=>{style(s);show(null)}}/>
 {realistic&&framedTypes.includes(type)&&<Choice label="Room" options={places} value={place} change={locate}/>}
 {realistic?<small>{tr('The image generator receives your design and creates the whole mockup, with matching light and shadow. Compare the result with the original before listing it.')}</small>:<small>{tr('Simple template. No image generator is used.')}</small>}
 {preview?<><img src={'data:image/jpeg;base64,'+preview.image} alt={tr("Product mockup")}/>
 {rows.length>1&&<small>{!preview.native?tr('Similarity tool unavailable'):preview.pairs.length?<>{tr('Review similar items by position')}: <bdi dir="ltr">{preview.pairs.map(p=>p.join(' & ')).join(', ')}</bdi></>:tr('No close matches detected')}</small>}</>:<div className="coverHint">{realistic?tr(mockupId?'The mockup is ready. Show it here.':'No mockup for this design yet'):<>{tr("Preview")} {tr(scene==='Gallery'?'up to nine designs':'the first design')}</>}</div>}
 {realistic&&!generator?<button onClick={models} disabled={locked}>{tr('Connect an image generator')}</button>:realistic&&<button className="primary" disabled={!rows.length} onClick={createMockup}>{tr(mockupId?'Create another version':'Create a realistic mockup')}</button>}
 {(!realistic||mockupId)&&<button disabled={!rows.length} onClick={()=>perform('productPreview')}>{tr(realistic?'Show mockup & check similarity':'Render mockup & check similarity')}</button>}
 </section>
 <section>
 <label>{tr("Listing title")}<input value={title} maxLength={140} onChange={e=>name(e.target.value)}/></label>
 <label>{tr("Description")}<textarea rows={3} value={description} onChange={e=>describe(e.target.value)}/></label>
 <label>{tr("Tags · up to 13")}<textarea rows={2} value={tags} onChange={e=>tag(e.target.value)}/></label>
 <label><input type="checkbox" checked={ai||generated} disabled={generated} onChange={e=>disclose(e.target.checked)}/> {tr("Include AI disclosure")}</label>
 <button className="primary" disabled={!rows.length||!title.trim()||realistic&&!mockupId} onClick={()=>perform('productKit')}>{tr("Download seller kit")}</button>
 <details><summary>{tr("Etsy shops (")}{stores.length})</summary>
 <small>{tr("Save Etsy API details in Settings. Authorize each seller account separately.")}</small>
 {stores.map(s=><button key={s.id} aria-pressed={selected===s.id} onClick={()=>select(s.id)}>{s.name} · {s.currency}</button>)}
 {auth?<><a href={auth} target="_blank" rel="noreferrer">{tr("Authorize on Etsy ↗")}</a>
 <input readOnly aria-label={tr("Authorization link to copy")} value={auth} onFocus={e=>e.target.select()}/>
 <input type="password" placeholder={tr("Paste full redirected URL")} value={callback} onChange={e=>redirect(e.target.value)}/>
 <button disabled={!callback} onClick={()=>perform('finishEtsy')}>{tr("Finish connection")}</button>
 <button onClick={()=>{url('');redirect('')}}>{tr("Cancel")}</button></>:<button onClick={()=>perform('connectEtsy')}>{tr("Connect another shop")}</button>}
 {shop&&<><label>{tr("Price in")} {shop.currency}<input inputMode="decimal" value={price} onChange={e=>cost(e.target.value)}/></label>
 <label>{tr("Etsy seller taxonomy ID")}<input inputMode="numeric" value={taxonomy} onChange={e=>category(e.target.value)}/></label>
 <button disabled={!rows.length||realistic&&!mockupId||!price||!taxonomy||!title.trim()} onClick={()=>confirm('etsyDraft')}>{tr("Review draft for")} {shop.name}</button>
 <button onClick={()=>confirm('removeShop')}>{tr("Disconnect")} {shop.name}</button></>}
 </details></section></fieldset>
 <div role="status">{busy?tr('Working…'):say(message)}
 {pending&&shop&&<><p>{pending==='removeShop'?tr('Disconnect this shop locally?'):<>{tr('Upload this product as an unpublished draft?')} <bdi>“{title}”</bdi> · {rows.length} {tr('designs and a mockup')} · <bdi dir="ltr">{price} {shop.currency}</bdi></>}</p>
 <strong>{shop.name} · #{shop.id} </strong><button onClick={()=>confirm('')}>{tr("Cancel")}</button> <button className="primary" onClick={()=>perform(pending)}>{tr(pending==='removeShop'?'Disconnect':'Upload draft')}</button></>}</div></div>
}
