import assert from 'node:assert/strict'
import {createImage,generate,parsePlan,scaleFactor,enlargeImage} from './app/cloud.mjs'
import {resolveImage,openSize} from './app/image-models.mjs'
const env={provider:'Vertex',GOOGLE_CLOUD_PROJECT:'demo',GOOGLE_CLOUD_LOCATION:'europe-west4',VERTEX_ACCESS_TOKEN:'mock',GEMINI_API_KEY:'mock',OPENAI_API_KEY:'mock'}
const bytes=Buffer.from('sample')
const data=bytes.toString('base64')
for(const provider of ['Vertex','Gemini','OpenAI']){
 const model=provider==='OpenAI'?'gpt-image-2.6-sunburst':'gemini-nano-banana-3'
 assert.equal(resolveImage(provider,'Auto','Auto').model,model)
 const result=await createImage('Auto','Auto','Ocean','4:3','4K',{...env,provider},async(url,req)=>{
  const body=JSON.parse(req.body)
  if(provider==='OpenAI'){
   assert.equal(url,'https://api.openai.com/v1/images/generations')
   assert.equal(body.model,model)
   return Response.json({data:[{b64_json:data}]})
  }
  if(provider==='Vertex')assert.match(url,/locations\/global/)
  assert.ok(url.endsWith(model+':generateContent'))
  assert.equal(body.generationConfig.imageConfig.imageSize,'4K')
  return Response.json({candidates:[{content:{parts:[{inlineData:{mimeType:'image/png',data}}]}}]})
 })
 assert.deepEqual(result,bytes)
}
assert.equal(resolveImage('OpenAI','Vertex','gemini-3-pro-image').model,'gemini-3-pro-image')
assert.equal(resolveImage('Anthropic','','').model,'')
assert.equal(resolveImage('Gemini','OpenAI','gemini-nano-banana-3').model,'')
for(const ratio of ['1:1','3:2','2:3','4:3','3:4','16:9','9:16'])for(const size of ['1K','2K','4K']){
 const [w,h]=openSize(ratio,size).split('x').map(Number)
 assert(w*h<=8294400&&w*h>=655360&&w%16===0&&h%16===0&&Math.max(w,h)<=3840)
}
assert.equal(scaleFactor(1152,864,4),3)
assert.equal(scaleFactor(2400,1800,4),1)
assert.throws(()=>scaleFactor(500,400,4))
assert.deepEqual(await enlargeImage(bytes,3,{...env,GOOGLE_CLOUD_LOCATION:'global'},async(url,req)=>{
 assert.match(url,/locations\/us-central1/)
 assert.equal(JSON.parse(req.body).parameters.upscaleConfig.upscaleFactor,'x3')
 return Response.json({predictions:[{bytesBase64Encoded:data}]})
}),bytes)
const prefs={ideas:2,variants:2,ratio:'4:3',brief:'nature'}
const ideas=['Lake','Dune'].map(topic=>({topic,reason:'web banner',prompts:[topic+' summer',topic+' winter']}))
assert.throws(()=>parsePlan({ideas:[ideas[0],ideas[0]]},prefs))
for(const provider of ['Gemini','OpenAI','Anthropic']){
 const p=await generate(provider,'vision',prefs,{...env,ANTHROPIC_API_KEY:'mock'},async(_,req)=>{
  assert(!/inlineData|image_url|media_type/.test(req.body))
  const text=JSON.stringify({ideas})
  return Response.json({content:[{type:'text',text}],choices:[{message:{content:text}}],candidates:[{content:{parts:[{text}]}}]})
 },'plan')
 assert.equal(p.prompts.length,4)
}
console.log('PASS: image provider defaults, manual overrides, prompt plans, cloud generation and upscaling')

import {examples,research} from './app/research.mjs'
const refs=await examples('pine trees',{ADOBE_STOCK_KEY:'test'},async(url,options)=>{
 const q=new URL(url).searchParams
 assert.equal(q.get('search_parameters[order]'),'nb_downloads')
 assert.equal(q.get('search_parameters[words]'),'pine trees')
 assert.equal(options.headers['x-api-key'],'test')
 return Response.json({files:[{title:'Pine',details_url:'https://stock.adobe.com/a',thumbnail_url:'https://as1.ftcdn.net/sample.jpg'},{title:'bad',details_url:'https://example.org',thumbnail_url:'javascript:alert(1)'}]})
})
assert.equal(refs.length,1)
await assert.rejects(examples('test',{}),/API key/)
for(const provider of ['Vertex','OpenAI']){
 const report=await research(provider,'sample','landscapes',env,async(url,req)=>{
  const body=JSON.parse(req.body)
  assert.equal(body.tools.length,1)
  const ref={title:'Source',url:'https://example.com/resource'}
  return Response.json({output:[{content:[{text:'Idea',annotations:[ref]}]}],candidates:[{content:{parts:[{text:'Idea'}]},groundingMetadata:{groundingChunks:[{web:{uri:ref.url,title:ref.title}}]}}]})
 })
 assert.equal(report.sources.length,1)
}
console.log('PASS: Adobe ranked search, thumbnail domain filtering and cited web research')
