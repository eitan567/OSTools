import {useEffect,useRef,useState} from 'react'

type Preference={pages:boolean,size:number}
const sizes=[12,24,48,96]
const batch=48

export function useLibraryNavigation<T>(items:T[],view:string,filter:string,query:string,active:boolean,saved:string,save:(value:string)=>Promise<void>,report:(message:string)=>void){
 let preferences:Record<string,Preference>={}
 try{preferences=JSON.parse(saved)||{}}catch{}
 const pages=preferences[view]?.pages===true
 const size=sizes.includes(preferences[view]?.size)?preferences[view].size:24
 const key=JSON.stringify([view,filter,query,pages,size])
 const [position,setPosition]=useState({key,index:0})
 const [saving,setSaving]=useState(false)
 const scroller=useRef<HTMLDivElement>(null)
 const count=items.length
 const last=Math.max(0,Math.ceil(count/(pages?size:batch))-1)
 const index=key===position.key?Math.min(position.index,last):0
 const start=pages?index*size:0
 const end=Math.min(count,(index+1)*(pages?size:batch))
 const shown=items.slice(start,end)
 const pageKey=key+(pages?index:'')
 useEffect(()=>{
  if(position.key!==key||position.index!==index)setPosition({key,index})
 },[position,key,index])
 useEffect(()=>{
  const root=scroller.current
  if(active||pages||!root||end>=count)return
  const target=root.querySelector(view==='Table'?'tbody tr:last-child':'article:last-child')
  if(!target)return
  let live=true
  const observer=new IntersectionObserver(entries=>{
   if(live&&entries.some(entry=>entry.isIntersecting)){
    live=false
    setPosition({key,index:index+1})
   }
  },{root,rootMargin:'0px 0px 240px 0px'})
  observer.observe(target)
  return ()=>{live=false;observer.disconnect()}
 },[key,active,pages,view,index,end,count,items[end-1]])
 async function change(next:Preference){
  setSaving(true)
  try{await save(JSON.stringify({...preferences,[view]:next}))}
  catch(error){report((error as Error).message)}
  finally{setSaving(false)}
 }
 function move(label:string,to:number,text:string){
  return <button aria-label={label} title={label} disabled={to<0||to>last||to===index} onClick={()=>setPosition({key,index:to})}>{text}</button>
 }
 const controls=<div className="libraryNav" role="navigation" aria-label="Library navigation">
  <div className="modes">{[true,false].map(value=><button key={String(value)} disabled={saving} aria-pressed={pages===value} onClick={()=>pages!==value&&change({pages:value,size})}>{value?'Pages':'Infinite'}</button>)}</div>
  <span className="range" aria-live="polite">{start+1}–{end} of {count}</span>
  {pages&&<>
   <button className="pageSize" title="Change items per page" aria-label={'Items per page: '+size} disabled={saving} onClick={()=>change({pages,size:sizes[(sizes.indexOf(size)+1)%sizes.length]})}>{size}<span> / page</span></button>
   <div className="steps">{move('First page',0,'«')}{move('Previous page',index-1,'‹')}<span aria-live="polite">{index+1} / {last+1}</span>{move('Next page',index+1,'›')}{move('Last page',last,'»')}</div>
  </>}
 </div>
 return {shown,scope:pages?shown:items,scroller,pageKey,controls,pages}
}