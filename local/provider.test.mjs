import {createImage,modelCatalog,generate} from './app/cloud.mjs'
import assert from 'node:assert/strict'
import {test} from 'node:test'
const env={FAL_API_KEY:'test-fal',GEMINI_API_KEY:'test-google'}
test('fal receives only its own key and one image request',async()=>{
 const bytes=await createImage('Fal','google/nano-banana-3','one landscape','3:2','1K',env,async (url,o)=>{
  assert.equal(url,'https://fal.run/google/nano-banana-3')
  assert.deepEqual(o.headers,{Authorization:'Key test-fal','Content-Type':'application/json'})
  assert.deepEqual(JSON.parse(o.body),{prompt:'one landscape',num_images:1,sync_mode:true,output_format:'jpeg',aspect_ratio:'3:2',resolution:'1K',limit_generations:true})
  return Response.json({images:[{url:'data:image/jpeg;base64,QUJD'}]})
 })
 assert.equal(bytes.toString(),'ABC')
 await assert.rejects(createImage('Fal','google/nano-banana-3','one','1:1','1K',env,async()=>new Response('',{status:401})),/401/)
 await assert.rejects(createImage('Fal','bad','one','1:1','1K',env),/supported/)
})
test('Gemini receives only its key and filters unsupported methods',async()=>{
 const models=await modelCatalog('Gemini',env,async(url,o)=>{
  assert.equal(o.headers['x-goog-api-key'],'test-google')
  assert(!o.headers.Authorization)
  return Response.json({models:['gemini-test','gemini-test-image','embedding'].map(name=>({name:'models/'+name,supportedGenerationMethods:['generateContent']}))})
 })
 assert.deepEqual(models,['gemini-test'])
 const result=await generate('Gemini',models[0],Buffer.from('ABC'),env,async(url,o)=>{
  assert(url.includes('googleapis.com'))
  assert(!JSON.stringify(o).includes('test-fal'))
  return Response.json({candidates:[{content:{parts:[{text:'{"color":"blue"}'}]}}]})
 },'check')
 assert.equal(result.color,'blue')
})
test('catalog restricts fal to supported adapters',async()=>{
 const ids=await modelCatalog('Fal',env,async()=>Response.json({models:[{endpoint_id:'google/nano-banana-3'},{endpoint_id:'other'}]}))
 assert.deepEqual(ids,['google/nano-banana-3'])
})
