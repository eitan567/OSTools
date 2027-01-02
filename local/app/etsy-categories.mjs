// Etsy's own category names, so no numeric ID has to be known.
/** @typedef {{id:string,name:string,path:string}} Category */
/** @param {any[]} nodes @param {string[]} above @returns {Category[]} */
export function flatten(nodes,above=[]){
 return (Array.isArray(nodes)?nodes:[]).flatMap(n=>{
  const path=[...above,String(n.name)]
  return [{id:String(n.id),name:String(n.name),path:path.join(' › ')},...flatten(n.children,path)]
 })
}
// The first name that exists in Etsy's current list is proposed.
const fitting={
 'Image set':['Digital Prints'],'Wall art':['Digital Prints'],
 'Clip art':['Clip Art','Digital Prints'],'Digital paper':['Digital Paper','Scrapbook Paper','Digital Prints'],
 'Phone wallpapers':['Wallpapers','Digital Prints'],'Desktop wallpapers':['Wallpapers','Digital Prints'],
 'Greeting cards':['Greeting Cards','Cards'],Stickers:['Stickers'],
 'Printable bookmarks':['Bookmarks'],'Coloring pages':['Coloring Books','Coloring Pages','Digital Prints']
}
/** @param {string} type @param {Category[]} list @returns {Category|undefined} */
export function suggestCategory(type,list){
 for(const name of [...(fitting[type]||[]),'Prints']){
  const found=list.find(c=>c.name.toLowerCase()===name.toLowerCase())
  if(found)return found
 }
}
// Etsy sends English names. Common Hebrew words find them too.
const hebrew=[['דיגיטל','digital'],['הדפס','print'],['תמונ','print'],['מדבק','sticker'],['כרטיס','card'],['ברכה','greeting'],['סימני','bookmark'],['צביעה','coloring'],['נייר','paper'],['אמנות','art'],['ציור','painting'],['צילום','photo'],['פוסטר','poster'],['ספר','book'],['קיר','wall'],['הזמנ','invitation'],['תבני','template']]
/** @param {string} text @param {Category[]} list @returns {Category[]} */
export function searchCategories(text,list){
 const words=text.toLowerCase().split(/\s+/).filter(Boolean).map(w=>hebrew.find(([h])=>w.includes(h))?.[1]||w)
 if(!words.length)return []
 const weight=c=>words.every(w=>c.name.toLowerCase().includes(w))?0:1
 return list.filter(c=>words.every(w=>c.path.toLowerCase().includes(w))).sort((a,b)=>weight(a)-weight(b)||a.path.length-b.path.length).slice(0,40)
}
