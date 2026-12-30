import {useState,useEffect,type ComponentType} from 'react'
import {types} from './product-types.mjs'
type Shop={name:string,id:string,currency:string}
type Send=(body:object)=>Promise<Response>
type Props={request:Send,rows:{id:string,title?:string,keywords?:unknown,generated?:string,alpha?:string}[],lock:(b:boolean)=>void,Choice:ComponentType<{value:string,options:string[],change:(v:string)=>void,label:string}>}
export function ProductStudio({rows,request,lock,Choice}:Props){
 const generated=rows.some(r=>r.generated)
 const [type,format]=useState(types[0]),[scene,style]=useState('Gallery')
 const [title,name]=useState((rows[0]?.title||'').slice(0,140)),[description,describe]=useState('')
 const [tags,tag]=useState(String(rows[0]?.keywords||'').split(',').map(t=>t.trim()).filter(t=>t.length<=20).slice(0,13).join(', '))
 const [ai,disclose]=useState(generated),[stores,list]=useState<Shop[]>([]),[selected,select]=useState('')
 const [price,cost]=useState(''),[taxonomy,category]=useState('')
 const [auth,url]=useState(''),[callback,redirect]=useState('')
 const [preview,show]=useState<{image:string,native:boolean,pairs:number[][]}|null>(null)
 const [message,note]=useState(''),[pending,confirm]=useState(''),[busy,wait]=useState(false)
 const shop=stores.find(s=>s.id===selected)
 async function refresh(){list(await (await request({action:'shops'})).json())}
 useEffect(()=>{refresh().catch(e=>note(e.message))},[])
 async function perform(action:string){
  lock(true);wait(true);note('');confirm('')
  try{
   const product={title,description,tags,ai,type,scene,price,taxonomy,confirmShop:shop?.name,currency:shop?.currency,confirmId:selected}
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
 <fieldset disabled={busy||!!pending}>
 <section><strong>{rows.length} designs · {rows.filter(r=>r.alpha).length} transparent</strong>
 <Choice label="Product format" options={types} value={type} change={s=>{format(s);show(null)}}/>
 <small>{({'Image set':'Original proportions','Clip art':'Requires transparent PNGs',Stickers:'Requires transparent PNGs','Digital paper':'Square','Wall art':'4 × 5','Greeting cards':'5 × 7','Phone wallpapers':'9 × 16','Desktop wallpapers':'16 × 9','Printable bookmarks':'1 × 3','Coloring pages':'17 × 22'} as Record<string,string>)[type]} · Fixed ratios crop from the center. Supply finished artwork.</small>
 <Choice label="Mockup" options={['Gallery','Frame','Card']} value={scene} change={s=>{style(s);show(null)}}/>
 {preview?<><img src={'data:image/jpeg;base64,'+preview.image} alt="Product mockup"/>
 {rows.length>1&&<small>{!preview.native?'Similarity tool unavailable':preview.pairs.length?'Review similar items by position: '+preview.pairs.map(p=>p.join(' & ')).join(', '):'No close matches detected'}</small>}</>:<div className="coverHint">Preview {scene==='Gallery'?'up to nine designs':'the first design'}</div>}
 <button onClick={()=>perform('productPreview')}>Render mockup & check similarity</button>
 </section>
 <section>
 <label>Listing title<input value={title} maxLength={140} onChange={e=>name(e.target.value)}/></label>
 <label>Description<textarea rows={3} value={description} onChange={e=>describe(e.target.value)}/></label>
 <label>Tags · up to 13<textarea rows={2} value={tags} onChange={e=>tag(e.target.value)}/></label>
 <label><input type="checkbox" checked={ai} disabled={generated} onChange={e=>disclose(e.target.checked)}/> Include AI disclosure</label>
 <button className="primary" disabled={!title.trim()} onClick={()=>perform('productKit')}>Download seller kit</button>
 <details><summary>Etsy shops ({stores.length})</summary>
 <small>Save Etsy API details in Settings. Authorize each seller account separately.</small>
 {stores.map(s=><button key={s.id} aria-pressed={selected===s.id} onClick={()=>select(s.id)}>{s.name} · {s.currency}</button>)}
 {auth?<><a href={auth} target="_blank" rel="noreferrer">Authorize on Etsy ↗</a>
 <input readOnly aria-label="Authorization link to copy" value={auth} onFocus={e=>e.target.select()}/>
 <input type="password" placeholder="Paste full redirected URL" value={callback} onChange={e=>redirect(e.target.value)}/>
 <button disabled={!callback} onClick={()=>perform('finishEtsy')}>Finish connection</button>
 <button onClick={()=>{url('');redirect('')}}>Cancel</button></>:<button onClick={()=>perform('connectEtsy')}>Connect another shop</button>}
 {shop&&<><label>Price in {shop.currency}<input inputMode="decimal" value={price} onChange={e=>cost(e.target.value)}/></label>
 <label>Etsy seller taxonomy ID<input inputMode="numeric" value={taxonomy} onChange={e=>category(e.target.value)}/></label>
 <button disabled={!price||!taxonomy||!title.trim()} onClick={()=>confirm('etsyDraft')}>Review draft for {shop.name}</button>
 <button onClick={()=>confirm('removeShop')}>Disconnect {shop.name}</button></>}
 </details></section></fieldset>
 <div role="status">{busy?'Working…':message}
 {pending&&shop&&<><p>{pending==='removeShop'?'Disconnect this shop locally?':'Upload “'+title+'” ('+rows.length+' designs and a mockup) as an unpublished draft for '+price+' '+shop.currency+'?'}</p>
 <strong>{shop.name} · #{shop.id} </strong><button onClick={()=>confirm('')}>Cancel</button> <button className="primary" onClick={()=>perform(pending)}>{pending==='removeShop'?'Disconnect':'Upload draft'}</button></>}</div></div>
}
