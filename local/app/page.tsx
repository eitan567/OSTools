'use client'
import {useEffect,useRef,useState} from 'react'
type Meta={title:string,keywords:string,category:number}
type Row=Partial<Meta>&{id:string,name:string,width:number,height:number,issue:string}
declare global {interface Window {OSTVision:{beginBatch:()=>void,analyze:(canvas:HTMLCanvasElement)=>Promise<Meta>}}}
const api='/api/batch'
const preview=(id:string)=>api+'?thumb='+id
async function request(body:object|File){
 const upload=body instanceof File
 const r=await fetch(api+(upload?'?name='+encodeURIComponent(body.name):''),{method:'POST',headers:{'x-ost':'local'},body:upload?body:JSON.stringify(body)})
 if(!r.ok)throw Error((await r.json()).error)
 return r
}
async function analyze(id:string){
 const img=new Image();img.src=preview(id);await img.decode()
 const c=document.createElement('canvas');c.width=img.width;c.height=img.height;c.getContext('2d')!.drawImage(img,0,0)
 const result=await window.OSTVision.analyze(c)
 return result
}
export default function Page(){
 const [rows,setRows]=useState<Row[]>([]),[selected,setSelected]=useState<string[]>([]),[filter,setFilter]=useState('All')
 const [message,note]=useState(''),[busy,setBusy]=useState(false),[target,setTarget]=useState(4)
 const picker=useRef<HTMLInputElement>(null)
 async function refresh(){const response=await fetch(api,{cache:'no-store'});if(!response.ok)throw Error('Local server unavailable');const data:Row[]=await response.json();setRows(data);return data}
 useEffect(()=>{refresh().catch(e=>note(e.message))},[])
 const status=(r:Row)=>r.issue?'Review':!r.title?'Pending':r.width*r.height<target*1e6?'Too small':'Ready'
 const visible=rows.filter(r=>filter==='All'||status(r)===filter)
 const ready=rows.filter(r=>status(r)==='Ready')
 const chosen=rows.filter(r=>selected.includes(r.id))
 const all=visible.length>0&&visible.every(r=>selected.includes(r.id))
 async function run(files:File[]=[],retry=false){
  if(busy)return
  setBusy(true)
  let added=0,skipped=0,failed=0
  try{
   for(const [i,f] of files.entries()){
    note('Importing '+(i+1)+' / '+files.length+' · '+f.name)
    const result=await (await request(f)).json()
    added+=result.added;skipped+=result.duplicates;failed+=result.errors.length
   }
   const pending=(await refresh()).filter(r=>!r.title&&(!r.issue||retry)&&(!retry||!selected.length||selected.includes(r.id)))
   if(pending.length&&!window.OSTVision)throw Error('Vision unavailable. Run npm run models and reload.')
   window.OSTVision?.beginBatch()
   for(const [i,r] of pending.entries()){
    note('Analyzing '+(i+1)+' / '+pending.length)
    let meta:Meta|{issue:string}
    try{meta=await analyze(r.id)}catch(e){
      const issue=e instanceof Error?e.message:'Analysis failed'
      if(issue.includes('Model unavailable'))throw Error(issue)
      meta={issue}
    }
    await request({action:'analyze',id:r.id,...meta})
    if((i+1)%10===0)await refresh()
   }
   const data=await refresh()
   note(added+' added · '+skipped+' duplicates · '+failed+' unsupported · '+data.filter(r=>r.issue).length+' need review')
  }catch(e){note((e as Error).message);await refresh().catch(()=>{})}finally{setBusy(false)}
 }
 async function processSelected(action:string){
  setBusy(true)
  try{
   if(action==='export'){
    note('Preparing ZIP…')
    const response=await request({action,ids:selected,target})
    const a=document.createElement('a');a.href=URL.createObjectURL(await response.blob());a.download='OSTools.zip';a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),60000);note('ZIP prepared · '+selected.length+' images and CSV')
   }else{
    for(const r of chosen.filter(r=>r.width*r.height<target*1e6)){
      note('Upscaling '+r.name);await request({action,id:r.id,target})
    }
    note('Upscaling complete')
   }
  }catch(e){note((e as Error).message)}finally{setBusy(false);await refresh().catch(()=>{})}
 }
 return <main onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(!busy)run([...e.dataTransfer.files])}}>
  <script async src="/vision.js"/>
  <header><strong>OSTools</strong><span>Local workspace</span></header>
  <div className="line"><h1>Stock Image Processor</h1>
   <input hidden multiple ref={picker} type="file" accept=".jpg,.jpeg,.png,.webp,.zip" onChange={e=>{run(Array.from(e.target.files||[]));e.target.value=''}}/>
   <button className="primary" disabled={busy} onClick={()=>picker.current?.click()}>＋ Import images or ZIP</button></div>
  <div className="line"><div className="tabs">{['All','Pending','Too small','Review','Ready'].map(s=><button key={s} aria-pressed={filter===s} onClick={()=>setFilter(s)}>{s} {s==='All'?rows.length:rows.filter(r=>status(r)===s).length}</button>)}</div></div>
  <section><div className="bar">
   <button disabled={busy||!ready.length} onClick={()=>setSelected(ready.map(r=>r.id))}>Select ready</button>
   <button disabled={busy||!selected.length} onClick={()=>setSelected([])}>Clear ({selected.length})</button>
   <button disabled={busy||!rows.length} onClick={()=>run([],true)}>Retry analysis</button>
   <label>Target <select disabled={busy} value={target} onChange={e=>setTarget(+e.target.value)}>{[4,6,8,12,16,24].map(n=><option value={n} key={n}>{n} MP</option>)}</select></label>
   <button disabled={busy||!chosen.some(r=>r.width*r.height<target*1e6)} onClick={()=>processSelected('upscale')}>Upscale selected</button>
   <button className="primary" disabled={busy||!chosen.length||chosen.some(r=>status(r)!=='Ready')} onClick={()=>processSelected('export')}>Export ZIP + CSV</button>
  </div>
  <div role="status">{message||'Drop images or a ZIP anywhere to start automatic analysis.'}</div>
  <div className="scroll"><table><thead><tr><th><input aria-label="Select visible" type="checkbox" checked={all} disabled={busy||!visible.length} onChange={()=>setSelected(all?selected.filter(id=>!visible.some(r=>r.id===id)):[...new Set([...selected,...visible.map(r=>r.id)])])}/></th>
   {['Image','Filename','Status','Size','Title','Keywords','Category'].map(h=><th key={h}>{h}</th>)}</tr></thead>
   <tbody>{visible.map(r=><tr key={r.id}><td><input type="checkbox" aria-label={r.name} disabled={busy} checked={selected.includes(r.id)} onChange={e=>setSelected(e.target.checked?[...selected,r.id]:selected.filter(id=>id!==r.id))}/></td>
   <td><img loading="lazy" alt="" src={preview(r.id)}/></td><td>{r.name}</td><td><b data-ready={status(r)==='Ready'}>{status(r)}</b><small>{r.issue}</small></td>
   <td>{r.width}×{r.height}<small>{(r.width*r.height/1e6).toFixed(2)} MP</small></td><td>{r.title}</td><td>{r.keywords}</td><td>{r.category}</td></tr>)}</tbody></table></div>
   {!visible.length&&<p>{rows.length?'No matching images':'Import JPEG, opaque PNG or WebP images to begin.'}</p>}
  </section>
 </main>
}
