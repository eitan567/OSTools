// Preloaded only by the isolated Next.js test process.
import sharp from 'sharp'
const original=globalThis.fetch
globalThis.fetch=async (input,init)=>{
 const url=String(input?.url||input)
 if(url.startsWith('http://127.0.0.1:'))return original(input,init)
 if(url==='https://api.etsy.com/v3/public/oauth/token')return Response.json({access_token:'101.x',refresh_token:'r',expires_in:3600})
 if(url==='https://openapi.etsy.com/v3/application/seller-taxonomy/nodes')return Response.json({results:[{id:66,name:'Art & Collectibles',children:[{id:119,name:'Prints',children:[{id:2078,name:'Digital Prints',children:[]},{id:120,name:'Giclée',children:[]}]}]},{id:1250,name:'Paper & Party Supplies',children:[{id:1251,name:'Paper',children:[{id:1275,name:'Stickers',children:[]}]}]}]})
 if(url==='https://openapi.etsy.com/v3/application/shops/102')return Response.json({shop_id:102,listing_active_count:12,transaction_sold_count:34,num_favorers:5,review_count:6,review_average:4.9})
 if(url.startsWith('https://openapi.etsy.com/v3/application/users/'))return Response.json({user_id:101,shop_id:102,shop_name:'MockShop',currency_code:'USD'})
 if(!url.startsWith('https://generativelanguage.googleapis.com/')&&!url.startsWith('https://us-central1-aiplatform.googleapis.com/'))throw Error('External request blocked in tests')
 const body=JSON.parse(init.body)
 const jpeg=width=>sharp({create:{width,height:width,channels:3,background:'#f09f33'}}).jpeg().toBuffer()
 if(url.endsWith(':predict'))return Response.json({predictions:[{bytesBase64Encoded:(await jpeg(2000)).toString('base64')}]})
 // A mockup request carries the design. Return a picture made from it, so tests can tell that it arrived.
 const design=body.contents[0].parts.find(p=>p.inlineData)
 if(body.generationConfig.imageConfig&&design){
  const art=await sharp(Buffer.from(design.inlineData.data,'base64')).resize(400,500,{fit:'inside'}).toBuffer()
  const scene=await sharp({create:{width:1152,height:864,channels:3,background:'#d8d0c4'}}).composite([{input:art,left:400,top:100}]).jpeg().toBuffer()
  return Response.json({candidates:[{content:{parts:[{inlineData:{mimeType:'image/jpeg',data:scene.toString('base64')}}]}}]})
 }
 if(body.contents[0].parts[0].text.includes('Etsy listing'))return Response.json({candidates:[{content:{parts:[{text:JSON.stringify({description:'Written by the mock model.'})}]}}]})
 const part=body.generationConfig.imageConfig?{inlineData:{mimeType:'image/jpeg',data:(await jpeg(1000)).toString('base64')}}:{text:JSON.stringify(body.contents[0].parts.length===1?{ideas:[{topic:'Sunset',reason:'Poster',prompts:['Mountain sunset']}]}:{title:'Mountain sunset',category:11,keywords:['mountains','sunset']})}
 return Response.json({candidates:[{content:{parts:[part]}}]})
}
