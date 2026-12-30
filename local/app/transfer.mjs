import ssh2 from 'ssh2'
import {createHash,randomUUID} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {promisify} from 'node:util'
import {once} from 'node:events'
import {parse} from 'csv-parse/sync'

export class CsvError extends Error {}
export function importRows(db,inputs,includeIds=false){
 const rows=inputs.flatMap(bytes=>parse(bytes,{bom:true,skip_empty_lines:true,trim:true,columns:headers=>headers.map(h=>h.toLowerCase().trim())}))
 if(!rows.length||rows.length>5000)throw Error()
 const aliases=new Map()
 for(const {id,name,original,exportName} of db.prepare('SELECT id,name,original,exportName FROM assets').all()){
  for(const alias of [name,original,exportName].filter(Boolean)){
   const key=alias.trim().toLowerCase()
   aliases.set(key,aliases.has(key)&&aliases.get(key)!==id?null:id)
  }
 }
 const seen=new Map()
 const update=db.prepare("UPDATE assets SET title=?,keywords=?,category=?,releases=?,issue='',metadataSource='csv' WHERE id=?")
 db.exec('BEGIN IMMEDIATE')
 try{
  for(const row of rows){
   const id=aliases.get(row.filename?.trim().toLowerCase())
   const fields=[row.title,row.keywords,row.releases||'']
   if(!id)throw new CsvError('Missing or ambiguous image: '+String(row.filename).slice(0,160))
   if(!row.title?.trim()||!row.keywords?.trim()||fields.some(v=>v.length>3000||/^\s*[=+@-]|[\r\n\0]/.test(v))||!/^([1-9]|1\d|2[01])$/.test(row.category)||row.keywords.split(',').length>49)throw new CsvError('Invalid metadata for '+row.filename)
   const record=JSON.stringify([...fields,row.category])
   if(seen.has(id)){
    if(seen.get(id)!==record)throw new CsvError('Conflicting CSV records for '+row.filename)
    continue
   }
   seen.set(id,record)
   update.run(row.title,row.keywords,Number(row.category),fields[2],id)
  }
  db.exec('COMMIT')
  return {matched:seen.size,...(includeIds?{imported:[...seen.keys()]}:{})}
 }catch(e){db.exec('ROLLBACK');throw e}
}
export function destination(env=process.env){
 const {SFTP_HOST:host,SFTP_USER:user,SFTP_PORT:port='22',SFTP_DIR:dir='.'}=env
 if(!host||!user||!env.SFTP_FINGERPRINT||!(env.SFTP_PASSWORD||env.SFTP_KEY_FILE))return ''
 return user+'@'+host+':'+port+' '+dir
}
export async function upload(files,env=process.env){
 const client=new ssh2.Client()
 const folder='OSTools-'+randomUUID()
 const path=(env.SFTP_DIR||'.').replace(/\/+$/,'')+'/'+folder
 try{
  const ready=once(client,'ready')
  client.connect({
   host:env.SFTP_HOST,port:Number(env.SFTP_PORT||22),username:env.SFTP_USER,
   password:env.SFTP_PASSWORD,privateKey:env.SFTP_KEY_FILE?readFileSync(env.SFTP_KEY_FILE):undefined,
   passphrase:env.SFTP_PASSPHRASE,readyTimeout:15000,
   hostVerifier:key=>'SHA256:'+createHash('sha256').update(key).digest('base64').replace(/=+$/,'')===env.SFTP_FINGERPRINT
  })
  await ready
  const error=once(client,'error').then(([e])=>{throw e})
  const transfer=async()=>{
   const sftp=await promisify(client.sftp.bind(client))()
   await promisify(sftp.mkdir.bind(sftp))(path)
   for(const {name,source} of files){
    if(!/^[\w-]+\.(jpg|csv)$/.test(name))throw Error()
    const remote=path+'/'+name
    if(Buffer.isBuffer(source))await promisify(sftp.writeFile.bind(sftp))(remote,source)
    else await promisify(sftp.fastPut.bind(sftp))(source,remote)
   }
   return {folder}
  }
  return await Promise.race([transfer(),error])
 }finally{client.end()}
}
