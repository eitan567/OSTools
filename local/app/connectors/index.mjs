import google from './google.mjs'
import chat from './openai.mjs'
import anthropic from './anthropic.mjs'
import fal from './fal.mjs'
import cli from './cli.mjs'
export {googleModels} from './google.mjs'

// Client-safe manifests only. Credentials and executable paths stay server-side.
const registry=new Map()
for(const item of [...google,chat[0],anthropic,...chat.slice(1),fal,...cli,{id:'Flow',protocol:'browser',keys:[],catalog:false,roles:['image'],images:['nano-banana-3','nano-banana-2.1','nano-banana-2-lite']}]){
 const {id,protocol,label=id,images=[],keys=[id.toUpperCase()+'_API_KEY'],roles=['vision','plan',...(images.length?['image']:[])],catalog=true,base=''}=item
 if(registry.has(id)||!id||!protocol)throw Error('Invalid connector '+id)
 registry.set(id,{id,label,protocol,images,roles,keys,catalog,base})
}
export const connectors=Array.from(registry.values())
export const connector=id=>registry.get(id)
export const credentialNames=Array.from(new Set(connectors.flatMap(c=>c.keys)))
export const supports=(id,role)=>!!connector(id)?.roles.includes(role)
export const forRole=role=>connectors.filter(c=>supports(c.id,role)).map(c=>c.id)
export const providers=forRole('vision')
export const cliWriters=connectors.filter(c=>c.protocol==='cli').map(c=>c.id)
export const imageProviders=forRole('image').sort((a,b)=>Number(b==='Fal')-Number(a==='Fal'))
export const imageChoices=id=>connector(id)?.images||[]
export function credentialFor(id,auth=''){
 const keys=connector(id)?.keys
 return keys?.[id==='Vertex'&&auth==='Service account JSON'?1:0]||''
}
export function configured(id,s,keys){
 if(disabledIds(s).includes(id))return false
 if(id==='Flow')return true
 if(cliWriters.includes(id))return id!=='Gemini CLI'||keys.includes('GEMINI_API_KEY')
 if(id==='Vertex'&&!s.GOOGLE_CLOUD_PROJECT?.trim())return false
 if(id==='Vertex'&&s.vertexAuth==='Google account')return true
 if(id==='Custom'&&!s.CUSTOM_BASE_URL?.startsWith('https://'))return false
 return keys.includes(credentialFor(id,s.vertexAuth))
}
export function disabledIds(s){
 try{
  const ids=JSON.parse(s.disabledConnectors||'[]')
  return Array.isArray(ids)?ids.filter(id=>registry.has(id)):[]
 }catch{return []}
}
export function writerFor(provider,model,roles){
 const writer=roles.writer==='Use vision provider'?provider:roles.writer
 const writerModel=cliWriters.includes(writer)?roles.writerModel?.trim()||'CLI default':roles.writerModel?.trim()||(writer===provider?model?.trim():'')||''
 return {writer,writerModel}
}

export function pluginRoles(settings){
 const roles={}
 try{
  const saved=JSON.parse(settings.pluginRoles||'{}')
  for(const {id,roles:allowed} of connectors){
   if(Array.isArray(saved[id]))roles[id]=allowed.filter(r=>saved[id].includes(r))
  }
 }catch{}
 return roles
}
export function roleEnabled(id,role,settings){
 return supports(id,role)&&!disabledIds(settings).includes(id)&&(pluginRoles(settings)[id]?.includes(role)??true)
}

export const metadataRole=id=>cliWriters.includes(id)?'metadata':'vision'
