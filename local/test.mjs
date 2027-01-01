import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {once} from 'node:events'
import {buffer} from 'node:stream/consumers'
import sharp from 'sharp'
import yazl from 'yazl'
import yauzl from 'yauzl'
import net from 'node:net'
const temp=await mkdtemp(join(tmpdir(),'ostools-'))
const portServer=net.createServer().listen(0,'127.0.0.1')
await once(portServer,'listening')
const port=portServer.address().port
portServer.close()
const proc=spawn(process.execPath,['--import','./studio.fixture.mjs','node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p',String(port)],{env:{...process.env,OST_DATA:temp},stdio:'inherit'})
const url='http://127.0.0.1:'+port+'/api/batch'
let cookie=''
const fetch=(path,options={})=>globalThis.fetch(path,{...options,headers:{...options.headers,cookie}})
const account=(action,settings={},password='workspace-test')=>fetch(url+'?session',{method:'POST',headers:{'x-ost':'local'},body:JSON.stringify({action,password,settings})})
const post=(data,name)=>fetch(url+(name?'?name='+name:''),{method:'POST',headers:{'x-ost':'local'},body:name?data:JSON.stringify(data)})
try{
 for(let i=0;i<80;i++){try{if((await fetch(url+'?session')).ok)break}catch{}await new Promise(r=>setTimeout(r,150))}
 assert.equal((await fetch(url)).status,401)
 cookie=(await account('create')).headers.get('set-cookie').split(';')[0]
 const saved=await (await account('save',{model:'vision-test',OPENAI_API_KEY:'hidden-test-value'})).json()
 assert.ok(!JSON.stringify(saved).includes('hidden-test-value'))
 await account('logout')
 assert.equal((await fetch(url+'?thumb=1')).status,401)
 assert.equal((await account('login',{},'incorrect-password')).status,401)
 cookie=(await account('login')).headers.get('set-cookie').split(';')[0]
 assert.equal((await (await fetch(url+'?session')).json()).settings.model,'vision-test')
 const zip=new yazl.ZipFile()
 for(const [name,size] of [['a/test.jpg',2100],['b/test.jpg',500],['duplicate.jpg',2100]])
  zip.addBuffer(await sharp({create:{width:size,height:size,channels:3,background:'blue'}}).jpeg().toBuffer(),name)
 zip.addBuffer(Buffer.from('bad'),'invalid.jpeg');zip.end()
 const imported=await post(await buffer(zip.outputStream),'batch.zip')
 assert.deepEqual(await imported.json(),{added:2,duplicates:1,errors:['invalid.jpeg']})
 const rows=await (await fetch(url)).json()
 assert.equal(rows.length,2)
 const ids=rows.map(r=>r.id)
 assert.equal((await post({action:'export',ids})).status,400)
 for(const id of ids){
   assert.equal((await post({action:'analyze',id,title:'=bad',category:1,keywords:'dog'})).status,400)
   assert.ok((await post({action:'analyze',id,title:'Blue test image',category:8,keywords:'blue, color, test, square, sample'})).ok)
 }
 assert.equal((await post({action:'export',ids})).status,400)
 const row=rows.find(r=>r.width===2100)
 const response=await post({action:'export',ids:[row.id]})
 assert.ok(response.ok)
 const bytes=Buffer.from(await response.arrayBuffer())
 const archive=await new Promise((ok,no)=>yauzl.fromBuffer(bytes,{lazyEntries:true},(e,z)=>e?no(e):ok(z)))
 const files={}
 await new Promise((ok,no)=>{
   archive.on('error',no).on('end',ok).on('entry',e=>archive.openReadStream(e,async(err,s)=>{
     if(err)return no(err)
     files[e.fileName]=await buffer(s);archive.readEntry()
   }))
   archive.readEntry()
 })
 assert.equal(Object.keys(files).length,2)
 assert.ok(files['Metadata-1.csv'].toString().includes(row.name))
 assert.equal((await sharp(files[row.name]).metadata()).width,2100)
 assert.equal((await fetch(url,{headers:{origin:'https://example.org'}})).status,403)
 const sheets=async (...records)=>{
   const form=new FormData()
   records.forEach((line,i)=>form.append('csv',new Blob(['Filename,Title,Keywords,Category,Releases\r\n'+line]),i+'.csv'))
   return fetch(url+'?csv=1',{method:'POST',headers:{'x-ost':'local'},body:form})
 }
 const first=row.name+',Sky,"blue, sky",11,Release1'
 const second=rows.find(r=>r.id!==row.id).name+',Water,"lake, water",11,'
 assert.equal((await sheets(first,first.replace('Sky','Tree'))).status,400)
 assert.ok((await (await fetch(url)).json()).every(r=>r.title==='Blue test image'))
 assert.deepEqual(await (await sheets(first,second,first)).json(),{matched:2})
 assert.equal((await post({action:'cloud',id:row.id})).status,400)
 assert.ok((await (await fetch(url)).json()).every(r=>r.metadataSource==='csv'))
 const extra=await sharp({create:{width:2100,height:2100,channels:3,background:'green'}}).jpeg().toBuffer()
 await post(extra,'park.jpg')
 const park=(await (await fetch(url)).json()).find(r=>r.original==='park.jpg')
 assert.deepEqual(await (await sheets(first,'park.jpg,Green park,"trees, grass",11,')).json(),{matched:2})
 const edit=(field,previous,value)=>post({action:'edit',id:park.id,field,previous,value})
 assert.equal((await edit('category',11,22)).status,400)
 assert.equal((await edit('title','Green park','=formula')).status,400)
 assert.equal((await edit('category',11,14)).status,200)
 assert.equal((await edit('category',11,12)).status,409)
 const changed=await (await edit('keywords','trees, grass','trees, meadow')).json()
 assert.equal(changed.category,14)
 assert.equal(changed.title,'Green park')
 assert.equal(changed.metadataSource,'csv')
 assert.equal((await post({action:'cloud',id:park.id})).status,400)
 const renames=[row,park].map((item,i)=>({id:item.id,previous:item.name,text:'Green field',expected:i?'green-field-2.jpg':'green-field.jpg'}))
 assert.equal((await post({action:'rename',changes:renames})).status,200)
 assert.equal((await post({action:'rename',changes:renames})).status,409)
 assert.deepEqual(await (await sheets('park.jpg,Green park,"trees, meadow",14,')).json(),{matched:1})
 assert.deepEqual(await (await sheets('green-field-2.jpg,Green park,"trees, meadow",14,')).json(),{matched:1})
 const merged=await post({action:'export',ids:[row.id,park.id]})
 const contents=Buffer.from(await merged.arrayBuffer())
 const zip2=await new Promise((ok,no)=>yauzl.fromBuffer(contents,{lazyEntries:true},(e,z)=>e?no(e):ok(z)))
 const csv=[]
 const jpegNames=[]
 await new Promise((ok,no)=>{
   zip2.on('error',no).on('end',ok).on('entry',entry=>{
     if(!entry.fileName.endsWith('.csv')){jpegNames.push(entry.fileName);return zip2.readEntry()}
     zip2.openReadStream(entry,(err,stream)=>{
       if(err)return no(err)
       buffer(stream).then(bytes=>{csv.push(bytes.toString());zip2.readEntry()},no)
     })
   })
   zip2.readEntry()
 })
 assert.equal(csv.length,1)
 assert.ok(csv[0].includes('"Green park","trees, meadow","14"'))
 assert.equal(csv[0].trim().split('\r\n').length,3)
 assert.deepEqual(jpegNames.sort(),['green-field-2.jpg','green-field.jpg'])
 assert.ok(jpegNames.every(name=>csv[0].includes('"'+name+'"'))&&csv[0].includes('Release1')&&csv[0].includes('Green park'))
 console.log('PASS: multiple CSVs, duplicates, rollback, CSV-only protection')
 console.log('PASS: ZIP import, dedupe, validation, selection, matching CSV, local origin')
 const config={provider:'Gemini',model:'test-model',GEMINI_API_KEY:'mock',GOOGLE_CLOUD_PROJECT:'demo',GOOGLE_CLOUD_LOCATION:'global',vertexAuth:'OAuth token',VERTEX_ACCESS_TOKEN:'mock',studioDefaults:JSON.stringify({generator:'Auto'})}
 assert.equal((await account('save',config)).status,200)
 const plan=await post({action:'plan',provider:'Gemini',model:'test-model',plan:{ideas:1,variants:1,ratio:'1:1'}})
 assert.equal(plan.status,200)
 const prompt=(await plan.json()).prompts[0].text
 const created=await post({action:'createImage',prompt,ratio:'1:1',resolution:'1K'})
 assert.equal(created.status,200)
 const {row:asset}=await created.json()
 assert.equal(asset.width,1000)
 assert.equal((await post({action:'cloud',id:asset.id,provider:'Gemini',model:'test-model'})).status,200)
 assert.equal((await post({action:'upscale',id:asset.id,target:4})).status,200)
 const full=await fetch(url+'?full='+asset.id)
 assert.equal((await sharp(Buffer.from(await full.arrayBuffer())).metadata()).width,2000)
 const result=await post({action:'export',ids:[asset.id],target:4})
 assert.equal(result.status,200)
 assert.equal(result.headers.get('content-type'),'application/zip')
 console.log('PASS: mock plan → create → metadata → Vertex upscale → full preview → export')
 const product={type:'Clip art',scene:'Frame',title:'Blue'}
 assert.deepEqual(await (await post({action:'shops'})).json(),[])
 const png=await sharp({create:{width:220,height:230,channels:4,background:{r:10,g:30,b:255,alpha:0.5}}}).png().toBuffer()
 assert.equal((await post(png,'cutout.png')).status,200)
 const transparent=(await (await fetch(url)).json()).find(r=>r.original==='cutout.png')
 assert.equal(transparent.alpha,'png')
 const idsForKit=[transparent.id]
 assert.equal((await fetch(url+'?full='+transparent.id)).headers.get('content-type'),'image/png')
 assert.equal((await post({action:'productPreview',ids:idsForKit,product})).status,200)
 const kit=await post({action:'productKit',ids:idsForKit,product})
 assert.equal(kit.status,200)
 assert(Buffer.from(await kit.arrayBuffer()).includes('001-cutout.png'))
 assert(!(await post({action:'productKit',ids:[asset.id],product:{...product,type:'Image set'}})).ok)
 const wall={type:'Wall art',scene:'AI mockup',title:'Wall',ai:true}
 const shot={ids:[asset.id],place:'Kitchen',frame:'Canvas',angle:'Close-up',tone:'Auto'}
 const make=(extra={})=>post({action:'productMockup',ids:[asset.id],provider:'Gemini',model:'gemini-nano-banana-3',product:{...wall,shot:{...shot,...extra}}})
 assert(!(await post({action:'productKit',ids:[asset.id],product:wall})).ok)
 assert(!(await make({ids:['other']})).ok)
 assert(!(await make({place:'Garage'})).ok)
 const drawn=await make()
 assert.equal(drawn.status,200)
 const {mockupId}=await drawn.json()
 assert.equal((await sharp(Buffer.from(await (await fetch(url+'?mockup='+mockupId)).arrayBuffer())).metadata()).width,1152)
 assert.equal((await fetch(url+'?mockup=../batch')).status,404)
 const mockupsFor=async type=>(await (await post({action:'productMockups',ids:[asset.id],product:{type}})).json()).map(m=>m.mockupId+m.place)
 assert.deepEqual(await mockupsFor('Wall art'),[mockupId+'Kitchen'])
 assert.deepEqual(await mockupsFor('Image set'),[])
 const wallKit=await post({action:'productKit',ids:[asset.id],product:{...wall,mockupIds:[mockupId,mockupId]}})
 assert.equal(wallKit.status,200)
 assert(Buffer.from(await wallKit.arrayBuffer()).includes('Listing/mockup-02.jpg'))
 assert(!(await post({action:'productKit',ids:[asset.id],product:{...wall,mockupIds:['../batch']}})).ok)
 assert.equal((await post({action:'hideMockup',id:mockupId})).status,200)
 assert.deepEqual(await mockupsFor('Wall art'),[])
 console.log('PASS generated product mockup')
 console.log('PASS Etsy routes, transparency and disclosure')
}finally{proc.kill();await once(proc,'exit');await rm(temp,{recursive:true,force:true})}
