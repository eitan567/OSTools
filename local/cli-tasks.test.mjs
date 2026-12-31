import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,writeFile,mkdir,rm} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import sharp from 'sharp'
import {agyArtifact,claudeText} from './app/cli.mjs'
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
 await assert.rejects(createImage('Antigravity CLI','gemini-helium-high','sample','1:1','1K',{},()=>assert.fail()),/supported/)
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
test('Antigravity imports only one fresh image belonging to this conversation',async()=>{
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
  await writeFile(join(root,id,'other.jpg'),img)
  await assert.rejects(agyArtifact(stream,0,root))
 }finally{await rm(root,{recursive:true,force:true})}
})
