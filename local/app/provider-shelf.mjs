import {connector,connectors,metadataRole,writerFor,roleEnabled,imageChoices} from './connectors/index.mjs'
import {resolveImage} from './image-models.mjs'

const families={
 Google:['Gemini','Flow','Vertex','VertexExpress','Antigravity CLI','Gemini CLI'],
 OpenAI:['OpenAI','Codex CLI'],Anthropic:['Anthropic','Claude Code'],
 GitHub:['GitHub Copilot'],'fal.ai':['Fal']
}
export const family=id=>Object.keys(families).find(name=>families[name].includes(id))||connector(id)?.label||id
export const methods=name=>connectors.map(c=>c.id).filter(id=>family(id)===name)
export const providersList=Array.from(new Set(connectors.map(c=>family(c.id))))
export const method=id=>id==='Flow'?'Google Flow Browser':connector(id)?.protocol==='cli'?id:id==='Gemini'?'Gemini API':id==='Vertex'?'Vertex AI':id==='VertexExpress'?'Vertex AI Express':id==='Custom'?'OpenAI compatible':family(id)+' API'
export const tasks=['plan','image','vision','metadata']
export const permitted=(s,id,task)=>tasks.includes(task)&&roleEnabled(id,task==='metadata'?metadataRole(id):task,s)
export const equal=(a,b)=>a?.id===b?.id&&a?.model===b?.model&&a?.task===b?.task
export const unassigned=(s,task)=>(s.unassignedTasks||'').split(',').includes(task)
export function assignments(s,roles){
 const {writer,writerModel}=writerFor(s.provider,s.model,roles)
 const img=resolveImage(s.provider,roles.generator,roles.generator==='Auto'&&roles.imageModel==='Auto'&&imageChoices(s.provider).includes(s.model)?s.model:roles.imageModel)
 return [
  {task:'plan',id:writer,model:writerModel},
  {task:'image',id:img.provider,model:img.model},
  {task:'vision',id:s.provider,model:s.model},
  {task:'metadata',id:s.metadataProvider||s.provider,model:s.metadataModel||s.model}
 ].map(r=>unassigned(s,r.task)?{...r,model:''}:r)
}
export function inventory(s,current,keys){
 let data={}
 try{data=JSON.parse(s.providerShelf||'{}')||{}}catch{}
 const valid=r=>connector(r?.id)&&tasks.includes(r.task)&&typeof r.model==='string'&&r.model.trim()
 const rows=current.filter(valid)
 if(Array.isArray(data.rows))for(const r of data.rows)if(valid(r)&&!rows.some(x=>equal(x,r)))rows.push(r)
 const initial=connectors.filter(c=>c.keys.some(key=>keys.includes(key))).map(c=>family(c.id))
 const names=Array.isArray(data.names)?data.names.filter(n=>providersList.includes(n)):initial
 return {names:Array.from(new Set([...names,...rows.map(r=>family(r.id))])),rows}
}
export function activate(s,current,row){
 if(!permitted(s,row.id,row.task)||!row.model.trim())throw Error('Invalid model assignment')
 const [plan,image,vision,meta]=current.map(r=>r.task===row.task?row:r)
 const modelRoles=JSON.stringify({
  generator:image.model?image.id:'Auto',imageModel:image.model||'Auto',
  writer:plan.model?plan.id:'Use vision provider',writerModel:plan.model==='CLI default'?'':plan.model
 })
 return {...s,unassignedTasks:tasks.filter(t=>t!==row.task&&unassigned(s,t)).join(','),provider:vision.id,model:vision.model,modelRoles,
  metadataProvider:meta.model?meta.id:'',metadataModel:meta.model||''}
}

export function revise(s,current,shelf,old,next){
 if(!shelf.rows.some(r=>equal(r,old)))throw Error('Missing assignment')
 if(next&&(!permitted(s,next.id,next.task)||!next.model.trim()||shelf.rows.some(r=>equal(r,next))))throw Error('Invalid assignment')
 const active=current.some(r=>equal(r,old))
 let result=active&&next?activate(s,current,next):{...s}
 if(active&&next?.task!==old.task)result.unassignedTasks=tasks.filter(t=>t===old.task||unassigned(result,t)).join(',')
 const rows=shelf.rows.filter(r=>!equal(r,old))
 if(next)rows.push(next)
 return {...result,providerShelf:JSON.stringify({...shelf,rows})}
}
