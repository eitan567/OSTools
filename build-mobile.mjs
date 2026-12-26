import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const src = 'backend/mobile/';
const dest = 'dist/';
await mkdir(dest+'model', {recursive:true});
for (const name of ['empty.svg','vision.js']) await copyFile(src+name,dest+name);
const html = await readFile(src+'index.html','utf8');
if (!html.includes('data-api="local"')) throw Error('Missing server mode selector');
await writeFile(dest+'index.html',html.replace('data-api="local"','data-api="device"'));
const hashes =
{
  "coco.js": "8875b8c1bb57723990c9d6506226e0e51cd21b8b6943eb53201086096de52df5",
  "group1-shard1of5": "0e7af0f713e98521252321f7f84892c31cefccccec3ac64c84e5065b75ed5646",
  "group1-shard2of5": "74cc6cfc2c4510c9cd81b8ad4cebf6f6a8f305119bb365ce0eb96276da38519a",
  "group1-shard3of5": "50383033f893eae136392a403e8f70ade5efd90867df5695c4ca5ac640e14f38",
  "group1-shard4of5": "d856dc534c780068bbf6c666ce1516df2c8433d87578aa31fcdf197de7058cc2",
  "group1-shard5of5": "3d356f1fb6dfca6af78c56db34d9326706d0196e303f9de6b04f236ca79ed309",
  "model.json": "3770b2528339b1e3340cb74360e1e40401816b009779aeb8d0cce3a4353ea3a9",
  "tf.js": "300dfae273d20b4046f46a06d735688f03675a807561e9bcb5f664eb2f3d2831"
};
const scripts = {
  'tf.js':'https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js',
  'coco.js':'https://cdn.jsdelivr.net/npm/@tensorflow-models/coco-ssd@2.2.3/dist/coco-ssd.min.js'
};
await Promise.all(Object.entries(hashes).map(async ([name,hash])=>{
  const url = scripts[name] || 'https://storage.googleapis.com/tfjs-models/savedmodel/ssdlite_mobilenet_v2/'+name;
  const bytes = process.env.MODEL_CACHE ? await readFile(process.env.MODEL_CACHE+'/'+name) :
    await fetch(url,{signal:AbortSignal.timeout(90000)}).then(async r=>{
      if(!r.ok) throw Error(name+' '+r.status);
      return Buffer.from(await r.arrayBuffer());
    });
  if(createHash('sha256').update(bytes).digest('hex')!==hash) throw Error('Unexpected artifact: '+name);
  await writeFile(dest+(scripts[name]?'':'model/')+name,bytes);
}));
