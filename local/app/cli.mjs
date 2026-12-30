import {spawn} from 'node:child_process'
import {mkdtemp,rm} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {join,delimiter} from 'node:path'
import {tmpdir} from 'node:os'

const commands={
 'Codex CLI':['codex','exec','--ephemeral','--skip-git-repo-check','--sandbox','read-only','-'],
 'Claude Code':['claude','-p','--tools','','--no-session-persistence','--output-format','text'],
 'Gemini CLI':['gemini','-p','Return the requested JSON from stdin without using tools.','--approval-mode','plan','--output-format','text']
}
function resolveCommand(provider){
 const [name,...args]=commands[provider]
 const file=name+(process.platform==='win32'?'.exe':'')
 for(const dir of (process.env.PATH||'').split(delimiter).filter(Boolean)){
  const bin=join(dir,file)
  if(existsSync(bin))return [bin,args]
  if(name==='gemini'){
   const js=join(dir,'node_modules','@google','gemini-cli','dist','index.js')
   if(existsSync(js))return [process.execPath,[js,...args]]
  }
 }
 throw Error(provider+' not found. Install it, sign in and restart OSTools.')
}
export async function cliPlan(provider,prompt){
 const [bin,args]=resolveCommand(provider)
 const cwd=await mkdtemp(join(tmpdir(),'ost-plan-'))
 const env=Object.fromEntries(Object.entries(process.env).filter(([key])=>/^(path|pathext|systemroot|windir|userprofile|home|appdata|localappdata|tmp|temp|lang|comspec)$/i.test(key)))
 try{
  return await new Promise((resolve,reject)=>{
   const child=spawn(bin,args,{cwd,env,windowsHide:true,shell:false,timeout:180000,stdio:['pipe','pipe','ignore']})
   let result=''
   child.stdout.setEncoding('utf8').on('data',s=>{result+=s;if(result.length>300000)child.kill()})
   child.once('error',()=>reject(Error('Cannot start '+provider)))
   child.once('close',code=>code===0?resolve(result):reject(Error('Check '+provider+' sign-in, permissions and quota.')))
   child.stdin.on('error',()=>{});child.stdin.end(prompt)
  })
 }finally{await rm(cwd,{recursive:true,force:true,maxRetries:2}).catch(()=>{})}
}

export function availableWriters(){
 return Object.keys(commands).filter(id=>{try{resolveCommand(id);return true}catch{return false}})
}
