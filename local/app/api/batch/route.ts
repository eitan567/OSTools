import {execFile} from 'node:child_process'
import {bridge} from '../../flow-bridge.mjs'
import {unassigned} from '../../provider-shelf.mjs'
import {ProductError,prepareProduct,mockupReferences,frameTone,sellerKit} from '../../products.mjs'
// DISABLED, kept on request: import {scenePrompt,findSurface} from '../../mockup-scenes.mjs'
import {mockupPrompt} from '../../mockup-prompts.mjs'
import {shops,finish,draft,categories,shopOverview} from '../../etsy.mjs'
import {startConnection,connectionStatus,stopWaiting,openBrowser} from '../../etsy-listener.mjs'
import {storeConnections} from '../../vault'
import {research,examples} from '../../research.mjs'
import {signIn} from '../../google-login.mjs'
import {uniqueNames} from '../../names'
import {authorized,account,manage,preferences} from '../../vault'
import {CsvError,importRows,destination,upload} from '../../transfer.mjs'
import { DatabaseSync } from 'node:sqlite'
import { createHash } from 'node:crypto'
import { mkdirSync,existsSync,readFileSync,readdirSync,writeFileSync,statSync } from 'node:fs'
import { resolve } from 'node:path'
import { Readable } from 'node:stream'
import {createImage,enlargeImage,scaleFactor} from '../../cloud.mjs'
import { mkdtemp,rm,writeFile } from 'node:fs/promises'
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
    const cols=conn.prepare('PRAGMA table_info(assets)').all()
    if(!cols.some(c=>c.name==='generatedAt'))conn.exec('ALTER TABLE assets ADD COLUMN generatedAt INTEGER')
    for(const col of ['original','releases','metadataSource','exportName','alpha','generated']){
      if(!cols.some(c=>c.name===col))conn.exec('ALTER TABLE assets ADD COLUMN '+col+' TEXT')
    }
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
const cutout=(id:string)=>resolve(home,id+'.alpha.png')
const thumb=(id:string)=>resolve(home,id+'.thumb.jpg')
const lookup=(id:string)=>db().prepare('SELECT * FROM assets WHERE id=?').get(id)
// Legacy rows have no generation timestamp. Preserve that distinction in the UI.
const legacyDates=new Map<string,number>()
function withCreationTime(row:Record<string,unknown>){
 if(!row.generated||row.generatedAt||typeof row.id!=='string')return row
 const id=row.id
 if(!legacyDates.has(id)){
  try{
   const stats=statSync(file(id))
   legacyDates.set(id,Math.round(stats.mtimeMs||stats.birthtimeMs))
  }catch{return row}
 }
 return {...row,fileTime:legacyDates.get(id)}
}
export async function GET(req:Request){
  if(!guard(req))return fail('Local access only',403)
  if(new URL(req.url).searchParams.has('session'))return account(req,db())
  if(!authorized(req))return fail('Sign in again.',401)
  const full=new URL(req.url).searchParams.get('full')
  if(full&&lookup(full)){
    if(lookup(full)?.alpha)return new Response(readFileSync(cutout(full)),{headers:{'Content-Type':'image/png','Cache-Control':'no-store'}})
    const scaled=resolve(home,full+'.scaled.jpg')
    return new Response(readFileSync(existsSync(scaled)?scaled:file(full)),{headers:{'Content-Type':'image/jpeg','Cache-Control':'no-store'}})
  }
  const mockup=new URL(req.url).searchParams.get('mockup')
  if(mockup){
    const path=/^[a-f0-9]{24}$/.test(mockup)?resolve(home,'mockups',mockup+'.img'):''
    if(!path||!existsSync(path))return fail('Unknown image',404)
    return new Response(new Uint8Array(await sharp(readFileSync(path),{limitInputPixels:100000000}).rotate().resize(1600,1600,{fit:'inside',withoutEnlargement:true}).jpeg({quality:88}).toBuffer()),{headers:{'Content-Type':'image/jpeg','Cache-Control':'no-store'}})
  }
  const id=new URL(req.url).searchParams.get('thumb')
  if(id){
    if(!lookup(id))return fail('Unknown image',404)
    return new Response(readFileSync(thumb(id)),{headers:{'Content-Type':'image/jpeg','Cache-Control':'no-store'}})
  }
  return Response.json(db().prepare('SELECT * FROM assets ORDER BY rowid DESC').all().map(withCreationTime),{headers:{'Cache-Control':'no-store'}})
}
async function ingest(bytes:Buffer,name:string,imported:string[],largeGeneration=false){
  if(!bytes.length||bytes.length>limit)throw Error('Input exceeds 45 MB or is empty')
  const id=createHash('sha256').update(bytes).digest('hex')
  if(lookup(id)){
    imported.push(id)
    db().prepare("UPDATE assets SET original=? WHERE id=? AND original IS NULL").run(name.split(/[\\/]/).pop()!,id)
    return false
  }
  const input=sharp(bytes,{limitInputPixels:100_000_000,failOn:'warning'})
  const meta=await input.metadata()
  if(!['png','jpeg','webp'].includes(meta.format)||Number(meta.pages)>1)
    throw Error('Unsupported format or animation')
  const alpha=meta.hasAlpha&&!(await input.clone().stats()).isOpaque
  if(alpha){
    const png=await input.clone().rotate().toColourspace('srgb').withIccProfile('srgb').png().toBuffer()
    if(png.length>limit)throw Error('Transparent output exceeds 45 MB')
    writeFileSync(cutout(id),png)
  }
  let {data,info}:{data:Buffer,info:{width:number,height:number}}=await input.flatten({background:'white'}).rotate().toColourspace('srgb').withIccProfile('srgb').jpeg({quality:96,chromaSubsampling:'4:4:4'}).toBuffer({resolveWithObject:true})
  if(data.length>limit&&largeGeneration&&meta.format==='jpeg'&&!meta.orientation&&meta.space==='srgb'){
    data=bytes
  }
  if(data.length>limit)throw Error('Output exceeds 45 MB')
  const small=await sharp(data).resize(640,640,{fit:'inside',withoutEnlargement:true}).jpeg({quality:90}).toBuffer()
  const label=name.split(/[\\/]/).pop()!.replace(/\.[^.]*$/,'').replace(/[^A-Za-z0-9]+/g,'_').slice(0,13)||'image'
  writeFileSync(file(id),data);writeFileSync(thumb(id),small)
  imported.push(id)
  return !!db().prepare('INSERT OR IGNORE INTO assets(id,name,width,height,original,alpha) VALUES(?,?,?,?,?,?)')
    .run(id,label+'_'+id.slice(0,12)+'.jpg',info.width,info.height,name.split(/[\\/]/).pop()!,alpha?'png':null).changes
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
async function upscale(id:string,target:number,env:NodeJS.ProcessEnv){
  const row=lookup(id)!
  const area=Number(row.width)*Number(row.height)
  if(area>=target*1e6)return Response.json({unchanged:true})
  if(existsSync(resolve(home,id+'.scaled.jpg')))return fail('Already enlarged. Reimport original in a new workspace for another target')
  const factor=scaleFactor(Number(row.width),Number(row.height),target)
  const temp=await mkdtemp(resolve(home,'job-'))
  try{
    const result=await enlargeImage(readFileSync(file(id)),factor,env)
    const image=sharp(result,{limitInputPixels:100e6})
    const m=await image.metadata()
    if(m.width!==Number(row.width)*factor||m.height!==Number(row.height)*factor)throw new CloudError('Unexpected image dimensions. Original preserved.')
    const {data,info}=await image.resize({width:Math.min(m.width,Math.ceil(Number(row.width)*Math.sqrt(target*1e6/area))+1)}).withIccProfile('srgb').jpeg({quality:96,chromaSubsampling:'4:4:4'}).toBuffer({resolveWithObject:true})
    if(data.length>limit||info.width*info.height<target*1e6)throw Error('Size check failed')
    await writeFile(resolve(temp,'ready.jpg'),data)
    const {rename}=await import('node:fs/promises')
    await rename(resolve(temp,'ready.jpg'),resolve(home,id+'.scaled.jpg'))
    db().prepare('UPDATE assets SET width=?,height=? WHERE id=?').run(info.width,info.height,id)
    return Response.json({ok:true})
  }finally{await rm(temp,{recursive:true,force:true})}
}
async function bundle(ids:string[],target:number,remote=false,env=process.env){
  const images:{name:string,source:string|Buffer}[]=[]
  let csv='Filename,Title,Keywords,Category,Releases\r\n'
  const names=new Set()
  for(const id of new Set(ids)){
    const row=lookup(id)
    if(row?.exportName)row.name=row.exportName
    if(row?.alpha||!row?.title||!row.keywords||!row.category||row.issue||Number(row.width)*Number(row.height)<target*1e6||names.has(row.name))return fail('Selection contains a blocked or duplicate image')
    names.add(row.name)
    const line=[row.name,row.title,row.keywords,row.category,row.releases||''].map(x=>'"'+String(x).replaceAll('"','""')+'"').join(',')+'\r\n'
    csv+=line
    const scaled=resolve(home,id+'.scaled.jpg')
    images.push({source:existsSync(scaled)?scaled:file(id),name:String(row.name)})
  }
  const files=[...images,{source:Buffer.from(csv),name:'Metadata-1.csv'}]
  if(remote){
    try{return Response.json(await upload(files,env))}
    catch{return fail('SFTP failed. Check host fingerprint, credentials and folder permissions. Partial uploads may remain.',502)}
  }
  const zip=new yazl.ZipFile()
  for(const {source,name} of files){
    if(typeof source==='string')zip.addFile(source,name,{compress:false})
    else zip.addBuffer(source,name)
  }
  zip.end()
  return new Response(Readable.toWeb(zip.outputStream as Readable) as ReadableStream,{headers:{'Content-Type':'application/zip','Content-Disposition':'attachment; filename="OSTools.zip"'}})
}
export async function POST(req:Request){
  if(process.env.OST_DESKTOP&&new URL(req.url).searchParams.has('flowBridge')&&/^127\.0\.0\.1:\d+$/.test(req.headers.get('host')||''))return bridge.extension(req)
  if(!guard(req)||req.headers.get('x-ost')!=='local')return fail('Local access only',403)
  try{
    if(new URL(req.url).searchParams.has('session')){
      const response=await manage(req,db())
      if(!authorized(req))bridge.reset()
      return response
    }
    if(!authorized(req))return fail('Sign in again.',401)
    const env={...process.env,...preferences(db())}
    const includeIds=new URL(req.url).searchParams.has("includeIds")
    const name=new URL(req.url).searchParams.get('name')
    if(new URL(req.url).searchParams.has('csv')){
      const length=Number(req.headers.get('content-length'))
      if(!length||length>50e6)return fail('CSV batch limit is 50 MB')
      try{
        const sheets=(await req.formData()).getAll('csv')
        const inputs=await Promise.all(sheets.map(async f=>{
          if(typeof f==='string'||!f.name.toLowerCase().endsWith('.csv'))throw Error()
          return Buffer.from(await f.arrayBuffer())
        }))
        return Response.json(importRows(db(),inputs,includeIds))
      }catch(error){return fail(error instanceof CsvError?error.message:'Check CSV columns, format and 5000 row limit. No metadata changed.')}
    }
    if(new URL(req.url).searchParams.has('flowResult')){
      if(!process.env.OST_DESKTOP||!roleEnabled('Flow','image',env)||unassigned(env,'image'))return fail('Flow unavailable')
      const length=Number(req.headers.get('content-length'))
      if(!length||length>limit)return fail('Maximum image size is 45 MB',413)
      return await generated(await req.arrayBuffer().then(b=>Buffer.from(b)),false)
    }
    if(name){
      const max=/\.zip$/i.test(name)?512e6:limit
      if(!Number(req.headers.get('content-length'))||Number(req.headers.get('content-length'))>max)return fail('File exceeds size limit',413)
      const bytes=Buffer.from(await req.arrayBuffer())
      const imported:string[]=[]
      let added=0,duplicates=0;const errors:string[]=[]
      const accept=async(b:Buffer,n:string)=>{try{if(await ingest(b,n,imported))added++;else duplicates++}catch{errors.push(n)}}
      if(/\.zip$/i.test(name))await archive(bytes,accept);else await accept(bytes,name)
      return Response.json({added,duplicates,errors,...(includeIds?{imported}:{})})
    }
    const {action,role,product,shopId,callback,query,topic,plan,prompt,ratio,resolution,id,ids,changes,field,value,previous,title,category,keywords,issue,target=4,provider,model,size=1024,destination:confirmed}=await req.json()
    if(!Number.isInteger(target)||target<4||target>100)return fail('Invalid target')
    if((action==='plan'||action==='research'||action==='listingText')&&unassigned(env,'plan')||(action==='createImage'||action==='openFlow'||action==='productMockup')&&unassigned(env,'image')||['cloud','suggest'].includes(action)&&(unassigned(env,'vision')||unassigned(env,'metadata')))return fail('Assign a model to this task first.')
    if(action==='flowControl'){
      if(!process.env.OST_DESKTOP)return fail('Desktop required')
      if(role==='start'&&(!roleEnabled('Flow','image',env)||unassigned(env,'image')))return fail('Flow unavailable')
      return bridge.control(role,id,prompt,(req.headers.get('host')||'').split(':')[1])
    }
    if(action==='openFlow'){
      if(!process.env.OST_DESKTOP||!roleEnabled('Flow','image',env))return fail('Flow unavailable')
      const url='https://flow.google.com/'
      const win=process.platform==='win32'
      await new Promise<void>((ok,no)=>execFile(win?resolve(process.env.SystemRoot||'C:/Windows','System32','rundll32.exe'):process.platform==='darwin'?'open':'xdg-open',win?['url.dll,FileProtocolHandler',url]:[url],{windowsHide:true,timeout:15000},err=>err?no(err):ok()))
      return Response.json({ok:true})
    }
    if(action==='cliLogin'||action==='cliCheck'||action==='cliProbe'){
      if(!process.env.OST_DESKTOP||!cliWriters.includes(provider)||disabledIds(env).includes(provider))return fail('Unavailable CLI')
      const {cliLogin,cliStatus,cliRun,agyAccount,cliCatalog}=await import('../../cli.mjs')
      try{
        if(action==='cliLogin'){await cliLogin(provider);return Response.json({status:'started'})}
        if(action==='cliCheck'){
          const status=await cliStatus(provider)
          if(provider==='Antigravity CLI'&&status==='signedIn')return Response.json({status,...await agyAccount()})
          if(provider==='Gemini CLI'&&status==='installed'){
            if(!env.GEMINI_API_KEY)return Response.json({status:'needsKey'})
            const task=roleEnabled(provider,'plan',env)?'plan':'metadata'
            const models=await modelCatalog(provider,env,fetch,task).catch(()=>[])
            return Response.json({status:'keySaved',models})
          }
          if(status==='signedIn'||status==='installed'){
            const catalog=await cliCatalog(provider).catch(()=>({models:[]}))
            return Response.json({status,...catalog})
          }
          return Response.json({status})
        }
        if(role==='vision'||role==='metadata'){
          const expected=['red','blue','green','yellow'][Math.floor(Math.random()*4)]
          const sample=role==='vision'?await sharp({create:{width:128,height:128,channels:3,background:expected}}).jpeg().toBuffer():null
          const result=await generate(provider,model||'CLI default',sample,env,fetch,sample?'check':'',sample?'':'A red apple on a plain white background.')
          return Response.json({status:(sample?'color' in result&&result.color===expected:'title' in result&&result.title&&result.keywords)?'verified':'unexpected'})
        }
        if(!roleEnabled(provider,'plan',env))return fail('Prompt permission required')
        const answer=await cliRun(provider,'Return exactly this JSON and nothing else: {"result":"OST_OK"}. Do not use any tools.',model||'',env)
        return Response.json({status:/"result"\s*:\s*"OST_OK"/.test(answer)?'verified':'unexpected'})
      }catch{return fail('CLI request failed. Check installation, login and model.',400)}
    }
    if(action==='cliStatus'){
      const {availableWriters}=await import('../../cli.mjs')
      return Response.json(process.env.OST_DESKTOP?availableWriters():[])
    }
    if(action==='catalog'&&typeof provider==='string')return Response.json(await modelCatalog(provider,env,fetch,role))
    if(action==='shopOverview')return Response.json(await shopOverview(env,shopId))
    if(action==='shops')return Response.json(shops(env).map(({id,name,currency}:{id:string,name:string,currency:string})=>({id,name,currency})))
    const saveShop=(shop:any)=>{
      if(!authorized(req)||preferences(db()).ETSY_KEY!==env.ETSY_KEY)throw new ProductError('Reconnect after signing in.')
      storeConnections(db(),list=>[...list.filter(s=>s.id!==shop.id),shop])
    }
    if(action==='connectEtsy'){
      const started=await startConnection(env,saveShop)
      openBrowser(started.url)
      return Response.json(started)
    }
    if(action==='etsyCategories')return Response.json(await categories(env))
    if(action==='etsyStatus')return Response.json(connectionStatus())
    if(action==='etsyCancel'){stopWaiting();return Response.json({ok:true})}
    if(action==='finishEtsy'){
      const shop=await finish(env,callback)
      saveShop(shop)
      return Response.json({name:shop.name})
    }
    if(action==='removeShop'){
      storeConnections(db(),list=>list.filter(s=>s.id!==shopId))
      return Response.json({ok:true})
    }
    // DISABLED, kept on request: the empty scene request used with mockup-scenes.mjs.
    // if(action==='productScene'){
    //   const row=typeof id==='string'&&lookup(id)
    //   if(!row)throw new ProductError('Unknown product image.')
    //   const bytes=await createImage(provider,model,scenePrompt(product?.type,product?.place,Number(row.width),Number(row.height)),'4:3','2K',env)
    //   // Keep every paid result, including one that cannot be used.
    //   const name=createHash('sha256').update(bytes).digest('hex').slice(0,24)
    //   mkdirSync(resolve(home,'mockup-scenes'),{recursive:true})
    //   await writeFile(resolve(home,'mockup-scenes',name+'.img'),bytes)
    //   const {data,info}=await sharp(bytes,{limitInputPixels:100000000}).rotate().flatten({background:'white'}).toColourspace('srgb').removeAlpha().raw().toBuffer({resolveWithObject:true})
    //   await findSurface(data,info.width,info.height)
    //   return Response.json({sceneId:name})
    // }
    if(action==='hideMockup'){
      const note=/^[a-f0-9]{24}$/.test(id||'')?resolve(home,'mockups',id+'.json'):''
      if(!note||!existsSync(note))return fail('Unknown image',404)
      await writeFile(note,JSON.stringify({...JSON.parse(readFileSync(note,'utf8')),hidden:true}))
      return Response.json({ok:true})
    }
    if(action==='productMockups'){
      const dir=resolve(home,'mockups')
      const pack=new Set(Array.isArray(ids)?ids:[])
      const found=(existsSync(dir)?readdirSync(dir):[]).filter(f=>/^[a-f0-9]{24}\.json$/.test(f)).flatMap(f=>{
        try{
          const note=JSON.parse(readFileSync(resolve(dir,f),'utf8'))
          return !note.hidden&&note.type===product?.type&&note.ids.every((key:string)=>pack.has(key))?[{...note,mockupId:f.slice(0,24)}]:[]
        }catch{return []}
      })
      return Response.json(found.sort((a,b)=>a.time-b.time))
    }
    if(['productMockup','productPreview','productKit','etsyDraft'].includes(action)){
      if(!Array.isArray(ids)||!ids.length||ids.length>100||new Set(ids).size!==ids.length)return fail('Select 1–100 distinct items')
      const items=ids.map((key:string)=>{
        const row=typeof key==='string'&&lookup(key)
        if(!row)throw new ProductError('Unknown product image.')
        const scaled=resolve(home,key+'.scaled.jpg')
        return {...row,generated:row.generated,path:row.alpha?cutout(key):existsSync(scaled)?scaled:file(key)}
      })
      if(action==='productMockup'){
        const shot=product?.shot
        const wanted=Array.isArray(shot?.ids)?shot.ids.map((key:string)=>items.find((x:any)=>x.id===key)):[]
        if(!wanted.length||wanted.includes(undefined)||new Set(shot.ids).size!==wanted.length)throw new ProductError('Check the mockup settings.')
        const references=await mockupReferences(wanted,product)
        const tone=shot.tone==='Auto'?await frameTone(items):shot.tone
        const text=mockupPrompt(product.type,shot,references.map(r=>r.shape),tone)
        const bytes=await createImage(provider,model,text,'4:3','2K',env,fetch,references.map(r=>r.bytes))
        // Keep every result, because it may have been paid for. The note beside it lets the product find it again.
        const name=createHash('sha256').update(bytes).update(String(Date.now())).digest('hex').slice(0,24)
        mkdirSync(resolve(home,'mockups'),{recursive:true})
        await writeFile(resolve(home,'mockups',name+'.img'),bytes)
        await writeFile(resolve(home,'mockups',name+'.json'),JSON.stringify({type:product.type,ids:shot.ids,place:shot.place,frame:shot.frame,angle:shot.angle,tone:shot.tone,mat:shot.mat,time:Date.now()}))
        return Response.json({mockupId:name})
      }
      if(items.some(i=>i.generated)&&!product?.ai)throw new ProductError('Include the AI disclosure for generated products.')
      const made=product?.scene==='AI mockup'&&action!=='productPreview'&&Array.isArray(product.mockupIds)?product.mockupIds.map((key:string)=>{
        const path=/^[a-f0-9]{24}$/.test(key)?resolve(home,'mockups',key+'.img'):''
        if(!path||!existsSync(path))throw new ProductError('Create a realistic mockup first.')
        return readFileSync(path)
      }):[]
      const pack=await prepareProduct(items,product,action==='productPreview',made)
      if('similar' in pack)return Response.json({image:pack.covers[0]?.toString('base64')||'',pairs:pack.similar,native:pack.native})
      if(action==='productKit')return new Response(new Uint8Array(await sellerKit(pack)),{headers:{'Content-Type':'application/zip','Content-Disposition':'attachment; filename="Etsy-Product.zip"'}})
      const shop=shops(env).find((s:any)=>s.id===shopId)
      if(!authorized(req)||!shop||product.confirmId!==shop.id)return fail('Confirm a destination shop first.')
      return Response.json(await draft(env,shop,product,pack,saveShop))
    }
    if((action==='research'||action==='googleLogin')&&disabledIds(env).includes(action==='googleLogin'?'Vertex':provider))return fail('Connector disabled in AI models.')
    if(action==='research'&&!roleEnabled(provider,'plan',env))return fail('Research requires prompt permission.')
    if(action==='research')return Response.json(await research(provider,model,topic,env,fetch,confirmed==='market'))
    if(action==='examples')return Response.json(await examples(query,env))
    if(action==='plan'){
      if(!plan||typeof plan!=='object')return fail('Missing preferences')
      return Response.json(await generate(provider,model,plan,env,fetch,'plan'))
    }
    if(action==='listingText'){
      const names=(Array.isArray(ids)?ids.slice(0,20):[]).map((key:string)=>lookup(key)).filter(Boolean)
      if(!names.length)return fail('Select 1–100 distinct items')
      const text=(v:unknown,max:number)=>typeof v==='string'?v.slice(0,max):''
      return Response.json(await generate(provider,model,{product:text(product?.type,40),title:text(product?.title,140),tags:text(product?.tags,300),designs:names.map((r:any)=>({title:text(r.title,140),keywords:text(r.keywords,300)}))},env,fetch,'listing'))
    }
    if(action==='createImage'){
      const bytes=await createImage(provider,model,prompt,ratio,resolution,env)
      return await generated(bytes,resolution==='8K')
    }
    async function generated(bytes:Buffer,large:boolean){
      const imported:string[]=[]
      const original='generated-'+createHash('sha256').update(bytes).digest('hex').slice(0,12)+'.jpg'
      const added=await ingest(bytes,original,imported,large)
      if(added)db().prepare("UPDATE assets SET generated='ai', generatedAt=? WHERE id=?").run(Date.now(),imported[0])
      return Response.json({row:lookup(imported[0]),added})
    }
    if(action==='rename'){
      if(!Array.isArray(changes)||!changes.length||changes.length>5000)return fail('Select up to 5000 files')
      const library=db().prepare('SELECT id,name,original,exportName FROM assets').all() as unknown as import('../../names').AssetName[]
      const byId=new Map(library.map(r=>[r.id,r]))
      const seen=new Set()
      for(const change of changes){
        const row=byId.get(change?.id)
        if(!row||seen.has(row.id)||typeof change.text!=='string'||change.text.length>512)return fail('Invalid filename selection')
        if((row.exportName||row.name)!==change.previous)return fail('Names changed. Reload before renaming.',409)
        seen.add(row.id)
      }
      const names=uniqueNames(library,changes)
      if(names.some((name,i)=>!name||name!==changes[i].expected))return fail('Check the proposed filenames and try again.',409)
      const update=db().prepare('UPDATE assets SET exportName=? WHERE id=?')
      db().exec('BEGIN IMMEDIATE')
      try{
        names.forEach((name,i)=>update.run(name,changes[i].id))
        db().exec('COMMIT')
      }catch(e){db().exec('ROLLBACK');throw e}
      return Response.json({renamed:names.length})
    }
    if(action==='googleLogin'){
      const saved=preferences(db())
      if(saved.provider!=='Vertex'||saved.vertexAuth!=='Google account')return fail('Choose Google account for Vertex AI.')
      try{await signIn();return Response.json({ok:true})}
      catch(e){return fail(e instanceof Error?e.message:'Google sign-in failed',422)}
    }
    if(action==='checkModel'){
      const saved=preferences(db())
      if(!saved.provider||!saved.model?.trim())return fail('Save a provider and model ID first.')
      const colors=['red','blue','green','yellow']
      const expected=colors[Math.floor(Math.random()*colors.length)]
      const sample=await sharp({create:{width:128,height:128,channels:3,background:expected}}).jpeg().toBuffer()
      try{
        const result=await generate(saved.provider,saved.model.trim(),sample,env,fetch,'check')
        if(!('color' in result)||result.color!==expected)return fail('Model responded but did not identify the test color.',422)
        return Response.json({provider:saved.provider,model:saved.model,checkedAt:Date.now()})
      }catch(error){
        return fail(error instanceof CloudError?error.message:'Vision test failed.',422)
      }
    }
    if(action==='destination')return destination(env)?Response.json({destination:destination(env)}):fail('Open Settings to configure SFTP.')
    if(action==='sftp'&&Array.isArray(ids)&&ids.length&&ids.length<=5000){
      if(!destination(env)||destination(env)!==confirmed)return fail('Confirm SFTP destination')
      return await bundle(ids,target,true,env)
    }
    if(action==='export'&&Array.isArray(ids)&&ids.length&&ids.length<=5000)return bundle(ids,target)
    if(typeof id!=='string'||!lookup(id))return fail('Unknown item')
    if(action==='upscale'&&lookup(id)?.alpha)return fail('Transparent product assets cannot use the JPEG upscale path.')
    if(action==='upscale')return await upscale(id,target,env)
    if(action==='suggest'||action==='edit'){
      if(field!=='title'&&field!=='keywords'&&field!=='category'&&!(action==='suggest'&&field==='filename'))return fail('Unknown metadata field')
      if(action==='edit'){
        const next=typeof value==='string'?value.trim():value
        if(field==='category'){
          if(!Number.isInteger(next)||next<1||next>21)return fail('Choose a category.')
        }else{
          if(typeof next!=='string'||!next||next.length>3000||/^[=+@-]|[\r\n\0]/.test(next))return fail('Enter a single line of text without a formula prefix.')
          if(field==='keywords'&&(next.split(',').length>49||next.split(',').some(k=>!k.trim())))return fail('Use up to 49 keywords separated by commas, with no empty entries.')
        }
        const updated=db().prepare("UPDATE assets SET "+field+"=?, metadataSource=CASE WHEN metadataSource='csv' THEN 'csv' ELSE 'manual' END WHERE id=? AND "+field+" IS ?").run(next,id,previous??null)
        if(!updated.changes)return fail('This field changed. Reload before editing.',409)
        return Response.json(lookup(id))
      }
    }
    if(action!=='suggest'&&lookup(id)?.metadataSource==='csv')return fail('CSV metadata is protected')
    if(action==='cloud'||action==='suggest'){
      if(![640,1024,1536].includes(size))return fail('Invalid analysis size')
      try{
        const snapshot=lookup(id)!
        const before=[snapshot.title,snapshot.category,snapshot.keywords,snapshot.metadataSource]
        if(action==='cloud'&&previous&&JSON.stringify(previous)!==JSON.stringify(before))return fail('Metadata changed while waiting. Review the image before analyzing again.',409)
        const preview=await sharp(file(id)).resize(size,size,{fit:'inside',withoutEnlargement:true}).jpeg({quality:85}).toBuffer()
        const meta=await analyzeAsset(provider,model,preview,env,fetch,action==='suggest'?field:'')
        if(!('title' in meta)||typeof meta.title!=='string'||typeof meta.category!=='number'||typeof meta.keywords!=='string')return fail('Invalid metadata')
        if(action==='suggest')return Response.json({value:meta[field as keyof typeof meta]})
        const saved=db().prepare("UPDATE assets SET title=?,category=?,keywords=?,issue='',metadataSource='cloud' WHERE id=? AND title IS ? AND category IS ? AND keywords IS ? AND metadataSource IS ?").run(meta.title,meta.category,meta.keywords,id,...before)
        if(!saved.changes)return fail('Metadata was edited during analysis. Your edits were preserved.',409)
        return Response.json({ok:true})
      }catch(error){
        if(error instanceof CloudError)return fail(error.message,422)
        throw error
      }
    }
    if(action!=='analyze')return fail('Invalid action')
    if(issue)db().prepare('UPDATE assets SET issue=?,title=NULL,keywords=NULL,category=NULL WHERE id=?').run(String(issue).slice(0,120),id)
    else{
      if(typeof title!=='string'||!/^([a-zA-Z])[a-zA-Z0-9 -]{1,69}$/.test(title)||!Number.isInteger(category)||category<1||category>21||
        typeof keywords!=='string'||keywords.length>3000||keywords.split(',').length>49||keywords.split(',').some(k=>!/^[a-zA-Z][a-zA-Z0-9 -]*$/.test(k.trim())))return fail('Invalid metadata')
      db().prepare("UPDATE assets SET title=?,category=?,keywords=?,issue='' WHERE id=?").run(title,category,keywords,id)
    }
    return Response.json({ok:true})
  }catch(e){if(e instanceof CloudError||e instanceof ProductError)return fail(e.message,422);console.error(e instanceof Error?e.name:'Batch error');return fail('Processing failed. Check file integrity and size limits.')}
}
import {roleEnabled,disabledIds,cliWriters} from '../../connectors/index.mjs'
import {generate,CloudError,modelCatalog} from '../../cloud.mjs'

import {analyzeAsset} from '../../cloud.mjs'
