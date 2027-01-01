import sharp from 'sharp'
import {ProductError} from './product-types.mjs'

// The generator paints an empty scene with one flat magenta surface. The real design is placed there afterwards,
// so the listing shows the exact file the buyer receives.
const key='The placeholder surface is one flat, evenly lit, uniform pure magenta (#FF00FF) rectangle with four clearly visible straight corners. It has no texture, reflection, glare, text or pattern, and nothing overlaps it. Magenta and pink appear nowhere else in the image.'
const places={
 'Living room':'a bright contemporary living room above a linen sofa, with a wooden side table, a ceramic lamp and a small plant to the side',
 Bedroom:'a calm bedroom above an upholstered headboard with layered neutral bedding and a bedside table',
 'Home office':'a tidy home office above a wooden desk with books, a lamp and a chair',
 Nursery:'a cozy nursery above a wooden dresser with soft toys and a woven basket',
 Cafe:'a stylish cafe wall above a small table with two chairs and warm pendant light'
}
const framed=place=>shape=>'One '+shape+' picture in a slim natural oak frame hangs at a realistic size on the wall of '+places[place]+'. The whole artwork area inside the frame is the placeholder. The frame fills about a third of the image height.'
const table=text=>()=>text
const products={
 'Image set':{framed:true},'Wall art':{framed:true},'Digital paper':{fit:'cover',shape:'square',text:table('A square sheet of scrapbook paper lies flat on a craft table beside scissors, ribbon, washi tape and wrapped gifts. The whole top side of the sheet is the placeholder. Slightly angled view from above.')},
 'Phone wallpapers':{fit:'cover',shape:'tall 9:16',text:table('A modern smartphone with thin bezels stands upright on a small stand on a wooden desk beside a coffee cup and a notebook. Its entire display is the placeholder, without a notch, icons or clock.')},
 'Desktop wallpapers':{fit:'cover',shape:'wide 16:9',text:table('A large modern monitor with thin bezels on a tidy desk with a keyboard, a mouse, a lamp and a plant. Its entire display is the placeholder, without icons.')},
 'Greeting cards':{fit:'cover',shape:'portrait 5:7',text:table('A greeting card stands upright on a linen covered table beside a kraft envelope, a pen and small dried flowers. The whole front of the card is the placeholder.')},
 Stickers:{sheet:true,shape:'portrait',text:table('A sticker sheet lies on a light desk beside a laptop, a notebook and a pen. The whole sheet is the placeholder. Slightly angled view from above.')},
 'Clip art':{sheet:true,shape:'square',text:table('A square printed art card lies on a craft table with watercolor brushes, scissors and paper flowers around it. The whole card is the placeholder. Slightly angled view from above.')},
 'Printable bookmarks':{fit:'cover',shape:'tall narrow 1:3',text:table('A paper bookmark with a small tassel lies on the page of an open book on a wooden table beside a cup of tea. The whole bookmark paper is the placeholder and it fills half of the image height. View from above.')},
 'Coloring pages':{fit:'contain',shape:'portrait 17:22',text:table('A sheet of paper lies on a wooden desk surrounded by colored pencils and a sharpener. The whole sheet is the placeholder. View from above.')}
}
export function scenePrompt(type,place,width=1,height=1){
 const product=products[type]
 if(!product||product.framed&&!places[place])throw new ProductError('Select 1–100 images and a product type.')
 const ratio=width/height
 const shape=product.shape||(type==='Wall art'?'portrait 4:5':ratio>1.08?'landscape '+ratio.toFixed(2)+':1':ratio<.93?'portrait 1:'+(1/ratio).toFixed(2):'square')
 return 'Photorealistic product photograph for an online shop, natural daylight, soft realistic shadows, shallow styling, uncluttered, nearly straight-on camera. '+(product.framed?framed(place)(shape):product.text())+' The placeholder has '+shape+' proportions. '+key+' No people, hands, logos, brand names, captions or watermarks.'
}

const isKey=(r,g,b)=>Math.min(r,b)-g>58&&Math.min(r,b)>1.45*g&&Math.abs(r-b)<110
function largestArea(mask,w,h){
 const seen=new Uint8Array(w*h),queue=new Int32Array(w*h)
 let best=null,total=0
 for(let start=0;start<w*h;start++){
  if(!mask[start]||seen[start])continue
  let head=0,tail=0
  queue[tail++]=start;seen[start]=1
  while(head<tail){
   const p=queue[head++],x=p%w
   for(const n of [x?p-1:-1,x<w-1?p+1:-1,p-w,p+w])if(n>=0&&n<w*h&&mask[n]&&!seen[n]){seen[n]=1;queue[tail++]=n}
  }
  total+=tail
  if(!best||tail>best.length)best=queue.slice(0,tail)
 }
 return {best,total}
}
// Maps the output quadrilateral back to the unit square.
function inverse(q){
 const [[x0,y0],[x1,y1],[x2,y2],[x3,y3]]=q
 const dx1=x1-x2,dx2=x3-x2,sx=x0-x1+x2-x3,dy1=y1-y2,dy2=y3-y2,sy=y0-y1+y2-y3
 const det=dx1*dy2-dx2*dy1,g=(sx*dy2-dx2*sy)/det,h=(dx1*sy-sx*dy1)/det
 const a=x1-x0+g*x1,b=x3-x0+h*x3,c=x0,d=y1-y0+g*y1,e=y3-y0+h*y3,f=y0
 return [e-f*h,c*h-b,b*f-c*e,f*g-d,a-c*g,c*d-a*f,d*h-e*g,b*g-a*h,a*e-b*d]
}
const failed=()=>new ProductError('The generated scene has no clear place for the design. Create another scene.')
export async function findSurface(data,w,h){
 const mask=new Uint8Array(w*h)
 for(let i=0;i<w*h;i++)mask[i]=isKey(data[i*3],data[i*3+1],data[i*3+2])?1:0
 const {best,total}=largestArea(mask,w,h)
 if(!best||best.length<w*h*.012||best.length>w*h*.8||total-best.length>best.length*.04)throw failed()
 const pick=score=>{let top=-Infinity,at;for(const p of best){const x=p%w,y=(p-x)/w,v=score(x,y);if(v>top){top=v;at=[x,y]}}return at}
 const [tl,tr,br,bl]=[pick((x,y)=>-x-y),pick((x,y)=>x-y),pick((x,y)=>x+y),pick((x,y)=>y-x)]
 const quad=[tl,[tr[0]+1,tr[1]],[br[0]+1,br[1]+1],[bl[0],bl[1]+1]]
 const area=Math.abs(quad.reduce((s,[x,y],i)=>{const [u,v]=quad[(i+1)%4];return s+x*v-u*y},0))/2
 const fill=best.length/area
 if(!(fill>.88&&fill<1.1))throw failed()
 return {quad,pixels:best}
}
async function designFor(files,type,w,h){
 const product=products[type],white={r:255,g:255,b:255}
 const flat=()=>({input:{create:{width:w,height:h,channels:3,background:white}}})
 if(product.sheet){
  const count=Math.min(9,files.length),cols=Math.ceil(Math.sqrt(count)),rows=Math.ceil(count/cols),cw=Math.floor(w/cols),ch=Math.floor(h/rows)
  const layers=[]
  for(let i=0;i<count;i++){
   const {data,info}=await sharp(files[i].bytes).rotate().resize(Math.max(1,Math.floor(cw*.84)),Math.max(1,Math.floor(ch*.84)),{fit:'inside'}).png().toBuffer({resolveWithObject:true})
   layers.push({input:data,left:(i%cols)*cw+Math.floor((cw-info.width)/2),top:Math.floor(i/cols)*ch+Math.floor((ch-info.height)/2)})
  }
  return sharp(flat().input).composite(layers).removeAlpha().raw().toBuffer()
 }
 const art=sharp(files[0].bytes).rotate().flatten({background:white})
 const meta=await sharp(files[0].bytes).rotate().toBuffer({resolveWithObject:true})
 const off=Math.abs(Math.log(w/h/(meta.info.width/meta.info.height)))
 // A frame with other proportions gets a white mat instead of a cropped design.
 if(product.fit==='cover'||off<.07)return art.resize(w,h,{fit:'cover'}).removeAlpha().toColourspace('srgb').raw().toBuffer()
 const inner=await art.resize(Math.floor(w*.9),Math.floor(h*.9),{fit:'inside'}).png().toBuffer()
 return sharp(flat().input).composite([{input:inner}]).removeAlpha().raw().toBuffer()
}
export async function placeDesign(scene,files,type){
 const {data,info}=await sharp(scene,{limitInputPixels:100000000}).rotate().flatten({background:'white'}).resize(2400,2400,{fit:'inside',withoutEnlargement:true}).toColourspace('srgb').removeAlpha().raw().toBuffer({resolveWithObject:true})
 const {width:w,height:h}=info
 const {quad,pixels}=await findSurface(data,w,h)
 const far=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
 const aw=Math.max(8,Math.round((far(quad[0],quad[1])+far(quad[3],quad[2]))/2)),ah=Math.max(8,Math.round((far(quad[0],quad[3])+far(quad[1],quad[2]))/2))
 const art=await designFor(files,type,aw,ah)
 // Light falling on the placeholder, smoothed so generator noise does not reach the design.
 const weight=Buffer.alloc(w*h),value=Buffer.alloc(w*h),levels=[]
 for(const p of pixels){const v=Math.max(data[p*3],data[p*3+2]);weight[p]=255;value[p]=v;levels.push(v)}
 levels.sort((a,b)=>a-b)
 const bright=levels[Math.floor(levels.length*.9)]
 const soften=b=>sharp(b,{raw:{width:w,height:h,channels:1}}).blur(Math.max(2,Math.min(aw,ah)/40)).extractChannel(0).raw().toBuffer()
 const [sw,sv]=await Promise.all([soften(weight),soften(value)])
 let strength=0
 for(const p of pixels)strength+=Math.min(data[p*3],data[p*3+2])-data[p*3+1]
 strength/=pixels.length
 const near=Buffer.alloc(w*h)
 for(const p of pixels){const x=p%w,y=(p-x)/w;for(let j=Math.max(0,y-3);j<=Math.min(h-1,y+3);j+=3)for(let i=Math.max(0,x-3);i<=Math.min(w-1,x+3);i+=3)near[j*w+i]=1}
 const m=inverse(quad),out=Buffer.from(data)
 for(let p=0;p<w*h;p++){
  if(!near[p])continue
  const r=data[p*3],g=data[p*3+1],b=data[p*3+2]
  const a=Math.max(0,Math.min(1,(Math.min(r,b)-g-10)/(strength*.72)))
  if(!a)continue
  const x=p%w+.5,y=Math.floor(p/w)+.5,z=m[6]*x+m[7]*y+m[8]
  const u=Math.max(0,Math.min(aw-1.001,(m[0]*x+m[1]*y+m[2])/z*aw-.5)),v=Math.max(0,Math.min(ah-1.001,(m[3]*x+m[4]*y+m[5])/z*ah-.5))
  const ix=Math.floor(u),iy=Math.floor(v),fx=u-ix,fy=v-iy,o=(iy*aw+ix)*3
  const light=sw[p]>8?Math.max(.5,Math.min(1.06,sv[p]/sw[p]*255/bright)):1
  const spill=[bright,0,bright]
  for(let c=0;c<3;c++){
   const sample=(art[o+c]*(1-fx)+art[o+3+c]*fx)*(1-fy)+(art[o+aw*3+c]*(1-fx)+art[o+aw*3+3+c]*fx)*fy
   out[p*3+c]=Math.max(0,Math.min(255,Math.round(sample*light*a+Math.max(0,data[p*3+c]-spill[c]*a)*(a<1?1:0))))
  }
 }
 return sharp(out,{raw:{width:w,height:h,channels:3}}).jpeg({quality:93,chromaSubsampling:'4:4:4'}).toBuffer()
}
