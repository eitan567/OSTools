import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'

const isId=s=>typeof s==='string'&&/^[a-zA-Z0-9][\w./:@-]{0,179}$/.test(s)
export function modelEntries(provider,result){
 let items=[]
 if(provider==='Codex CLI')items=(result.data||[]).filter(m=>!m.hidden).map(m=>[m.model,m.displayName,m.inputModalities])
 if(provider==='Claude Code')items=(result.models||[]).filter(m=>m.value!=='default').map(m=>[m.value,m.displayName])
 if(provider==='GitHub Copilot'){
  const options=result.configOptions?.find(m=>m.id==='model'||m.category==='model')?.options||[]
  items=result.models?.availableModels?.map(m=>[m.modelId,m.name])||options.flatMap(o=>o.options||[o]).map(m=>[m.value,m.name])
 }
 const models=[],labels={},noVision=[]
 for(const [id,name,modes] of items){
  if(!isId(id)||models.includes(id))continue
  models.push(id)
  if(typeof name==='string'&&name!==id&&name.length<100)labels[id]=name
  if(Array.isArray(modes)&&!modes.includes('image'))noVision.push(id)
 }
 return {models,labels,noVision}
}

// Fetch only the model catalog. No inference turn, prompt, token or account data is returned.
export function discoverModels(provider,bin,pre,cwd,env){
 const codex=provider==='Codex CLI',claude=provider==='Claude Code'
 const flags=codex?['app-server']:claude?['-p','--input-format','stream-json','--output-format','stream-json','--verbose','--tools','','--strict-mcp-config','--mcp-config','{"mcpServers":{}}','--no-session-persistence']:['--acp','--disable-builtin-mcps','--no-custom-instructions']
 return new Promise((resolve,reject)=>{
  const child=spawn(bin,[...pre,...flags],{cwd,env,windowsHide:true,shell:false,stdio:['pipe','pipe','ignore']})
  const lines=createInterface({input:child.stdout,crlfDelay:Infinity})
  let done=false,expected=1
  const pages=[]
  const timer=setTimeout(()=>finish(),30000)
  function finish(data){
   if(done)return
   done=true
   clearTimeout(timer)
   lines.close()
   child.stdin.end()
   child.kill()
   if(data)resolve(data)
   else reject(Error('Catalog unavailable'))
  }
  const send=value=>child.stdin.write(JSON.stringify(value)+'\n')
  const rpc=(method,id,params)=>send({jsonrpc:'2.0',method,id,params})
  child.stdin.on('error',()=>{})
  child.once('error',()=>finish())
  child.once('close',()=>finish())
  lines.on('line',line=>{
   if(done)return
   try{
    const o=JSON.parse(line)
    if(claude){
     if(o.type==='control_response'&&o.response?.request_id==='models')finish(modelEntries(provider,o.response.response))
     return
    }
    if(o.id!==expected||o.method)return
    if(o.error){
     if(!codex&&/authentication required/i.test(o.error.message))finish({status:'signedOut',models:[]})
     else finish()
     return
    }
    if(expected===1){
     if(codex)rpc('initialized')
     rpc(codex?'model/list':'session/new',++expected,codex?{limit:100}:{cwd,mcpServers:[]})
    }else if(codex){
     pages.push(...o.result.data)
     if(o.result.nextCursor&&expected<10)rpc('model/list',++expected,{cursor:o.result.nextCursor,limit:100})
     else finish(modelEntries(provider,{data:pages}))
    }else finish(modelEntries(provider,o.result))
   }catch{finish()}
  })
  if(claude)send({type:'control_request',request_id:'models',request:{subtype:'initialize'}})
  else rpc('initialize',1,{clientInfo:{name:'ostools',title:'OSTools',version:'2.0.0'},...codex?{}:{protocolVersion:1,clientCapabilities:{}}})
 })
}
