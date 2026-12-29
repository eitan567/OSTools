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
const proc=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p',String(port)],{env:{...process.env,OST_DATA:temp},stdio:'inherit'})
const url='http://127.0.0.1:'+port+'/api/batch'
const post=(data,name)=>fetch(url+(name?'?name='+name:''),{method:'POST',headers:{'x-ost':'local'},body:name?data:JSON.stringify(data)})
try{
 for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break}catch{}await new Promise(r=>setTimeout(r,150))}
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
 console.log('PASS: ZIP import, dedupe, validation, selection, matching CSV, local origin')
}finally{proc.kill();await once(proc,'exit');await rm(temp,{recursive:true,force:true})}
