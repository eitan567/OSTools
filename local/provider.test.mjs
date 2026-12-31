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

import {cliWriters,connectors,credentialFor,credentialNames,disabledIds,supports,writerFor} from './app/connectors/index.mjs'
import {cliRun,cliLogin} from './app/cli.mjs'
test('connectors restrict roles, CLI names and disabled requests before any I/O',async()=>{
 assert.equal(new Set(connectors.map(x=>x.id)).size,connectors.length)
 assert.equal(credentialFor('Vertex','Service account JSON'),'VERTEX_SERVICE_JSON')
 assert.equal(credentialFor('VertexExpress'),'VERTEX_API_KEY')
 assert(credentialNames.includes('FAL_API_KEY'))
 assert(!supports('Fal','vision'))
 for(const id of cliWriters){
  assert(supports(id,'plan'))
  assert(supports(id,'metadata'))
  assert.equal(supports(id,'vision'),['Codex CLI','Claude Code','Antigravity CLI'].includes(id))
  assert.equal(supports(id,'image'),['Codex CLI','Antigravity CLI'].includes(id))
  if(!supports(id,'vision'))await assert.rejects(generate(id,'CLI default',Buffer.alloc(0),env),/unsupported role/)
 }
 await assert.rejects(cliRun('unknown',''),/Unsupported/)
 await assert.rejects(cliLogin('unknown'),/Unsupported/)
 const off={...env,disabledConnectors:'["Gemini","Fal","other"]'}
 assert.deepEqual(disabledIds(off),['Gemini','Fal'])
 await assert.rejects(modelCatalog('Gemini',off),/disabled/)
 await assert.rejects(createImage('Fal','google/nano-banana-3','one','1:1','1K',off),/disabled/)
 await assert.rejects(generate('Gemini','test',Buffer.alloc(0),off),/disabled/)
})
test('prompt planning cannot inherit an unrelated vision ID',()=>{
 assert.equal(writerFor('Gemini','vision',{writer:'OpenAI'}).writerModel,'')
 assert.equal(writerFor('Gemini','vision',{writer:'Use vision provider'}).writerModel,'vision')
 assert.equal(writerFor('Gemini','vision',{writer:'Codex CLI'}).writerModel,'CLI default')
 assert.equal(writerFor('Gemini','vision',{writer:'Claude Code',writerModel:'sonnet'}).writerModel,'sonnet')
})
test('catalog filtering follows the selected role',async()=>{
 const send=async()=>Response.json({models:['gemini-test','gemini-3-pro-image'].map(name=>({name:'models/'+name,supportedGenerationMethods:['generateContent']}))})
 assert.deepEqual(await modelCatalog('Gemini',env,send,'image'),['gemini-3-pro-image'])
 assert.deepEqual(await modelCatalog('Gemini',env,send,'vision'),['gemini-test'])
 const router=async()=>Response.json({data:[{id:'text',architecture:{input_modalities:['text']}},{id:'both',architecture:{input_modalities:['image','text']}}]})
 assert.deepEqual(await modelCatalog('OpenRouter',{OPENROUTER_API_KEY:'mock'},router,'plan'),['text','both'])
 assert.deepEqual(await modelCatalog('OpenRouter',{OPENROUTER_API_KEY:'mock'},router,'vision'),['both'])
})

test('desktop CLI planning uses stdin, isolates credentials and parses the returned plan offline',async()=>{
 const {mkdtemp,mkdir,writeFile,rm}=await import('node:fs/promises')
 const {tmpdir}=await import('node:os')
 const {join}=await import('node:path')
 const {execFileSync}=await import('node:child_process')
 const base=await mkdtemp(join(tmpdir(),'ost-cli-fixture-'))
 try{
  const dir=join(base,'node_modules','@openai','codex','bin')
  await mkdir(dir,{recursive:true})
  await writeFile(join(dir,'codex.js'),`
   let input=''
   process.stdin.on('data',x=>input+=x).on('end',()=>{
    if(process.env.GEMINI_API_KEY||process.env.FAL_API_KEY||!input.includes('test orchard')||!process.argv.includes('read-only')||!process.argv.includes('mock-model'))process.exit(2)
    console.log(JSON.stringify({ideas:[{topic:'Fruit',reason:'Menus',prompts:['A pear orchard at dawn']}]}))
   })
  `)
  const env={...process.env,OST_DESKTOP:'tauri',FAL_API_KEY:'test',GEMINI_API_KEY:'test'}
  for(const k of Object.keys(env))if(/^(path|home|userprofile|appdata|localappdata)$/i.test(k))delete env[k]
  const plan={brief:'test orchard',ratio:'4:3',ideas:1,variants:1,audience:'',style:'',avoid:''}
  const output=execFileSync(process.execPath,['--input-type=module','-e',`
   import {generate} from './app/cloud.mjs'
   const response=await generate('Codex CLI','mock-model',${JSON.stringify(plan)},{},null,'plan')
   console.log(response.prompts[0].text)
  `],{env:{...env,HOME:base,USERPROFILE:base,LOCALAPPDATA:base,PATH:base},timeout:15000})
  assert.equal(output.toString().trim(),'A pear orchard at dawn')
 }finally{await rm(base,{recursive:true,force:true})}
})

test('Antigravity uses final text only, parses account data and rejects login for personal Gemini CLI',async()=>{
 const {agyDetails,agyText,cliLogin}=await import('./app/cli.mjs')
 assert(supports('Antigravity CLI','plan'))
 const stream='{"event":"start"}\n{"event":"result","result":{"status":"SUCCESS","response":"ok"}}\n'
 assert.equal(agyText(stream),'ok')
 assert.throws(()=>agyText(stream.replace('SUCCESS','ERROR')))
 const data=agyDetails('gemini-helium-high\tGemini Helium\n',JSON.stringify({response:'Gemini Models\tWeekly Limit Remaining\t70%\t2027-01-01T00:00:00Z\n'}))
 assert.deepEqual(data.models,['gemini-helium-high'])
 assert.equal(data.quotas[0].amount,'70%')
 assert.deepEqual(agyDetails('','invalid'),{models:[],quotas:[]})
 await assert.rejects(cliLogin('Gemini CLI'),/API key/)
})
