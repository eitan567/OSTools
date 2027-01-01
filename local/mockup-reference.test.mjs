import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,writeFile,rm} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import sharp from 'sharp'
import {createImage} from './app/cloud.mjs'
import {agyBrief} from './app/cli.mjs'
import {mockupPrompt} from './app/mockup-prompts.mjs'
import {mockupReferences,prepareProduct} from './app/products.mjs'
import {types} from './app/product-types.mjs'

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
test('each product has its own faithful mockup brief',()=>{
 const all=types.map(t=>mockupPrompt(t,'Living room'))
 // Image sets and wall art share the framed room on purpose.
 assert.equal(new Set(all).size,types.length-1)
 for(const p of all)assert(p.length<4000&&/faithfully/.test(p)&&!/magenta|placeholder/i.test(p))
 assert.throws(()=>mockupPrompt('Wall art','Garage'))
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
  const product={type:'Wall art',scene:'AI mockup',place:'Living room',coverId:'b',title:'Wall'}
  const refs=await mockupReferences(items,product)
  assert.equal(refs.length,1)
  const {data:px,info}=await sharp(refs[0]).raw().toBuffer({resolveWithObject:true})
  assert.deepEqual([info.height,Math.round(info.width/info.height*100)],[2048,80])
  assert(px[2]>150&&px[0]<80)
  await assert.rejects(prepareProduct(items,product,true),/mockup first/)
  const made=await sharp({create:{width:1152,height:864,channels:3,background:'#808080'}}).png().toBuffer()
  const {cover}=await prepareProduct(items,product,false,made)
  const out=await sharp(cover).raw().toBuffer({resolveWithObject:true})
  assert.deepEqual([out.info.width,out.info.height],[1152,864])
  assert(out.data.every(v=>Math.abs(v-128)<3))
 }finally{await rm(dir,{recursive:true,force:true})}
})
