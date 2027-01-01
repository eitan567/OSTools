import test from 'node:test'
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import sharp from 'sharp'
import {placeDesign,scenePrompt} from './app/mockup-scenes.mjs'
import {types} from './app/product-types.mjs'

const svg=body=>sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1200">'+body+'</svg>'))
const room=surface=>svg('<defs><linearGradient id="l" x2="1" y2="1"><stop stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></linearGradient></defs><rect width="1600" height="1200" fill="#d9d2c6"/><rect y="900" width="1600" height="300" fill="#8a6a4c"/><rect x="300" y="820" width="1000" height="230" rx="40" fill="#77828c"/>'+surface+'<rect width="1600" height="1200" fill="url(#l)"/>').blur(.8).jpeg({quality:85}).toBuffer()
// Red, green, blue and yellow quarters reveal rotation, mirroring and wrong corners.
const art=(w,h)=>sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'"><rect width="50%" height="50%" fill="#d02020"/><rect x="50%" width="50%" height="50%" fill="#20a020"/><rect y="50%" width="50%" height="50%" fill="#2030d0"/><rect x="50%" y="50%" width="50%" height="50%" fill="#e0c020"/></svg>')).jpeg({quality:95}).toBuffer()
const frame='<path d="M560 150L1000 190L990 740L570 775Z" fill="#f0f" stroke="#9a6b3f" stroke-width="26" stroke-linejoin="miter"/>'

test('a design is placed in perspective, with no placeholder colour left',async()=>{
 const scene=await room(frame)
 const result=await placeDesign(scene,[{bytes:await art(800,1000)}],'Wall art')
 if(process.env.MOCK_OUT){await writeFile(process.env.MOCK_OUT+'/mock-scene.jpg',scene);await writeFile(process.env.MOCK_OUT+'/mock-wall.jpg',result)}
 const {data,info}=await sharp(result).raw().toBuffer({resolveWithObject:true})
 const zoom=info.width/1600
 const at=(a,b)=>{const x=Math.round(a*zoom),y=Math.round(b*zoom);return [...data.subarray((y*info.width+x)*3,(y*info.width+x)*3+3)]}
 assert.equal(info.width,2000)
 const top=([r,g,b])=>r>150&&g>130&&b<110?'yellow':r>g&&r>b?'red':g>b?'green':'blue'
 assert.deepEqual([at(660,300),at(900,300),at(660,620),at(900,620)].map(top),['red','green','blue','yellow'])
 let left=0
 // The red and blue quarters blend to a dull purple where they meet (up to 75). The placeholder is far above that.
 for(let i=0;i<data.length;i+=3)if(Math.min(data[i],data[i+2])-data[i+1]>90)left++
 assert(left<40,'placeholder pixels left: '+left)
 // The warm frame has no pink edge: blue stays below green around the whole opening.
 let pink=0
 for(const [x,y] of [[559,400],[556,500],[994,400],[992,600],[780,168],[780,758]])for(let d=-9;d<=9;d++){
  const [r,g,b]=Math.abs(y-168)<9||Math.abs(y-758)<9?at(x,y+d):at(x+d,y)
  if(Math.min(r,b)-g>22&&b<150)pink++
 }
 assert.equal(pink,0)
 const original=await sharp(scene).raw().toBuffer(),[wall]=at(40,40)
 assert(Math.abs(original[(40*1600+40)*3]-wall)<4)
})
test('a design with other proportions gets a white mat and is not cropped',async()=>{
 const {data,info}=await sharp(await placeDesign(await room(frame),[{bytes:await art(1200,600)}],'Wall art')).raw().toBuffer({resolveWithObject:true})
 const p=(Math.round(230*info.width/1600)*info.width+Math.round(780*info.width/1600))*3
 assert(Math.min(data[p],data[p+1],data[p+2])>190)
})
test('scenes without one clear surface are rejected',async()=>{
 const files=[{bytes:await art(400,500)}]
 for(const surface of ['','<circle cx="800" cy="450" r="260" fill="#f0f"/>',frame+'<rect x="1150" y="200" width="250" height="300" fill="#f0f"/>'])
  await assert.rejects(placeDesign(await room(surface),files,'Wall art'),/no clear place/)
})
test('each product type has its own scene',()=>{
 const prompts=types.map(t=>scenePrompt(t,'Living room',3000,2000))
 assert.equal(new Set(prompts).size,types.length)
 for(const p of prompts)assert(p.length<4000&&p.includes('#FF00FF'))
 assert.match(scenePrompt('Wall art','Nursery'),/nursery/)
 assert.throws(()=>scenePrompt('Wall art','Garage'))
})
