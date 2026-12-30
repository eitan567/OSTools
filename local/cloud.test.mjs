import assert from 'node:assert/strict'
import {generate} from './app/cloud.mjs'
import {upload} from './app/transfer.mjs'
import ssh2 from 'ssh2'
import {once} from 'node:events'
import {createHash,generateKeyPairSync} from 'node:crypto'
import {mkdtemp,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

const text=JSON.stringify({title:'Blue sky',keywords:['blue','sky','Blue'],category:11})
for(const provider of ['Vertex','VertexExpress','Gemini','OpenAI','Anthropic','Custom','Mistral','OpenRouter','Together','Groq','xAI']){
 const env={GOOGLE_CLOUD_PROJECT:'demo',VERTEX_ACCESS_TOKEN:'test',VERTEX_API_KEY:'test',CUSTOM_BASE_URL:'https://example.org/v1',[provider.toUpperCase()+'_API_KEY']:'test'}
 const result=await generate(provider,'vision',Buffer.from('sample'),env,async (url,init)=>{
  assert.ok(init.body.includes('c2FtcGxl'))
  if(provider==='Vertex')assert.match(url,/projects\/demo\/locations\/global/)
  return Response.json({content:[{type:'text',text}],choices:[{message:{content:text}}],candidates:[{content:{parts:[{text}]}}]})
 })
 assert.equal(result.keywords,'blue, sky')
}
const vertexEnv={GOOGLE_CLOUD_PROJECT:'demo',GOOGLE_CLOUD_LOCATION:'global',VERTEX_ACCESS_TOKEN:'mock'}
const probe=send=>generate('Vertex','sample',Buffer.from('synthetic'),vertexEnv,send,'check')
assert.equal((await probe(async(url,init)=>{
 assert.equal(url,'https://aiplatform.googleapis.com/v1/projects/demo/locations/global/publishers/google/models/sample:generateContent')
 assert.equal(init.headers.Authorization,'Bearer mock')
 assert.ok(init.body.includes('solid color'))
 return Response.json({candidates:[{content:{parts:[{text:'{"color":"red"}'}]}}]})
})).color,'red')
await assert.rejects(probe(async()=>new Response(null,{status:401})),/expired/)
await assert.rejects(probe(async()=>new Response(null,{status:403})),/IAM/)
await assert.rejects(probe(async()=>Response.json({})),/valid metadata/)
await assert.rejects(generate('Vertex','vision',Buffer.alloc(0),{}),/OAuth access token/)
for(const [field,value] of Object.entries({title:'Green meadow',keywords:['green','field'],category:14,filename:'green-meadow'})){
 const result=await generate('OpenAI','test',Buffer.from('sample'),{OPENAI_API_KEY:'test'},async (_,init)=>{
   assert.ok(init.body.includes(field==='filename'?'English filename':'regenerate only '+field))
   return Response.json({choices:[{message:{content:JSON.stringify({[field]:value})}}]})
 },field)
 assert.equal(result[field],Array.isArray(value)?value.join(', '):value)
}
console.log('PASS: mock vision requests, parsing and missing credentials')
const key=generateKeyPairSync('rsa',{modulusLength:2048}).privateKey.export({type:'pkcs1',format:'pem'})
const fingerprint='SHA256:'+createHash('sha256').update(ssh2.utils.parseKey(key).getPublicSSH()).digest('base64').replace(/=+$/,'')
const files=new Map()
const server=new ssh2.Server({hostKeys:[key]},client=>{
 client.on('error',()=>{}).on('authentication',ctx=>ctx.method==='password'&&ctx.password==='test'?ctx.accept():ctx.reject())
 .on('ready',()=>client.on('session',accept=>accept().on('sftp',open=>{
  const channel=open()
  channel.on('MKDIR',id=>channel.status(id,0))
  channel.on('OPEN',(id,path)=>{files.set(path,Buffer.alloc(0));channel.handle(id,Buffer.from(path))})
  channel.on('WRITE',(id,handle,offset,data)=>{const name=handle.toString();files.set(name,Buffer.concat([files.get(name),data]));channel.status(id,0)})
  channel.on('CLOSE',id=>channel.status(id,0))
 })))
})
const dir=await mkdtemp(join(tmpdir(),'ost-sftp-'))
try{
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 const env={SFTP_HOST:'127.0.0.1',SFTP_USER:'test',SFTP_PASSWORD:'test',SFTP_PORT:server.address().port,SFTP_FINGERPRINT:fingerprint}
 const source=join(dir,'sample.jpg')
 await writeFile(source,'test-image')
 const batch=[{name:'sample.jpg',source},{name:'Metadata-1.csv',source:Buffer.from('sample.jpg')}]
 await assert.rejects(upload(batch,{...env,SFTP_FINGERPRINT:'wrong'}))
 const {folder}=await upload(batch,env)
 assert.equal(files.get('./'+folder+'/sample.jpg').toString(),'test-image')
 assert.equal(files.get('./'+folder+'/Metadata-1.csv').toString(),'sample.jpg')
 console.log('PASS: loopback SFTP, host verification, JPEG and CSV')
}finally{server.close();await rm(dir,{recursive:true,force:true})}
