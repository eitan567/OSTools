import {execFileSync} from 'node:child_process'
import {cpSync,mkdirSync,appendFileSync,mkdtempSync,rmSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {tmpdir} from 'node:os'
import {resolve,join} from 'node:path'
const root=fileURLToPath(new URL('../',import.meta.url))
const env={...process.env}
if(env.MODEL_CACHE) env.MODEL_CACHE=resolve(env.MODEL_CACHE)
const build=mkdtempSync(join(tmpdir(),'ost-models-'))
try{
  cpSync(resolve(root,'backend/mobile'),resolve(build,'backend/mobile'),{recursive:true})
  execFileSync(process.execPath,[resolve(root,'build-mobile.mjs')],{cwd:build,env,stdio:'inherit'})
  mkdirSync('public',{recursive:true})
  for(const file of ['tf.js','coco.js','model','vision.js']) cpSync(resolve(build,'dist',file),'public/'+file,{recursive:true})
  appendFileSync('public/vision.js','\nwindow.OSTVision=Vision;\n')
}finally{rmSync(build,{recursive:true,force:true})}
