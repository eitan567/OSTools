import {createServer} from 'node:http'
import {execFile} from 'node:child_process'
import {once} from 'node:events'
import {ProductError} from './products.mjs'
import {finish,connect,cancelled} from './etsy.mjs'
import {localCallback,localPort} from './etsy-address.mjs'
// Receives the browser when Etsy sends it back. Open only while a connection is waiting.
let servers=[],timer,status={state:'idle'}
const wait=600000
function close(){
 clearTimeout(timer)
 for(const s of servers){s.close();s.closeIdleConnections?.()}
 servers=[]
}
const text={
 done:['החנות חוברה','אפשר לסגור את הלשונית ולחזור ל־OSTools.','Shop connected. Close this tab and return to OSTools.'],
 failed:['החיבור לא הושלם','הסיבה מופיעה ב־OSTools.','Not connected. The reason is shown in OSTools.'],
 stale:['הקישור הזה כבר לא בתוקף','יש להתחיל חיבור חדש ב־OSTools.','This link has expired. Start a new connection in OSTools.']
}
function page(res,code,kind){
 const [title,he,en]=text[kind]
 res.writeHead(code,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'",Connection:'close'})
 res.end('<!doctype html><html lang="he" dir="rtl"><meta charset="utf-8"><title>OSTools</title><style>body{font:18px system-ui;background:#11151b;color:#eef2f7;display:grid;place-content:center;min-height:100vh;margin:0;text-align:center}p{margin:6px;color:#aeb9c7}</style><h1>'+title+'</h1><p>'+he+'</p><p dir="ltr">'+en+'</p></html>')
}
export const connectionStatus=()=>status
export function stopWaiting(){close();status={state:'idle'}}
export async function startConnection(env,save,send=fetch){
 const url=connect(env),expected=new URL(url).searchParams
 const automatic=expected.get('redirect_uri')===localCallback
 stopWaiting()
 if(!automatic)return {url,automatic}
 const state=expected.get('state')
 const handler=async(req,res)=>{
  const at=new URL(req.url,localCallback)
  if(req.method!=='GET'||req.headers.host!=='localhost:'+localPort||at.pathname!=='/etsy'){res.writeHead(404).end();return}
  // Only the answer to the request made here may end the wait.
  if(at.searchParams.get('state')!==state||status.state!=='waiting')return page(res,400,'stale')
  status={state:'finishing'}
  try{
   if(!at.searchParams.get('code')){
    cancelled(state)
    throw new ProductError('Access was not approved on Etsy.')
   }
   const shop=await finish(env,at.href,send)
   save(shop)
   status={state:'done',name:shop.name}
   page(res,200,'done')
  }catch(e){
   status={state:'failed',error:e instanceof ProductError?e.message:'Etsy could not be reached. Try again.'}
   page(res,200,'failed')
  }finally{close()}
 }
 // Browsers may resolve localhost to either address family.
 for(const host of ['127.0.0.1','::1']){
  const server=createServer((req,res)=>{handler(req,res).catch(()=>res.destroy())})
  try{server.listen(localPort,host);await once(server,'listening');servers.push(server)}
  catch(e){
   if(host==='::1'&&e.code!=='EADDRINUSE')continue
   stopWaiting();cancelled(state)
   throw new ProductError('Port '+localPort+' is used by another program. Close it and try again.')
  }
 }
 status={state:'waiting'}
 timer=setTimeout(()=>{close();status={state:'failed',error:'No answer arrived from Etsy. If Etsy showed an error, check that the callback address is registered there exactly.'}},wait)
 timer.unref()
 return {url,automatic}
}
// The default browser is normally already signed in to Etsy.
export function openBrowser(url){
 if(process.platform==='win32'&&process.env.OST_DESKTOP&&!process.env.OST_NO_BROWSER)execFile('rundll32',['url.dll,FileProtocolHandler',url],()=>{})
}
