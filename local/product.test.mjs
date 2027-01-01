import assert from 'node:assert/strict'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import sharp from 'sharp'
import {prepareProduct,sellerKit,packs} from './app/products.mjs'
import {connect,finish,shops,draft} from './app/etsy.mjs'
const dir=await mkdtemp(join(tmpdir(),'ost-product-'))
try{
 const path=join(dir,'paper.jpg')
 await sharp({create:{width:240,height:180,channels:3,background:'blue'}}).jpeg().toFile(path)
 const item={name:'Paper.jpg',path}
 const product={type:'Digital paper',scene:'Gallery',title:'Blue',ai:true,tags:'blue, paper, Blue'}
 const preview=await prepareProduct([item,item],product,true)
 if(preview.native)assert.deepEqual(preview.similar,[[1,2]])
 assert.equal((await sharp(preview.covers[0]).metadata()).width,1600)
 const pack=await prepareProduct([item],product,false)
 assert.deepEqual(pack.tags,['blue','paper'])
 assert.match(pack.description,/180 × 180/)
 assert.match(pack.description,/generative AI/)
 const kit=await sellerKit(pack)
 for(const name of ['Buyer/','001-Paper.jpg','Listing/mockup.jpg','Listing/listing.txt'])assert(kit.includes(name))
 await assert.rejects(prepareProduct([item],{...product,type:'Clip art'},false))
 await assert.rejects(packs([{name:'big.jpg',bytes:Buffer.alloc(20000001)}]))
 const env={ETSY_KEY:'fake',ETSY_SECRET:'test',ETSY_CALLBACK:'https://example.org/return'}
 const accounts=[]
 for(const user of ['101','202']){
  const url=new URL(connect(env))
  assert.equal(url.searchParams.get('code_challenge_method'),'S256')
  const callback=env.ETSY_CALLBACK+'?code=X&state='+url.searchParams.get('state')
  const fake=async u=>Response.json(u.endsWith('/token')?{access_token:user+'.x',refresh_token:user}:{user_id:+user,shop_id:+user+1,shop_name:'Shop'+user,currency_code:'USD'})
  accounts.push(await finish(env,callback,fake))
  await assert.rejects(finish(env,callback,fake))
 }
 env.ETSY_CONNECTIONS=JSON.stringify(accounts)
 assert.equal(shops(env).length,2)
 const store=accounts[1],calls=[]
 const form={...product,price:'5.00',taxonomy:'123',confirmShop:store.name,currency:'USD'}
 const fake=async (u,o)=>{
  if(u.endsWith('/token'))return Response.json({access_token:'202.x',refresh_token:'next',expires_in:3600})
  assert.match(u,/shops\/203\/listings/)
  assert.equal(o.method,'POST')
  calls.push(u)
  return Response.json({listing_id:777})
 }
 await assert.rejects(draft(env,accounts[0],form,pack,()=>{},fake))
 assert.equal((await draft(env,store,form,pack,()=>{},fake)).id,'777')
 assert.equal(calls.length,3)
 // A set uploads every mockup in order, cover first.
 const ranks=[],set={...pack,covers:[pack.covers[0],pack.covers[0],pack.covers[0]]}
 await draft(env,{...store,refresh:'next'},form,set,()=>{},async(u,o)=>{if(u.endsWith('/images'))ranks.push(o.body.get('rank')+' '+o.body.get('image').name);return fake(u,o)})
 assert.deepEqual(ranks,['1 mockup-01.jpg','2 mockup-02.jpg','3 mockup-03.jpg'])
 const many=await sellerKit(set)
 assert(many.includes('Listing/mockup-03.jpg')&&!many.includes('Listing/mockup.jpg'))
 console.log('PASS product, ZIP, mockup, native similarity:',preview.native,'and two mock shops')
}finally{await rm(dir,{recursive:true,force:true})}
