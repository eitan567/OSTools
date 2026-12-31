import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,writeFile,mkdir,rm} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import sharp from 'sharp'
import {modelEntries} from './app/cli-catalog.mjs'
import {agyText,codexArtifact,agyArtifact,claudeText} from './app/cli.mjs'
import {outputOptions,resolveImage} from './app/image-models.mjs'
import {assignments,activate,permitted} from './app/provider-shelf.mjs'
import {createImage,analyzeAsset} from './app/cloud.mjs'

test('Model-specific output settings are shared by picker and server',async()=>{
 assert(outputOptions('Fal','google/nano-banana-3').sizes.includes('8K'))
 assert(outputOptions('Fal','fal-ai/nano-banana-2').sizes.includes('0.5K'))
 assert(!outputOptions('Fal','fal-ai/nano-banana-pro').sizes.includes('8K'))
 assert(outputOptions('Antigravity CLI','image-generator').promptOnly)
 assert.equal(resolveImage('Gemini','Antigravity CLI','image-generator').model,'image-generator')
 await assert.rejects(createImage('Fal','fal-ai/nano-banana-pro','sample','4:3','8K',{},()=>assert.fail()),/resolution/)
 for(const [id,name] of [['Codex CLI','gpt-test'],['Antigravity CLI','gemini-helium-high']])assert.equal(resolveImage('Gemini',id,name).model,name)
 await assert.rejects(createImage('Antigravity CLI','--bad-flag','sample','1:1','1K',{},()=>assert.fail()),/supported/)
})
test('CLI assignments preserve independent metadata and vision permissions',async()=>{
 const s={provider:'Gemini',model:'test'}
 const roles={generator:'Fal',imageModel:'google/nano-banana-3',writer:'Use vision provider'}
 const next=activate(s,assignments(s,roles),{id:'Claude Code',task:'metadata',model:'CLI default'})
 assert.equal(next.provider,'Gemini')
 assert.equal(next.metadataProvider,'Claude Code')
 assert(permitted(s,'Codex CLI','vision'))
 assert(permitted(s,'GitHub Copilot','metadata'))
 assert(!permitted(s,'GitHub Copilot','vision'))
 const env={...next,pluginRoles:'{"Claude Code":["vision"]}'}
 await assert.rejects(analyzeAsset('Gemini','test',Buffer.from('x'),env,()=>assert.fail()),/disabled/)
 assert.equal(claudeText('{"type":"result","subtype":"success","result":"ok"}'),'ok')
 assert.throws(()=>claudeText('{"type":"result","subtype":"error","result":"ok"}'))
})
test('Codex and Antigravity import only one fresh image belonging to this conversation',async()=>{
 const root=await mkdtemp(join(tmpdir(),'ost-output-test-'))
 const id='01234567-abcd-abcd-abcd-0123456789ab'
 const stream=[{event:'init',conversation_id:id},{event:'result',result:{status:'SUCCESS',conversation_id:id,response:'../outside.jpg'}}].map(x=>JSON.stringify(x)).join('\n')
 try{
  await mkdir(join(root,id))
  const img=await sharp({create:{width:32,height:32,channels:3,background:'blue'}}).jpeg().toBuffer()
  await writeFile(join(root,'outside.jpg'),img)
  await assert.rejects(agyArtifact(stream,0,root))
  await writeFile(join(root,id,'sample.jpg'),img)
  assert.deepEqual(await agyArtifact(stream,0,root),img)
  await assert.rejects(agyArtifact(stream,Date.now()+10000,root))
  const events=[{type:'thread.started',thread_id:id},{type:'turn.completed'}].map(x=>JSON.stringify(x)).join('\n')
  assert.deepEqual(await codexArtifact(events,0,root),img)
  assert.throws(()=>codexArtifact(events.replace(id,'../outside'),0,root))
  await writeFile(join(root,id,'other.jpg'),img)
  await assert.rejects(codexArtifact(events,0,root))
  await assert.rejects(agyArtifact(stream,0,root))
 }finally{await rm(root,{recursive:true,force:true})}
})

test('CLI catalogs retain model IDs and exclude hidden or default entries',()=>{
 assert.deepEqual(modelEntries('Codex CLI',{data:[{model:'text',inputModalities:['text']},{model:'hidden',hidden:true},{model:'--bad'}]}),{models:['text'],labels:{},noVision:['text']})
 assert.deepEqual(modelEntries('Claude Code',{models:[{value:'default'},{value:'sonnet',displayName:'Sonnet'}]}).labels,{sonnet:'Sonnet'})
 assert.deepEqual(modelEntries('GitHub Copilot',{configOptions:[{id:'model',options:[{value:'gpt-test'}]}]}).models,['gpt-test'])
})

test('Antigravity vision requires a completed read before accepting a response',()=>{
 const result=JSON.stringify({event:'result',result:{status:'SUCCESS',response:'ok'}})
 const stream=(tool_name,state)=>JSON.stringify({event:'step_update',step_update:{step_type:'tool',tool_name,state}})+'\n'+result
 assert.equal(agyText(result),'ok')
 assert.throws(()=>agyText(result,true))
 assert.throws(()=>agyText(stream('read_file','ACTIVE'),true))
 assert.throws(()=>agyText(stream('run_command','DONE'),true))
 assert.equal(agyText(stream('read_file','DONE'),true),'ok')
 const s={provider:'Gemini',model:'vision'}
 const current=assignments(s,{generator:'Fal',imageModel:'google/nano-banana-3',writer:'Use vision provider'})
 const row={task:'vision',id:'Antigravity CLI',model:'gemini-helium-high'}
 const next=activate(s,current,row)
 const after=assignments(next,JSON.parse(next.modelRoles))
 assert.deepEqual(after,[current[0],current[1],row,current[3]])
 assert(!permitted({...s,pluginRoles:'{"Antigravity CLI":["plan"]}'},row.id,'vision'))
})
