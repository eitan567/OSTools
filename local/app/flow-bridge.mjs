import {randomBytes} from 'node:crypto'
import {homedir} from 'node:os'
import {join} from 'node:path'
import {lstatSync,readFileSync} from 'node:fs'

const token=()=>randomBytes(20).toString('hex')
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}})
const deny=()=>json({error:'Flow session unavailable'},403)
const reasons=['fill','unsent','changed','multiple','timeout']
const stages=['send','sent','waiting','editor','downloading','approval','quota','blocked','failed','done']

export function createBridge(){
 let session=null
 function reset(){session=null}
 function live(){
  if(session&&Date.now()>session.until)reset()
  return session
 }
 function control(action,id,prompt,port){
  if(action==='pair'){
   if(live()?.job)return json({error:'Finish the current Flow job first'},409)
   session={secret:token(),until:Date.now()+300000,last:0,origin:'',job:null}
   return json({code:port+'-'+session.secret})
  }
  const s=live()
  const connected=!!s?.last&&Date.now()-s.last<30000
  if(action==='status')return json({connected,account:s?.account||'',stage:s?.job?.stage||'',reason:s?.job?.reason||'',id:s?.job?.id||''})
  if(action==='disconnect'){reset();return json({})}
  if(!s)return deny()
  if(action==='start'){
   if(!connected||s.job||typeof prompt!=='string'||!prompt.trim()||prompt.length>4800)return json({error:'Connect Chrome to an idle Flow project first.'},409)
   s.job={id:token(),stage:'ready',prompt,created:Date.now(),expires:Date.now()+15000}
   return json({id:s.job.id})
  }
  const j=s.job
  if(!j||j.id!==id)return deny()
  if(action==='cancel'){s.job=null;return json({})}
  if(action==='result'&&j.stage==='done'){
   // The extension cannot supply a path. Only a new download named for this job is accepted.
   const dir=join(homedir(),'Downloads','OSTools-Flow')
   const path=join(dir,j.id+'.'+j.ext)
   try{
    if(lstatSync(dir).isSymbolicLink())throw Error()
    const f=lstatSync(path)
    if(!f.isFile()||f.mtimeMs<j.created-2000||f.size<1||f.size>45000000)throw Error()
    const bytes=readFileSync(path)
    s.job=null
    return new Response(bytes,{headers:{'Cache-Control':'no-store'}})
   }catch{return json({error:'Check Downloads/OSTools-Flow or import the downloaded original manually.'},422)}
  }
  return deny()
 }
 async function extension(req){
  const s=live(),origin=req.headers.get('origin')||''
  if(!s||!/^chrome-extension:\/\/[a-p]{32}$/.test(origin)||s.origin&&s.origin!==origin||
    req.headers.get('x-flow-token')!==s.secret||!(Number(req.headers.get('content-length'))<=1024))return deny()
  let data
  try{data=await req.json()}catch{return deny()}
  if(s!==session||!data||req.headers.get('x-flow-token')!==s.secret)return deny()
  if(data.action==='pair'&&!s.origin){
   s.origin=origin;s.secret=token();s.until=Date.now()+8*3600000;s.last=Date.now()
   s.account=typeof data.account==='string'&&/^[\w.+-]+@[\w.-]+$/.test(data.account)?data.account.slice(0,100):''
   return json({secret:s.secret})
  }
  if(!s.origin||s.origin!==origin||req.headers.get('x-flow-token')!==s.secret)return deny()
  s.last=Date.now()
  const j=s.job
  if(data.action==='poll'){
   if(j?.stage==='ready'){
    if(j.expires<Date.now()){j.stage='failed';return json({})}
    j.stage='claimed'
    return json({id:j.id,prompt:j.prompt})
   }
   return json({id:j?.id||''})
  }
  if(data.action==='disconnect'){reset();return json({})}
  if(!j||j.id!==data.id||['done','failed','ready','quota','blocked'].includes(j.stage)||!stages.includes(data.stage))return deny()
  if(data.stage==='done'){
   if(j.stage!=='downloading'||!['jpg','jpeg','png','webp'].includes(data.ext))return deny()
   j.ext=data.ext
  }
  j.stage=data.stage
  j.reason=data.stage==='failed'&&reasons.includes(data.reason)?data.reason:''
  return json({ok:true})
 }
 return {control,extension,reset}
}
export const bridge=createBridge()
