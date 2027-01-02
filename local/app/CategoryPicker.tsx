import {useState} from 'react'
import {tr} from './language'
import {searchCategories} from './etsy-categories.mjs'
export type Category={id:string,name:string,path:string}
export function CategoryPicker({list,value,suggested,change}:{list:Category[],value:string,suggested:boolean,change:(id:string)=>void}){
 const [open,toggle]=useState(false),[text,search]=useState('')
 const current=list.find(c=>c.id===value),found=searchCategories(text,list)
 const close=()=>{toggle(false);search('')}
 return <div className="category"><span>{tr('Etsy category')}{current&&suggested&&!open&&<i>{tr('Suggested')}</i>}</span>
 {!open?<button type="button" disabled={!list.length} onClick={()=>toggle(true)}>{current?<><b dir="ltr">{current.name}</b><small dir="ltr">{current.path}</small></>:tr(list.length?'Choose a category':'Loading categories…')}</button>:
 <div onKeyDown={e=>{if(e.key==='Escape')close()}}><input autoFocus aria-label={tr('Search categories')} placeholder={tr('Search categories')} value={text} onChange={e=>search(e.target.value)}/>
 <div className="categoryList">{found.map(c=><button type="button" key={c.id} aria-pressed={c.id===value} onClick={()=>{change(c.id);close()}}><b dir="ltr">{c.name}</b><small dir="ltr">{c.path}</small></button>)}
 {text.trim()&&!found.length&&<small>{tr('No matching category. Try an English word.')}</small>}</div>
 <button type="button" className="quiet" onClick={close}>{tr('Cancel')}</button></div>}</div>
}
