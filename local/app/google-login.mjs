import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {existsSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {UserRefreshClient} from 'google-auth-library'

const base=join(process.env.LOCALAPPDATA||'.','OSTools')
const config=join(base,'google-auth')
const file=join(config,'application_default_credentials.json')
const bin=join(base,'GoogleCLI','google-cloud-sdk','bin')
let login,client

export async function signIn(){
 if(login)return login
 if(!existsSync(join(bin,'gcloud.cmd')))throw Error('Google Cloud CLI is not installed for OSTools.')
 login=promisify(execFile)('cmd.exe',['/d','/c','gcloud.cmd','auth','application-default','login','--disable-quota-project','--quiet'],{
  cwd:bin,windowsHide:true,timeout:300000,
  env:{...process.env,CLOUDSDK_CONFIG:config,CLOUDSDK_CORE_DISABLE_USAGE_REPORTING:'true',CLOUDSDK_COMPONENT_MANAGER_DISABLE_UPDATE_CHECK:'true'}
 }).then(()=>{client=undefined;if(!existsSync(file))throw Error()})
 .catch(()=>{throw Error('Sign-in was cancelled or failed. Try again in your browser.')})
 .finally(()=>{login=undefined})
 return login
}
export async function browserToken(){
 if(!existsSync(file))throw Error('Sign in with Google first.')
 try{
  const data=JSON.parse(readFileSync(file,'utf8'))
  if(data.type!=='authorized_user'||!data.refresh_token)throw Error()
  if(!client||client.credentials.refresh_token!==data.refresh_token){
   client=new UserRefreshClient(data.client_id,data.client_secret,data.refresh_token)
  }
  const {token}=await client.getAccessToken()
  if(!token)throw Error()
  return token
 }catch{throw Error('Google could not refresh access. Sign in again.')}
}
