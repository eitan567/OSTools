// Preloaded only by the isolated Next.js test process.
import sharp from 'sharp'
const original=globalThis.fetch
globalThis.fetch=async (input,init)=>{
 const url=String(input?.url||input)
 if(url.startsWith('http://127.0.0.1:'))return original(input,init)
 if(!url.startsWith('https://generativelanguage.googleapis.com/')&&!url.startsWith('https://us-central1-aiplatform.googleapis.com/'))throw Error('External request blocked in tests')
 const body=JSON.parse(init.body)
 const jpeg=width=>sharp({create:{width,height:width,channels:3,background:'#f09f33'}}).jpeg().toBuffer()
 if(url.endsWith(':predict'))return Response.json({predictions:[{bytesBase64Encoded:(await jpeg(2000)).toString('base64')}]})
 if(body.generationConfig.imageConfig&&body.contents[0].parts[0].text.includes('pure magenta')){
  const scene=await sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1200"><rect width="1600" height="1200" fill="#d8d0c4"/><path d="M580 180L1010 210L1000 760L590 790Z" fill="#f0f" stroke="#96683c" stroke-width="24"/></svg>')).jpeg().toBuffer()
  return Response.json({candidates:[{content:{parts:[{inlineData:{mimeType:'image/jpeg',data:scene.toString('base64')}}]}}]})
 }
 const part=body.generationConfig.imageConfig?{inlineData:{mimeType:'image/jpeg',data:(await jpeg(1000)).toString('base64')}}:{text:JSON.stringify(body.contents[0].parts.length===1?{ideas:[{topic:'Sunset',reason:'Poster',prompts:['Mountain sunset']}]}:{title:'Mountain sunset',category:11,keywords:['mountains','sunset']})}
 return Response.json({candidates:[{content:{parts:[part]}}]})
}
