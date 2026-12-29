import { DatabaseSync } from 'node:sqlite'
import { createHash } from 'node:crypto'
import { mkdirSync,existsSync,readFileSync,writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { Readable } from 'node:stream'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdtemp,rm,readFile,writeFile } from 'node:fs/promises'
import sharp from 'sharp'
import yauzl from 'yauzl'
import yazl from 'yazl'

export const runtime='nodejs'
const home=resolve(process.env.OST_DATA || 'data')
const limit=45_000_000
let conn:DatabaseSync|undefined
function db(){
  if(!conn){
    mkdirSync(home,{recursive:true})
    conn=new DatabaseSync(resolve(home,'batch.sqlite3'))
    conn.exec(`PRAGMA busy_timeout=5000;
      CREATE TABLE IF NOT EXISTS assets(
      id TEXT PRIMARY KEY,name TEXT,width INTEGER,height INTEGER,
      title TEXT,keywords TEXT,category INTEGER,issue TEXT DEFAULT '')`)
  }
  return conn
}
function guard(req:Request){
  const host=req.headers.get('host')||''
  return /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) &&
    (!req.headers.has('origin') || req.headers.get('origin')==='http://'+host) &&
    (!req.headers.has('sec-fetch-site') || ['none','same-origin'].includes(req.headers.get('sec-fetch-site')!))
}
const fail=(error:string,status=400)=>Response.json({error},{status})
const file=(id:string)=>resolve(home,id+'.jpg')
const thumb=(id:string)=>resolve(home,id+'.thumb.jpg')
const lookup=(id:string)=>db().prepare('SELECT * FROM assets WHERE id=?').get(id)
export async function GET(req:Request){
  if(!guard(req))return fail('Local access only',403)
  const id=new URL(req.url).searchParams.get('thumb')
  if(id){
    if(!lookup(id))return fail('Unknown image',404)
    return new Response(readFileSync(thumb(id)),{headers:{'Content-Type':'image/jpeg','Cache-Control':'private,max-age=86400'}})
  }
  return Response.json(db().prepare('SELECT * FROM assets ORDER BY rowid DESC').all(),{headers:{'Cache-Control':'no-store'}})
}
async function ingest(bytes:Buffer,name:string){
  if(!bytes.length||bytes.length>limit)throw Error('Input exceeds 45 MB or is empty')
  const id=createHash('sha256').update(bytes).digest('hex')
  if(lookup(id))return false
  const input=sharp(bytes,{limitInputPixels:100_000_000,failOn:'warning'})
  const meta=await input.metadata()
  if(!['png','jpeg','webp'].includes(meta.format)||meta.hasAlpha||Number(meta.pages)>1)
    throw Error('Unsupported format, alpha channel or animation')
  const {data,info}=await input.rotate().toColourspace('srgb').withIccProfile('srgb').jpeg({quality:96,chromaSubsampling:'4:4:4'}).toBuffer({resolveWithObject:true})
  if(data.length>limit)throw Error('Output exceeds 45 MB')
  const small=await sharp(data).resize(640,640,{fit:'inside',withoutEnlargement:true}).jpeg({quality:90}).toBuffer()
  const label=name.split(/[\\/]/).pop()!.replace(/\.[^.]*$/,'').replace(/[^A-Za-z0-9]+/g,'_').slice(0,13)||'image'
  writeFileSync(file(id),data);writeFileSync(thumb(id),small)
  return !!db().prepare('INSERT OR IGNORE INTO assets(id,name,width,height) VALUES(?,?,?,?)')
    .run(id,label+'_'+id.slice(0,12)+'.jpg',info.width,info.height).changes
}
async function archive(bytes:Buffer,accept:(b:Buffer,n:string)=>Promise<void>){
  const zip=await new Promise<yauzl.ZipFile>((ok,no)=>yauzl.fromBuffer(bytes,{lazyEntries:true},(e,z)=>e?no(e):ok(z)))
  if(zip.entryCount>5000)throw Error('Split ZIP into at most 5000 entries')
  let total=0
  await new Promise<void>((ok,no)=>{
    zip.on('error',no);zip.on('end',ok)
    zip.on('entry',async e=>{
      try{
        if(/\.(jpe?g|png|webp)$/i.test(e.fileName)&&!e.fileName.startsWith('__MACOSX/')){
          total+=e.uncompressedSize
          if(total>2_000_000_000||e.uncompressedSize>limit||e.isEncrypted())throw Error('ZIP size limit or encrypted entry')
          const stream=await new Promise<Readable>((res,rej)=>zip.openReadStream(e,(err,s)=>err?rej(err):res(s)))
          const parts:Buffer[]=[];let size=0
          for await(const chunk of stream){size+=chunk.length;if(size>limit)throw Error('Entry too large');parts.push(chunk)}
          await accept(Buffer.concat(parts),e.fileName)
        }
        zip.readEntry()
      }catch(err){no(err)}
    })
    zip.readEntry()
  })
}
async function upscale(id:string,target:number){
  const exe=process.env.OST_ESRGAN,models=process.env.OST_MODELS
  if(!exe||!models||!existsSync(exe))return fail('Configure OST_ESRGAN and OST_MODELS for local 4x upscaling')
  const row=lookup(id)!
  const area=Number(row.width)*Number(row.height)
  if(area>=target*1e6)return Response.json({unchanged:true})
  if(existsSync(resolve(home,id+'.scaled.jpg')))return fail('Already enlarged. Reimport original in a new workspace for another target')
  if(area*16<target*1e6||area*16>100e6)return fail('Outside safe 4x range')
  const temp=await mkdtemp(resolve(home,'job-'))
  try{
    const out=resolve(temp,'render.png')
    await promisify(execFile)(exe,['-i',file(id),'-o',out,'-m',models,'-n',process.env.OST_MODEL||'realesrgan-x4plus','-s','4','-f','png'],{timeout:300000})
    const image=sharp(await readFile(out),{limitInputPixels:100e6})
    const m=await image.metadata()
    if(m.width!==Number(row.width)*4||m.height!==Number(row.height)*4)throw Error('Invalid 4x output')
    const {data,info}=await image.resize({width:Math.ceil(Number(row.width)*Math.sqrt(target*1e6/area))+1}).withIccProfile('srgb').jpeg({quality:96,chromaSubsampling:'4:4:4'}).toBuffer({resolveWithObject:true})
    if(data.length>limit||info.width*info.height<target*1e6)throw Error('Size check failed')
    await writeFile(resolve(temp,'ready.jpg'),data)
    const {rename}=await import('node:fs/promises')
    await rename(resolve(temp,'ready.jpg'),resolve(home,id+'.scaled.jpg'))
    db().prepare('UPDATE assets SET width=?,height=? WHERE id=?').run(info.width,info.height,id)
    return Response.json({ok:true})
  }finally{await rm(temp,{recursive:true,force:true})}
}
function bundle(ids:string[],target:number){
  const zip=new yazl.ZipFile()
  let csv='Filename,Title,Keywords,Category,Releases\r\n',part=1,lines=0
  function flush(){zip.addBuffer(Buffer.from(csv),'Metadata-'+(part++)+'.csv');csv='Filename,Title,Keywords,Category,Releases\r\n';lines=0}
  const names=new Set()
  for(const id of new Set(ids)){
    const row=lookup(id)
    if(!row?.title||row.issue||Number(row.width)*Number(row.height)<target*1e6||names.has(row.name))return fail('Selection contains a blocked or duplicate image')
    names.add(row.name)
    const line=[row.name,row.title,row.keywords,row.category,''].map(x=>'"'+String(x).replaceAll('"','""')+'"').join(',')+'\r\n'
    if(lines>=4999||Buffer.byteLength(csv)+Buffer.byteLength(line)>1e6)flush()
    csv+=line;lines++
    const scaled=resolve(home,id+'.scaled.jpg')
    zip.addFile(existsSync(scaled)?scaled:file(id),String(row.name),{compress:false})
  }
  flush();zip.end()
  return new Response(Readable.toWeb(zip.outputStream as Readable) as ReadableStream,{headers:{'Content-Type':'application/zip','Content-Disposition':'attachment; filename="OSTools.zip"'}})
}
export async function POST(req:Request){
  if(!guard(req)||req.headers.get('x-ost')!=='local')return fail('Local access only',403)
  try{
    const name=new URL(req.url).searchParams.get('name')
    if(name){
      const max=/\.zip$/i.test(name)?512e6:limit
      if(!Number(req.headers.get('content-length'))||Number(req.headers.get('content-length'))>max)return fail('File exceeds size limit',413)
      const bytes=Buffer.from(await req.arrayBuffer())
      let added=0,duplicates=0;const errors:string[]=[]
      const accept=async(b:Buffer,n:string)=>{try{if(await ingest(b,n))added++;else duplicates++}catch{errors.push(n)}}
      if(/\.zip$/i.test(name))await archive(bytes,accept);else await accept(bytes,name)
      return Response.json({added,duplicates,errors})
    }
    const {action,id,ids,title,category,keywords,issue,target=4}=await req.json()
    if(!Number.isInteger(target)||target<4||target>100)return fail('Invalid target')
    if(action==='export'&&Array.isArray(ids)&&ids.length&&ids.length<=5000)return bundle(ids,target)
    if(typeof id!=='string'||!lookup(id))return fail('Unknown item')
    if(action==='upscale')return upscale(id,target)
    if(action!=='analyze')return fail('Invalid action')
    if(issue)db().prepare('UPDATE assets SET issue=?,title=NULL,keywords=NULL,category=NULL WHERE id=?').run(String(issue).slice(0,120),id)
    else{
      if(typeof title!=='string'||!/^([a-zA-Z])[a-zA-Z0-9 -]{1,69}$/.test(title)||!Number.isInteger(category)||category<1||category>21||
        typeof keywords!=='string'||keywords.length>3000||keywords.split(',').length>49||keywords.split(',').some(k=>!/^[a-zA-Z][a-zA-Z0-9 -]*$/.test(k.trim())))return fail('Invalid metadata')
      db().prepare("UPDATE assets SET title=?,category=?,keywords=?,issue='' WHERE id=?").run(title,category,keywords,id)
    }
    return Response.json({ok:true})
  }catch(e){console.error(e instanceof Error?e.name:'Batch error');return fail('Processing failed. Check file integrity, limits or local engine configuration.')}
}
