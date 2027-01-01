import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,writeFile,rm} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import sharp from 'sharp'
import {createImage} from './app/cloud.mjs'
import {agyBrief} from './app/cli.mjs'
import {mockupPrompt} from './app/mockup-prompts.mjs'
import {mockupReferences,prepareProduct,frameTone} from './app/products.mjs'
import {types,frames,angles,places} from './app/product-types.mjs'
import {planShots,maxShots} from './app/mockup-plan.mjs'

const design=Buffer.from('design'),data=design.toString('base64'),uri='data:image/jpeg;base64,'+data
const env={GEMINI_API_KEY:'g',OPENAI_API_KEY:'o',FAL_API_KEY:'f'}
const ask=(provider,model,send)=>createImage(provider,model,'mockup','4:3','2K',env,send,[design])
test('each provider receives the design itself',async()=>{
 await ask('Gemini','gemini-nano-banana-3',async(url,o)=>{
  assert.deepEqual(JSON.parse(o.body).contents[0].parts,[{text:'mockup'},{inlineData:{mimeType:'image/jpeg',data}}])
  return Response.json({candidates:[{content:{parts:[{inlineData:{mimeType:'image/png',data}}]}}]})
 })
 await ask('OpenAI','gpt-image-2.6-sunburst',async(url,o)=>{
  assert.equal(url,'https://api.openai.com/v1/images/edits')
  assert.deepEqual(JSON.parse(o.body).images,[{image_url:uri}])
  return Response.json({data:[{b64_json:data}]})
 })
 for(const model of ['google/nano-banana-3','fal-ai/nano-banana-2','fal-ai/nano-banana-pro'])await ask('Fal',model,async(url,o)=>{
  assert.equal(url,'https://fal.run/'+model+'/edit')
  assert.deepEqual(JSON.parse(o.body).image_urls,[uri])
  return Response.json({images:[{url:uri}]})
 })
 await assert.rejects(createImage('Gemini','gemini-nano-banana-3','x','4:3','2K',env,()=>assert.fail(),['path.jpg']),/reference/)
})
test('Antigravity is told to attach the exact files, and only for edits',()=>{
 const path='C:\\Temp folder\\design-1.jpg'
 assert(agyBrief('p','4:3','2K',[path]).includes('ImagePaths to exactly '+JSON.stringify([path])))
 assert(!agyBrief('p','4:3','2K').includes('ImagePaths'))
})
const shot={place:'Living room',frame:'Canvas',angle:'Straight on'}
test('each product, room, frame and angle has its own faithful brief',()=>{
 const wide='landscape 1.78:1'
 const all=types.map(t=>mockupPrompt(t,shot,[wide]))
 // Image sets and wall art share the framed room on purpose.
 assert.equal(new Set(all).size,types.length-1)
 for(const p of all)assert(/faithfully/.test(p)&&!/magenta|placeholder/i.test(p))
 const seen=new Set()
 for(const place of places)for(const frame of frames)for(const angle of angles)for(const n of [1,3,9]){
  const p=mockupPrompt('Wall art',{place,frame,angle},Array(n).fill(wide),'Walnut')
  assert(p.length<4000,p.length+' characters')
  assert(p.includes(wide)&&p.includes(n===1?'exactly one piece':'exactly '+n+' separate pieces'))
  seen.add(p)
 }
 assert.equal(seen.size,places.length*frames.length*angles.length*3)
 assert(!mockupPrompt('Wall art',shot,[wide]).includes('slim'))
 assert.throws(()=>mockupPrompt('Wall art',{...shot,place:'Garage'},[wide]))
 assert.throws(()=>mockupPrompt('Wall art',shot,Array(10).fill(wide)))
})
test('a set is divided into partial sets and covers every chosen option',()=>{
 const ids=['a','b','c','d','e','f'],setup={places:['Living room','Bedroom'],frames:['Canvas'],angles:['Straight on','From the side','Close-up','Wide room'],tone:'Auto',per:'3',whole:false}
 const shots=planShots(ids,'Wall art',setup)
 assert.deepEqual(shots.map(s=>s.ids.join('')),['abc','def','abc','def'])
 assert.deepEqual(new Set(shots.map(s=>s.place)),new Set(setup.places))
 assert.deepEqual(shots.map(s=>s.angle),setup.angles)
 const whole=planShots(ids,'Wall art',{...setup,angles:['Straight on'],whole:true})
 assert.deepEqual(whole.map(s=>s.ids.join('')),['abcdef','abc','def'])
 assert.equal(planShots(Array.from({length:40},(_,i)=>'x'+i),'Wall art',{...setup,per:'1'}).length,maxShots)
 assert.deepEqual(planShots([],'Wall art',setup),[])
})
test('the generator gets the buyer crop, and its picture is used whole',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'ost-ref-'))
 try{
  const items=[]
  for(const [id,background] of [['a','#c02020'],['b','#2040c0']]){
   const path=join(dir,id+'.jpg')
   await writeFile(path,await sharp({create:{width:3000,height:3000,channels:3,background}}).jpeg().toBuffer())
   items.push({id,path,original:id+'.jpg'})
  }
  const product={type:'Wall art',scene:'AI mockup',title:'Wall'}
  const refs=await mockupReferences([items[1]],product)
  assert.equal(refs.length,1)
  assert.equal(refs[0].shape,'portrait 1:1.25')
  assert.equal((await mockupReferences(items,product)).length,2)
  assert.equal(await frameTone([items[1]]),'Black')
  for(const [background,tone] of [['#efe6da','Oak'],['#a06a40','Walnut'],['#cfe0f2','White'],['#202020','Black']]){
   const path=join(dir,'tone.png')
   await writeFile(path,await sharp({create:{width:40,height:40,channels:3,background}}).png().toBuffer())
   assert.equal(await frameTone([{path}]),tone)
  }
  const {data:px,info}=await sharp(refs[0].bytes).raw().toBuffer({resolveWithObject:true})
  assert.deepEqual([info.height,Math.round(info.width/info.height*100)],[2048,80])
  assert(px[2]>150&&px[0]<80)
  await assert.rejects(prepareProduct(items,product),/mockup first/)
  const made=await sharp({create:{width:1152,height:864,channels:3,background:'#808080'}}).png().toBuffer()
  const {covers}=await prepareProduct(items,product,false,[made,made])
  assert.equal(covers.length,2)
  const out=await sharp(covers[0]).raw().toBuffer({resolveWithObject:true})
  assert.deepEqual([out.info.width,out.info.height],[1152,864])
  assert(out.data.every(v=>Math.abs(v-128)<3))
 }finally{await rm(dir,{recursive:true,force:true})}
})
