import assert from 'node:assert/strict'
import test from 'node:test'
import {assignments,activate,revise,inventory,methods,permitted} from './app/provider-shelf.mjs'
import {analyzeAsset,createImage} from './app/cloud.mjs'
const s={provider:'Gemini',model:'gemini-3.5-flash-lite'}
const roles={writer:'Use vision provider',writerModel:'',generator:'Fal',imageModel:'google/nano-banana-3'}
test('Provider selection and task assignment are independent',()=>{
 const before=assignments(s,roles)
 const row={task:'metadata',id:'OpenAI',model:'example'}
 const stored={...s,providerShelf:JSON.stringify({names:['Google','OpenAI','fal.ai','Anthropic'],rows:[...before,row]})}
 assert.deepEqual(assignments(stored,roles),before)
 const next=activate(stored,before,row)
 const after=assignments(next,JSON.parse(next.modelRoles))
 assert.deepEqual(after,[...before.slice(0,3),row])
 const shelf=inventory(next,after,[])
 assert(shelf.names.includes('Anthropic'))
 assert.deepEqual(shelf.rows.find(r=>r.task==='metadata'&&r.id==='Gemini'),before[3])
 assert(methods('Google').includes('Antigravity CLI'))
 assert(!permitted(s,'Fal','metadata'))
 assert(permitted(s,'Codex CLI','image'))
 const other=activate(stored,before,{task:'vision',id:'OpenAI',model:'new'})
 assert.equal(other.metadataProvider,'Gemini')
 assert.deepEqual(assignments(other,JSON.parse(other.modelRoles)).slice(0,2),before.slice(0,2))
})
test('One request for shared model, only description reaches second model',async()=>{
 const calls=[]
 const meta={title:'Blue water',keywords:['waves','sea'],category:11}
 const data=Buffer.from('mock preview bytes')
 const env={GEMINI_API_KEY:'mock',OPENAI_API_KEY:'second',metadataProvider:'Gemini',metadataModel:s.model}
 const send=async(url,opts)=>{
  calls.push(JSON.parse(opts.body))
  if(url.includes('openai.com'))return Response.json({choices:[{message:{content:JSON.stringify(meta)}}]})
  const obj=calls.length===1?meta:{description:'A blue sea with waves'}
  return Response.json({candidates:[{content:{parts:[{text:JSON.stringify(obj)}]}}]})
 }
 assert.equal((await analyzeAsset('Gemini',s.model,data,env,send)).title,meta.title)
 assert.equal(calls.length,1)
 env.metadataProvider='OpenAI';env.metadataModel='other'
 assert.equal((await analyzeAsset('Gemini',s.model,data,env,send)).category,11)
 assert.equal(calls.length,3)
 assert(JSON.stringify(calls[1]).includes(data.toString('base64')))
 assert(!JSON.stringify(calls[2]).includes(data.toString('base64')))
 assert(JSON.stringify(calls[2]).includes('A blue sea with waves'))
 await assert.rejects(analyzeAsset('Gemini',s.model,data,{...env,disabledConnectors:'["OpenAI"]'},send),/disabled/)
 assert.equal(calls.length,3)
})

test('Active edits replace the row, removal survives reopening and unrelated activation',()=>{
 const current=assignments(s,roles)
 const replacement={...current[0],model:'new-model'}
 const edited=revise(s,current,inventory(s,current,[]),current[0],replacement)
 const next=assignments(edited,JSON.parse(edited.modelRoles))
 assert.deepEqual(next[0],replacement)
 const rows=inventory(edited,next,[])
 assert.equal(rows.rows.length,4)
 const removed=revise(edited,next,rows,next[0],null)
 const reopened=assignments(removed,JSON.parse(removed.modelRoles))
 assert.equal(reopened[0].model,'')
 assert.equal(inventory(removed,reopened,[]).rows.length,3)
 const other=activate(removed,reopened,current[1])
 assert.equal(assignments(other,JSON.parse(other.modelRoles))[0].model,'')
 assert.equal(activate(other,reopened,current[0]).unassignedTasks,'')
})
test('Inactive changes do not affect routing and duplicate rows are rejected',()=>{
 const current=assignments(s,roles)
 const extra={...current[2],model:'other'}
 const shelf={names:['Google'],rows:[...current,extra]}
 assert.throws(()=>revise(s,current,shelf,extra,current[2]))
 const result=revise(s,current,shelf,extra,null)
 assert.deepEqual(assignments(result,roles),current)
 assert.equal(inventory(result,current,[]).rows.length,4)
})
test('Flow browser is only for images and never calls a cloud adapter',async()=>{
 assert(permitted(s,'Flow','image'))
 assert(!permitted(s,'Flow','vision'))
 const current=assignments(s,roles)
 const row={task:'image',id:'Flow',model:'nano-banana-3'}
 const saved=activate(s,current,row)
 assert.deepEqual(assignments(saved,JSON.parse(saved.modelRoles))[1],row)
 await assert.rejects(createImage('Flow',row.model,'sample','1:1','1K',{},()=>assert.fail()),/browser/)
})
