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
 const at=(x,y)=>[...data.subarray((y*info.width+x)*3,(y*info.width+x)*3+3)]
 const top=([r,g,b])=>r>150&&g>130&&b<110?'yellow':r>g&&r>b?'red':g>b?'green':'blue'
 assert.deepEqual([at(660,300),at(900,300),at(660,620),at(900,620)].map(top),['red','green','blue','yellow'])
 let left=0
 for(let i=0;i<data.length;i+=3)if(Math.min(data[i],data[i+2])-data[i+1]>58)left++
 assert(left<40,'placeholder pixels left: '+left)
 const original=await sharp(scene).raw().toBuffer()
 const same=(40*1600+40)*3
 assert(Math.abs(original[same]-data[same])<4)
})
test('a design with other proportions gets a white mat and is not cropped',async()=>{
 const {data,info}=await sharp(await placeDesign(await room(frame),[{bytes:await art(1200,600)}],'Wall art')).raw().toBuffer({resolveWithObject:true})
 const p=(230*info.width+780)*3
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
