import {spawn} from 'node:child_process'
import net from 'node:net'
import {once} from 'node:events'
const probe=net.createServer().listen(0,'127.0.0.1')
await once(probe,'listening')
const port=probe.address().port
await new Promise(ok=>probe.close(ok))
const url='http://127.0.0.1:'+port
const child=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p',String(port)],{stdio:'inherit'})
child.on('exit',code=>process.exit(code??1))
for(let i=0;i<90;i++){
  try{
    const r=await fetch(url+'/api/batch?session',{signal:AbortSignal.timeout(2000)})
    if(r.ok){
      console.log('OSTools is ready at '+url+' — keep this window open.')
      if(process.platform==='win32')spawn('explorer.exe',[url],{stdio:'ignore'}).unref()
      break
    }
  }catch{}
  await new Promise(ok=>setTimeout(ok,500))
}
