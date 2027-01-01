import {tr} from './language'
import {useEffect,useLayoutEffect,useRef,useState} from 'react'

type Preference={pages:boolean}

// Older workspaces stored one mode per view. Use the opening view once,
// then persist a single library preference on the next mode change.
function readMode(saved:string,openingView:string){
 try{
  const prefs=JSON.parse(saved||'{}')
  if(typeof prefs?.pages==='boolean')return prefs.pages
  return (prefs?.[openingView]??prefs?.Table??prefs?.Gallery??prefs?.Cards)?.pages===true
 }catch{return false}
}
const batch=48

export function useLibraryNavigation<T>(items:T[],view:string,filter:string,query:string,active:boolean,density:string,saved:string,save:(value:string)=>Promise<void>,report:(message:string)=>void,fitColumns?:(root:HTMLDivElement,scale:number)=>void){
 const openingView=useRef(view)
 const pages=readMode(saved,openingView.current)
 const [size,setSize]=useState(1)
 const key=JSON.stringify([pages?null:view,filter,query,pages])
 const [position,setPosition]=useState({key,index:0})
 const [saving,setSaving]=useState(false)
 const scroller=useRef<HTMLDivElement>(null)
 const count=items.length
 const last=Math.max(0,Math.ceil(count/(pages?size:batch))-1)
 const index=key===position.key?Math.min(pages?Math.floor(position.index/size):position.index,last):0
 const start=pages?index*size:0
 const end=Math.min(count,(index+1)*(pages?size:batch))
 const shown=items.slice(start,end)
 const pageKey=view+key
 useEffect(()=>{
  if(position.key!==key)setPosition({key,index:0})
  else if(pages&&position.index>=count&&position.index!==start)setPosition({key,index:start})
 },[position,key,pages,count,start])
 const populated=count>0
 const [zoom,setZoom]=useState(100)
 useLayoutEffect(()=>{
  const root=scroller.current
  if(!root||active)return
  // Scale the grid itself so CSS auto-fill and the pager use the same dimensions.
  const content=root.querySelector('table')??root
  content.style.zoom=String(zoom/100)
  function wheel(e:WheelEvent){
   if(!e.ctrlKey||!e.deltaY)return
   e.preventDefault()
   setZoom(z=>Math.min(150,Math.max(75,z-Math.sign(e.deltaY)*12.5)))
  }
  function reset(e:KeyboardEvent){
   if(e.ctrlKey&&e.key==='0'&&!document.querySelector('dialog[open]')){
    e.preventDefault()
    setZoom(100)
   }
  }
  root.addEventListener('wheel',wheel,{passive:false})
  window.addEventListener('keydown',reset)
  return ()=>{
   root.removeEventListener('wheel',wheel)
   window.removeEventListener('keydown',reset)
  }
 },[zoom,view,key,active,populated])
 useLayoutEffect(()=>{
  if(pages&&scroller.current)scroller.current.scrollTop=0
 },[pageKey,pages,index])

 useLayoutEffect(()=>{
  const root=scroller.current
  if(!pages||active||!root)return
  const header=root.querySelector('thead')
  function fit(){
   if(!root)return
   if(header)fitColumns?.(root,zoom/100)
   const css=getComputedStyle(root)
   const height=root.clientHeight-(header?.getBoundingClientRect().height||0)
   const gap=parseFloat(css.rowGap)||0
   const padding=parseFloat(css.paddingTop)+parseFloat(css.paddingBottom)
   const minHeight=parseFloat(css.getPropertyValue('--min-row'))
   let rows=Math.max(1,Math.floor((height-padding+gap)/(minHeight+gap)))
   if(header){
    const scale=zoom/100
    const rowHeight=minHeight*scale
    const available=Math.max(0,height)
    const whole=Math.floor(available/rowHeight)
    const remainder=available-whole*rowHeight
    // Stretch complete rows over a small gap instead of exposing a sliver.
    const extra=remainder>=rowHeight/4
    rows=Math.max(1,whole+Number(extra))
    const fitted=extra?minHeight:Math.max(minHeight,Math.floor(available*64/rows)/64/scale)
    root.style.setProperty('--fit-row',fitted+'px')
   }
   const columns=header?1:css.gridTemplateColumns.split(' ').length
   root.style.setProperty('--page-rows',String(rows))
   setSize(Math.max(1,rows*columns))
  }
  fit()
  const observer=new ResizeObserver(fit)
  observer.observe(root)
  if(header)observer.observe(header)
  return ()=>observer.disconnect()
 },[active,pages,pageKey,populated,density,zoom,fitColumns])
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
  try{await save(JSON.stringify(next))}
  catch(error){report((error as Error).message)}
  finally{setSaving(false)}
 }
 function move(label:string,to:number,text:string){
  return <button dir="ltr" aria-label={tr(label)} title={tr(label)} disabled={to<0||to>last||to===index} onClick={()=>setPosition({key,index:to*size})}>{text}</button>
 }
 const modes=<div className="modes" role="group" aria-label={tr("Navigation mode")}>
  {[true,false].map(value=>{
   const label=value?'Pages':'Infinite'
   return <button key={label} disabled={saving} aria-label={tr(label)} data-tip={tr(value?'Pages · fit to window':'Infinite scroll')} aria-pressed={pages===value} onClick={()=>pages!==value&&change({pages:value})}>
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
     <path d={value?'M8 4h12v14H8zM4 8v13h12M11 9h6M11 13h4':'M12 12C9 8 8 7 6 7a5 5 0 0 0 0 10c4 0 8-10 12-10a5 5 0 0 1 0 10c-2 0-3-1-6-5Z'}/>
    </svg></button>
  })}
 </div>
 const controls=pages&&<div className="libraryNav" role="navigation" aria-label={tr("Library navigation")}>
  <span className="range" aria-live="polite"><bdi dir="ltr">{start+1}–{end}</bdi> {tr("of")} {count}</span>
   <div className="steps">{move('First page',0,'«')}{move('Previous page',index-1,'‹')}<span dir="ltr" aria-live="polite">{index+1} / {last+1}</span>{move('Next page',index+1,'›')}{move('Last page',last,'»')}</div>
 </div>
 return {modes,shown,scope:pages?shown:items,scroller,pageKey,controls,pages}
}