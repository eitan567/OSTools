export function filename(input:string){
 const stem=input.replace(/\.(jpe?g|png|webp)$/i,'').normalize('NFKD')
  .replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-')
  .slice(0,90).replace(/^-+|-+$/g,'')
 if(!stem)return ''
 return (/^(con|nul|prn|aux|com\d|lpt\d)$/.test(stem)?'image-':'')+stem+'.jpg'
}
export type AssetName={id:string,name:string,original?:string,exportName?:string}
export function uniqueNames(library:AssetName[],items:{id:string,text:string}[]){
 const taken=new Map<string,string>()
 for(const r of library){
  for(const v of [r.name,r.original,r.exportName]){
   if(!v)continue
   const key=v.toLowerCase()
   taken.set(key,taken.has(key)&&taken.get(key)!==r.id?'':r.id)
  }
 }
 return items.map(({id,text})=>{
  const base=filename(text)
  let name=base,n=2
  while(taken.has(name)&&taken.get(name)!==id)name=base.slice(0,-4)+'-'+(n++)+'.jpg'
  taken.set(name,id)
  return name
 })
}
