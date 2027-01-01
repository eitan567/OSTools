import {credentialNames} from './connectors/index.mjs'
import {cleanCallback} from './etsy-address.mjs'
import {randomBytes,scryptSync,createCipheriv,createDecipheriv} from 'node:crypto'
import type {DatabaseSync} from 'node:sqlite'
const credentials=[...credentialNames,'ETSY_KEY','ETSY_SECRET','ADOBE_STOCK_KEY','SFTP_PASSWORD']
const publicKeys=['unassignedTasks','metadataProvider','metadataModel','providerShelf','showWelcome','pluginRoles','disabledConnectors','visionModels','language','libraryNavigation','ETSY_CALLBACK','modelRoles','studioDefaults','vertexAuth','provider','model','size','target','view','density','GOOGLE_CLOUD_PROJECT','GOOGLE_CLOUD_LOCATION','CUSTOM_BASE_URL','SFTP_HOST','SFTP_PORT','SFTP_USER','SFTP_DIR','SFTP_FINGERPRINT']
type Values=Record<string,string>
let session:{token:string,key:Buffer,expires:number}|undefined
let failures=0,unlockAt=0
const error=(error:string,status=400)=>Response.json({error},{status})
function record(db:DatabaseSync){
 db.exec('CREATE TABLE IF NOT EXISTS workspace (id INTEGER PRIMARY KEY CHECK(id=1), salt TEXT, payload TEXT)')
 return db.prepare('SELECT * FROM workspace WHERE id=1').get() as {salt:string,payload:string}|undefined
}
function seal(values:Values,key:Buffer){
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv)
 const data=Buffer.concat([cipher.update(JSON.stringify(values)),cipher.final()])
 return Buffer.concat([iv,cipher.getAuthTag(),data]).toString('base64')
}
function open(payload:string,key:Buffer):Values{
 const buf=Buffer.from(payload,'base64')
 const cipher=createDecipheriv('aes-256-gcm',key,buf.subarray(0,12))
 cipher.setAuthTag(buf.subarray(12,28))
 return JSON.parse(Buffer.concat([cipher.update(buf.subarray(28)),cipher.final()]).toString())
}
export function authorized(req:Request){
 return !!session&&session.expires>Date.now()&&req.headers.get('cookie')?.split(/;\s*/).includes('ost_session='+session.token)
}
export function preferences(db:DatabaseSync){
 return open(record(db)!.payload,session!.key)
}
export function account(req:Request,db:DatabaseSync){
 const edition=process.env.OST_DESKTOP==='tauri'?'Tauri':process.env.OST_DESKTOP==='electron'?'Electron':'Web'
 const exists=!!record(db)
 if(!authorized(req))return Response.json({edition,exists,active:false},{headers:{'Cache-Control':'no-store'}})
 const values=preferences(db)
 const settings=Object.fromEntries(publicKeys.map(k=>[k,values[k]??process.env[k]??'']))
 if(process.env.OST_GOOGLE_LOGIN==='1'&&(!settings.provider||settings.provider==='Vertex')){
  if(!settings.model)settings.model='gemini-3.8-flash'
  if(!values.VERTEX_ACCESS_TOKEN&&!values.VERTEX_SERVICE_JSON&&!process.env.VERTEX_ACCESS_TOKEN)settings.vertexAuth='Google account'
 }
 return Response.json({edition,active:true,exists,settings,configured:credentials.filter(k=>values[k]||process.env[k]||(k==="FAL_API_KEY"&&process.env.FAL_KEY))},{headers:{'Cache-Control':'no-store'}})
}
export async function manage(req:Request,db:DatabaseSync){
 if(Number(req.headers.get('content-length'))>64000)return error('Request too large')
 const {action,password,settings}=await req.json()
 const old=record(db)
 if(action==='login'||action==='create'){
  if((action==='create')===!!old)return error('Workspace changed. Reload to continue.')
  if(Date.now()<unlockAt)return error('Please wait 30 seconds before trying again.',429)
  if(typeof password!=='string'||password.length<10||password.length>256)return error('Use 10 to 256 characters.')
  const salt=old?.salt??randomBytes(16).toString('hex')
  const key=scryptSync(password,salt,32,{N:65536,maxmem:128*1024*1024})
  if(old){
   try{open(old.payload,key)}catch{
    if(++failures>=5){unlockAt=Date.now()+30000;failures=0}
    return error('Incorrect password.',401)
   }
  }else db.prepare('INSERT INTO workspace VALUES(1,?,?)').run(salt,seal({},key))
  failures=0
  session={key,token:randomBytes(32).toString('hex'),expires:Date.now()+12*3600000}
  return Response.json({ok:true},{headers:{'Set-Cookie':'ost_session='+session.token+'; Path=/api/batch; HttpOnly; SameSite=Strict','Cache-Control':'no-store'}})
 }
 if(!authorized(req))return error('Sign in again.',401)
 if(action==='logout'){
  session=undefined
  return Response.json({ok:true},{headers:{'Set-Cookie':'ost_session=; Path=/api/batch; HttpOnly; SameSite=Strict; Max-Age=0'}})
 }
 if(action!=='save'||!settings)return error('Invalid settings')
 const values=preferences(db)
 for(const k of [...publicKeys,...credentials]){
  const v=k==='ETSY_CALLBACK'&&typeof settings[k]==='string'?cleanCallback(settings[k]):settings[k]
  if(typeof v!=='string'||(credentials.includes(k)&&!v))continue
  if(v.length>(k==='providerShelf'?48000:8192))return error('Value too long')
  if(v)values[k]=v
  else delete values[k]
 }
 db.prepare('UPDATE workspace SET payload=? WHERE id=1').run(seal(values,session!.key))
 return account(req,db)
}

export function storeConnections(db:DatabaseSync,change:(shops:any[])=>any[]){
 const values=preferences(db)
 values.ETSY_CONNECTIONS=JSON.stringify(change(JSON.parse(values.ETSY_CONNECTIONS||'[]')))
 db.prepare('UPDATE workspace SET payload=? WHERE id=1').run(seal(values,session!.key))
}
