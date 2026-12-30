import {createServer} from 'node:http'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {randomBytes} from 'node:crypto'
import {resolve} from 'node:path'
import {readFileSync,existsSync,mkdirSync,appendFileSync,writeFileSync} from 'node:fs'
import {appRoot} from './paths.mjs'
import {splash} from '../app/splash.mjs'
process.chdir(appRoot)
const shell=process.argv[2]||'tauri'
if(!['electron','tauri'].includes(shell))throw Error('Unknown shell')
const native=shell==='tauri'
const exe=resolve('desktop',native?'src-tauri/target/debug/ostools.exe':'node_modules/electron/dist/electron.exe')
if(!existsSync(exe))throw Error('Build the selected desktop shell first')
process.env.OST_DATA ||= resolve(process.env.LOCALAPPDATA,'OSTools-Desktop/data')
process.env.NEXT_TELEMETRY_DISABLED='1'
process.env.OST_DESKTOP=shell
process.env.NODE_ENV='production'
mkdirSync(process.env.OST_DATA,{recursive:true})
const page='<!doctype html><html><head><meta charset="utf-8"><title>OSTools</title><style>body{margin:0;background:#1d222b}</style></head><body>'+splash+`
<script>
const ticket=location.hash.slice(1)
history.replaceState(null,'','/')
const text=document.querySelector('.st-text')
const slower=setTimeout(()=>text.textContent='Loading the local library…',4500)
fetch('/_desktop/open',{method:'POST',headers:{'X-Window':ticket},cache:'no-store',signal:AbortSignal.timeout(150000)})
.then(r=>{if(!r.ok)throw Error();location.replace('/')})
.catch(()=>{
 clearTimeout(slower)
 text.textContent='Could not start the workspace.'
 const button=document.createElement('button')
 button.textContent='Retry'
 button.onclick=()=>location.reload()
 text.append(document.createElement('br'),button)
 document.querySelector('.st-line').remove()
})
</script></body></html>`
const reportFile=resolve('data','launch-'+shell+'.txt')
const diagnostics=process.env.OST_STARTUP_CHECK==='1'
if(diagnostics)writeFileSync(reportFile,'Starting\n')
function report(state){if(diagnostics)appendFileSync(reportFile,state+'\n')}
let ticket=randomBytes(32).toString('hex')
let app,handler,pending,ready=false
async function prepare(){
 const {default:next}=await import('next')
 app=next({dev:false,dir:appRoot,hostname:'127.0.0.1'})
 await app.prepare()
 handler=app.getRequestHandler()
 if(!(await fetch(url+'/api/batch?session',{redirect:'error'})).ok)throw Error('Workspace unavailable')
 ready=true
}
async function boot(req,res){
 if(req.method!=='POST'||req.headers.origin!==url){res.writeHead(403).end();return}
 const trusted=ticket&&req.headers['x-window']===ticket
 if(trusted){ticket='';report('Window verified')}
 try{
  await (pending??=prepare())
 }catch(e){
  pending=undefined
  console.error('Desktop startup failed',e.name)
  res.writeHead(503).end()
  return
 }
 if(trusted&&password){
  try{
   const body=JSON.stringify({action:'login',password:password.toString('utf8')})
   const response=await fetch(url+'/api/batch?session',{method:'POST',headers:{'x-ost':'local'},body,redirect:'error'})
   const cookie=response.headers.get('set-cookie')
   if(response.ok&&cookie){res.setHeader('Set-Cookie',cookie);report('Automatic login successful')}else report('Manual login required')
   await response.body?.cancel()
  }catch{/* Leave the manual sign-in form available. */}
  finally{password.fill(0);password=null}
 }
 res.writeHead(204).end()
}
const frameFiles=new Map([
 ['/_desktop/frame.css',['text/css',readFileSync('desktop/frame.css')]],
 ['/_desktop/tauri-frame.js',['text/javascript',readFileSync('desktop/tauri-frame.js')]]
])
const server=createServer((req,res)=>{
 if(req.headers.host!=='127.0.0.1:'+server.address().port){res.writeHead(403).end();return}
 res.setHeader('X-Frame-Options','DENY')
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('Cache-Control','no-store')
 const resource=frameFiles.get(req.url)
 if(resource&&req.method==='GET'){
  res.writeHead(200,{'Content-Type':resource[0]+'; charset=utf-8','X-Content-Type-Options':'nosniff'})
  res.end(resource[1])
  return
 }
 if(req.url==='/_desktop/open')return void boot(req,res).catch(()=>res.destroy())
 if(req.url==='/'&&!ready){
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'})
  res.end(page)
  return
 }
 if(!handler){res.writeHead(503).end();return}
 if(diagnostics&&req.method==='GET'&&req.url==='/api/batch')res.on('finish',()=>{if(res.statusCode===200)report('Library loaded')})
 handler(req,res).catch(()=>res.destroy())
}).listen(0,'127.0.0.1')
await once(server,'listening')
const port=String(server.address().port)
const url='http://127.0.0.1:'+port
let password=null
if(process.argv.includes('--stdin')){
 const buffers=[]
 for await(const part of process.stdin)buffers.push(part)
 if(buffers.length)password=Buffer.concat(buffers)
 buffers.forEach(b=>b.fill(0))
}
setTimeout(()=>{ticket='';password?.fill(0);password=null},180000).unref()
const child=spawn(exe,native?[port]:[resolve('desktop'),port],{stdio:['ignore','inherit','inherit'],env:{...process.env,OST_WINDOW_TICKET:ticket}})
const [code]=await once(child,'exit')
server.close()
server.closeAllConnections()
await Promise.race([app?.close(),new Promise(r=>setTimeout(r,2000))])
process.exit(code??1)
