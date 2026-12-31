import {spawn,spawnSync} from 'node:child_process'
import {mkdtemp,rm} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {join,delimiter,isAbsolute} from 'node:path'
import {tmpdir,homedir} from 'node:os'
import {cliWriters} from './connectors/index.mjs'

const commands={
 'Codex CLI':{name:'codex',scripts:['@openai/codex/bin/codex.js'],status:['login','status'],login:['login'],run:['exec','--ephemeral','--ignore-user-config','--skip-git-repo-check','--sandbox','read-only','--no-subagents']},
 'Claude Code':{name:'claude',scripts:['@anthropic-ai/claude-code-win32-x64/claude.exe','@anthropic-ai/claude-code/bin/claude.exe','@anthropic-ai/claude-code/cli.js'],login:['auth','login'],status:['auth','status'],run:['-p','--tools','','--strict-mcp-config','--mcp-config','{"mcpServers":{}}','--no-session-persistence','--output-format','text']},
 'Gemini CLI':{name:'gemini',scripts:['@google/gemini-cli/bundle/gemini.js','@google/gemini-cli/dist/index.js'],login:[],run:['-p','Return only the requested JSON from stdin. Never use tools.','--approval-mode','plan','--output-format','text']},
 'GitHub Copilot':{name:'copilot',scripts:['@github/copilot-win32-x64/copilot.exe','@github/copilot/npm-loader.js'],login:['login'],run:['--disable-builtin-mcps','--no-ask-user','--silent','--no-custom-instructions','--available-tools','-p','Return only the requested JSON from stdin without tools.']}
}
const windows=process.platform==='win32'
const powershell=join(process.env.SystemRoot||'C:/Windows','System32','WindowsPowerShell','v1.0','powershell.exe')
let storeCodex
function resolveCommand(id){
 if(!cliWriters.includes(id))throw Error('Unsupported CLI')
 const {name,scripts}=commands[id]
 const dirs=[join(homedir(),'.local','bin'),...(process.env.PATH||'').split(delimiter).filter(d=>isAbsolute(d)&&!/copilot-shim/i.test(d))]
 if(process.env.APPDATA)dirs.push(join(process.env.APPDATA,'npm'))
 if(process.env.LOCALAPPDATA)dirs.unshift(join(process.env.LOCALAPPDATA,'OSTools-Desktop','cli'))
 for(const dir of dirs){
  const file=join(dir,name+(process.platform==='win32'?'.exe':''))
  if(existsSync(file))return [file,[]]
  for(const script of scripts){
   const path=join(dir,'node_modules',script)
   if(existsSync(path))return path.endsWith('.exe')?[path,[]]:[process.execPath,[path]]
  }
 }
 if(windows&&id==='Codex CLI'){
  if(!storeCodex||!existsSync(storeCodex)){
   const result=spawnSync(powershell,['-NoProfile','-NonInteractive','-Command','(Get-AppxPackage OpenAI.Codex).InstallLocation'],{windowsHide:true,timeout:10000,encoding:'utf8'})
   const dir=result.stdout?.trim()
   if(dir&&isAbsolute(dir))storeCodex=join(dir,'app','resources','codex.exe')
  }
  if(storeCodex&&existsSync(storeCodex))return [storeCodex,[]]
 }
 throw Error(id+' not found. Install it, then refresh.')
}
function environment(){
 return Object.fromEntries(Object.entries(process.env).filter(([key])=>/^(path|pathext|systemroot|windir|userprofile|home|appdata|localappdata|tmp|temp|lang|comspec|programfiles|programfiles\(x86\)|programdata|homedrive|homepath|codex_home|claude_config_dir)$/i.test(key)))
}
export function availableWriters(){
 return cliWriters.filter(id=>{try{resolveCommand(id);return true}catch{return false}})
}
export async function cliStatus(id){
 let resolved
 try{resolved=resolveCommand(id)}catch{return 'missing'}
 const {status}=commands[id]
 if(!status)return 'installed'
 const [bin,pre]=resolved
 return new Promise(resolve=>{
  const child=spawn(bin,[...pre,...status],{cwd:tmpdir(),env:environment(),windowsHide:true,shell:false,timeout:15000,stdio:'ignore'})
  child.once('error',()=>resolve('unavailable'))
  child.once('close',code=>resolve(code===0?'signedIn':code===1?'signedOut':'unavailable'))
 }).catch(()=> 'unavailable')
}
export async function cliLogin(id){
 const [bin,pre]=resolveCommand(id)
 const cwd=await mkdtemp(join(tmpdir(),'ost-login-'))
 return new Promise((resolve,reject)=>{
  // Start the provider's own interactive sign-in. Never pipe credentials to the webview.
  const env=environment()
  const args=[...pre,...commands[id].login]
  // Launch a real terminal for interactive OAuth (including device codes).
  const child=windows?spawn(powershell,['-NoProfile','-NonInteractive','-Command',
   'Start-Process -FilePath $env:OST_LOGIN_TOOL -WorkingDirectory $env:OST_LOGIN_CWD -Wait -ErrorAction Stop'+(args.length?' -ArgumentList $env:OST_LOGIN_ARGS':'')],
   {cwd,env:{...env,OST_LOGIN_TOOL:bin,OST_LOGIN_CWD:cwd,OST_LOGIN_ARGS:args.map(a=>'"'+a+'"').join(' ')},windowsHide:true,shell:false,stdio:'ignore'}):
   spawn(bin,args,{cwd,env,detached:true,shell:false,stdio:'inherit'})
  child.once('close',()=>rm(cwd,{recursive:true,force:true}).catch(()=>{}))
  child.once('error',()=>reject(Error('Cannot start '+id)))
  child.once('spawn',()=>{child.unref();resolve(true)})
 })
}
export async function cliRun(provider,prompt,model=''){
 const [bin,pre]=resolveCommand(provider)
 const cwd=await mkdtemp(join(tmpdir(),'ost-plan-'))
 try{
  const args=[...pre,...commands[provider].run]
  if(model&&model!=='CLI default'){
   if(!/^[a-zA-Z0-9][\w./:@-]{0,179}$/.test(model))throw Error('Invalid model ID')
   args.push('--model',model)
  }
  if(provider==='Codex CLI')args.push('-')
  return await new Promise((resolve,reject)=>{
   const child=spawn(bin,args,{cwd,env:environment(),windowsHide:true,shell:false,timeout:180000,stdio:['pipe','pipe','ignore']})
   let result=''
   child.stdout.setEncoding('utf8').on('data',s=>{result+=s;if(result.length>300000)child.kill()})
   child.once('error',()=>reject(Error('Cannot start '+provider)))
   child.once('close',code=>code===0&&result.length<=300000?resolve(result):reject(Error('Check '+provider+' sign-in, permissions and quota.')))
   child.stdin.on('error',()=>{});child.stdin.end(prompt)
  })
 }finally{await rm(cwd,{recursive:true,force:true,maxRetries:2}).catch(()=>{})}
}
