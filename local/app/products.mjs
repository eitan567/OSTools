import sharp from 'sharp'
import yazl from 'yazl'
import {buffer} from 'node:stream/consumers'
import {execFile} from 'node:child_process'
import {existsSync} from 'node:fs'
import {readFile} from 'node:fs/promises'
import {resolve} from 'node:path'
const limit=20_000_000
import {types,ProductError} from './product-types.mjs'
// DISABLED, kept on request: import {placeDesign} from './mockup-scenes.mjs'
import {shapeOf,maxReferences} from './mockup-prompts.mjs'
export {ProductError}
const formats={'Digital paper':[1,1],'Phone wallpapers':[9,16],'Desktop wallpapers':[16,9],'Wall art':[4,5],'Greeting cards':[5,7],'Printable bookmarks':[1,3],'Coloring pages':[17,22]}
export async function similar(images){
 const bin=resolve('desktop/native/bin/ost-similar.exe')
 if(!existsSync(bin)||images.length<2)return []
 const hashes=[]
 for(const item of images)hashes.push(await sharp(item.path).flatten({background:'white'}).greyscale().resize(9,8,{fit:'fill'}).raw().toBuffer())
 return new Promise((ok,no)=>{
  const child=execFile(bin,[],{timeout:10000,windowsHide:true},(err,stdout)=>{
   if(err)return no(new ProductError('Similarity check unavailable. Rebuild the native tool.'))
   ok(stdout.trim().split('\n').filter(Boolean).map(line=>line.trim().split(' ').map(i=>Number(i)+1)))
  })
  child.stdin.on('error',()=>{})
  child.stdin.end(Buffer.concat(hashes))
 })
}
async function zip(files){
 const z=new yazl.ZipFile()
 const done=buffer(z.outputStream)
 for(const f of files)z.addBuffer(f.bytes,f.name,{compress:false})
 z.end()
 return done
}
export async function packs(files){
 const bins=[]
 for(const f of [...files].sort((a,b)=>b.bytes.length-a.bytes.length)){
  const cost=f.bytes.length+512
  if(cost>limit-128)throw new ProductError('One file is too large for an Etsy ZIP. Reduce its dimensions.')
  let bin=bins.find(b=>b.size+cost<=limit)
  if(!bin){bin={size:128,files:[]};bins.push(bin)}
  if(bins.length>5)throw new ProductError('More than five ZIPs required. Select fewer files.')
  bin.size+=cost;bin.files.push(f)
 }
 const result=[]
 for(const bin of bins){
  const bytes=await zip(bin.files)
  if(bytes.length>limit)throw new ProductError('Archive exceeds 20 MB.')
  result.push({name:'collection-'+(result.length+1)+'.zip',bytes})
 }
 return result
}
function check(items,product){
 if(!items.length||items.length>100||!types.includes(product?.type)||!['AI mockup','Gallery','Frame','Card'].includes(product.scene))throw new ProductError('Select 1–100 images and a product type.')
 if(['Clip art','Stickers'].includes(product.type)&&items.some(x=>!x.alpha))throw new ProductError('Select transparent PNG or WebP files for cutout products. Opaque photos cannot become transparent by changing the extension.')
}
export async function mockup(items,scene){
 const layers=[],gallery=scene==='Gallery',framed=scene==='Frame'
 const count=gallery?Math.min(9,items.length):1
 const cols=Math.ceil(Math.sqrt(count)),rows=Math.ceil(count/cols)
 const cell=Math.floor(Math.min(1440/cols,1040/rows))
 let shapes='<defs><linearGradient id="wall" x2="1" y2="1"><stop stop-color="#faf6ec"/><stop offset="1" stop-color="#c7c1af"/></linearGradient><filter id="shadow"><feGaussianBlur stdDeviation="15"/></filter></defs><rect width="1600" height="1200" fill="url(#wall)"/>'
 for(let i=0;i<count;i++){
  const pic=await sharp(items[i].bytes||items[i].path).rotate().resize(cell-92,cell-92,{fit:'inside'}).png().toBuffer({resolveWithObject:true})
  const {width:w,height:h}=pic.info
  const x=Math.round(800+((i%cols)-(Math.min(cols,count-Math.floor(i/cols)*cols)-1)/2)*cell-w/2)
  const y=Math.round(600+(Math.floor(i/cols)-(rows-1)/2)*cell-h/2)
  const pad=framed?64:24
  const rect='width="'+(w+2*pad)+'" height="'+(h+2*pad)+'"'
  shapes+='<rect x="'+(x-pad+14)+'" y="'+(y-pad+25)+'" '+rect+' fill="#372719" opacity=".28" filter="url(#shadow)"/><rect x="'+(x-pad)+'" y="'+(y-pad)+'" '+rect+' fill="#fffef9" '+(framed?'stroke="#382c20" stroke-width="26"':'')+'/>'
  layers.push({input:pic.data,left:x,top:y})
 }
 return sharp(Buffer.from('<svg width="1600" height="1200" xmlns="http://www.w3.org/2000/svg">'+shapes+'</svg>')).composite(layers).jpeg({quality:92}).toBuffer()
}
// The largest centred area with the product's proportions, as in the buyer's file.
function area(w,h,aspect){
 const [a,b]=aspect,unit=Math.floor(Math.min(w/a,h/b))
 if(unit<1)throw new ProductError('Source too small for this aspect ratio.')
 return [unit*a,unit*b]
}
const leadIndex=(items,product)=>Math.max(0,items.findIndex(x=>x.id&&x.id===product.coverId))
/** What the image generator receives: every design as the buyer gets it, reduced for upload. @param {any[]} items @param {any} product */
export async function mockupReferences(items,product){
 check(items,product)
 if(items.length>maxReferences)throw new ProductError('Show up to nine designs in one mockup.')
 const aspect=formats[product.type],side=items.length>4?1280:items.length>1?1600:2048
 return Promise.all(items.map(async item=>{
  const upright=await sharp(item.path).rotate().flatten({background:'white'}).toBuffer({resolveWithObject:true})
  const [w,h]=aspect?area(upright.info.width,upright.info.height,aspect):[upright.info.width,upright.info.height]
  const cut=aspect?await sharp(upright.data).resize(w,h,{fit:'cover',position:'centre'}).toBuffer():upright.data
  const bytes=await sharp(cut).resize(side,side,{fit:'inside',withoutEnlargement:true}).toColourspace('srgb').jpeg({quality:93,chromaSubsampling:'4:4:4'}).toBuffer()
  return {bytes,shape:shapeOf(w,h)}
 }))
}
/** A frame colour that suits the whole set, so every mockup of it gets the same one. @param {any[]} items */
export async function frameTone(items){
 const sum=[0,0,0]
 for(const item of items){
  const px=await sharp(item.path).flatten({background:'white'}).toColourspace('srgb').resize(1,1,{fit:'fill'}).removeAlpha().raw().toBuffer()
  for(let c=0;c<3;c++)sum[c]+=px[c]/items.length
 }
 const [r,g,b]=sum,light=.2126*r+.7152*g+.0722*b,warm=r-b
 if(light<70)return 'Black'
 if(warm>14)return light>140?'Oak':'Walnut'
 return warm<-12?'White':'Black'
}
/** @param {any[]} items @param {any} product @param {boolean} [preview] @param {Buffer[]} [made] Mockups returned by the image generator, cover first. */
export async function prepareProduct(items,product,preview=false,made=[]){
 check(items,product)
 const realistic=product.scene==='AI mockup'
 if(realistic&&preview)return {covers:[],similar:await similar(items),native:existsSync(resolve('desktop/native/bin/ost-similar.exe'))}
 if(realistic&&!made.length)throw new ProductError('Create a realistic mockup first.')
 if(made.length>20)throw new ProductError('Etsy accepts up to 20 images. Remove some mockups.')
 // The chosen design leads the mockup. Buyer files keep their order.
 const lead=leadIndex(items,product)
 let shown=null
 const files=[],dims=[]
 let total=0
 const aspect=formats[product.type]
 for(const [i,item] of items.entries()){
  if(preview&&(product.scene==='Gallery'?i>=9:i!==lead))continue
  const input=sharp(item.path)
  const m=await input.metadata()
  let w=m.width,h=m.height
  if(aspect){
   ;[w,h]=area(w,h,aspect)
   input.resize(w,h,{fit:'cover',position:'centre'})
  }
  const png=!!item.alpha
  const bytes=aspect?await (png?input.png():input.withIccProfile('srgb').jpeg({quality:96,chromaSubsampling:'4:4:4'})).toBuffer():await readFile(item.path)
  total+=bytes.length
  if(total>5*limit)throw new ProductError('Reduce this set to under 100 MB.')
  const stem=String(item.exportName||item.original||item.name).replace(/\.[^.]+$/,'').replace(/[^a-z0-9_-]+/gi,'-').slice(0,50)||'design'
  if(i===lead)shown=files.length
  files.push({name:String(i+1).padStart(3,'0')+'-'+stem+(png?'.png':'.jpg'),bytes})
  dims.push(w+' × '+h)
 }
 const first=files[shown??0],ordered=product.scene==='Gallery'?files:[first,...files.filter(f=>f!==first)]
 // DISABLED, kept on request: const cover=product.scene==='AI scene'?await placeDesign(scene,ordered,product.type):await mockup(ordered,product.scene)
 const covers=realistic?await Promise.all(made.map(b=>sharp(b,{limitInputPixels:100000000}).rotate().flatten({background:'white'}).jpeg({quality:95,chromaSubsampling:'4:4:4'}).toBuffer())):[await mockup(ordered,product.scene)]
 if(preview)return {covers,similar:await similar(items),native:existsSync(resolve('desktop/native/bin/ost-similar.exe'))}
 const downloads=await packs(files)
 const title=String(product.title||'').trim()
 if(!title||title.length>140)throw new ProductError('Enter a product title up to 140 characters.')
 const tags=[...new Set(String(product.tags||'').split(',').map(s=>s.trim().toLowerCase()).filter(Boolean))]
 if(tags.length>13||tags.some(t=>t.length>20||!/^[\p{L}\p{N}][\p{L}\p{N} '-]*$/u.test(t)))throw new ProductError('Use up to 13 tags, each up to 20 characters.')
 const description=[String(product.description||'').trim(),product.type+' • '+files.length+' digital files in '+downloads.length+' ZIP archive(s). No physical item included.','Dimensions in pixels: '+[...new Set(dims)].join(', ')+'.',product.ai?'Created with the assistance of generative AI.':''].filter(Boolean).join('\n\n')
 return {downloads,covers,title,description,tags}
}
/** @param {Buffer[]} covers */
export const imageNames=covers=>covers.map((bytes,i)=>({name:covers.length===1?'mockup.jpg':'mockup-'+String(i+1).padStart(2,'0')+'.jpg',bytes}))
export async function sellerKit(product){
 return zip([...product.downloads.map(f=>({...f,name:'Buyer/'+f.name})),...imageNames(product.covers).map(f=>({...f,name:'Listing/'+f.name})),{name:'Listing/listing.txt',bytes:Buffer.from([product.title,product.description,'Tags: '+product.tags.join(', ')].join('\n\n'))}])
}
