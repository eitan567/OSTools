import test from 'node:test'
import assert from 'node:assert/strict'
import {categories} from './app/etsy.mjs'
import {suggestCategory,searchCategories} from './app/etsy-categories.mjs'
import {mockupPrompt} from './app/mockup-prompts.mjs'
import {types} from './app/product-types.mjs'
import {planShots} from './app/mockup-plan.mjs'
const env={ETSY_KEY:'k',ETSY_SECRET:'s'}
const answer={results:[{id:66,name:'Art & Collectibles',children:[{id:119,name:'Prints',children:[{id:2078,name:'Digital Prints',children:[]}]}]},{id:1,name:'Paper',children:[{id:2,name:'Stickers',children:[]}]}]}
test('categories come from Etsy once, are suggested and found by name',async()=>{
 await assert.rejects(categories(env,async()=>new Response('',{status:403})),/403/)
 let calls=0
 const send=async(u,o)=>{calls++;assert.equal(o.headers['x-api-key'],'k:s');return Response.json(answer)}
 const list=await categories(env,send);await categories(env,send);assert.equal(calls,1)
 assert.equal(list.find(c=>c.id==='2078').path,'Art & Collectibles › Prints › Digital Prints')
 assert.equal(suggestCategory('Wall art',list).id,'2078');assert.equal(suggestCategory('Stickers',list).id,'2')
 for(const t of types)assert(suggestCategory(t,list),t)
 assert.equal(suggestCategory('Wall art',[]),undefined)
 assert.equal(searchCategories('digital print',list)[0].id,'2078');assert.equal(searchCategories('הדפס דיגיטלי',list)[0].id,'2078');assert.equal(searchCategories('מדבקות',list)[0].id,'2')
 assert.deepEqual(searchCategories(' ',list),[])
})
test('the passepartout choice reaches the generator, except on canvas',()=>{
 const ask=(frame,mat)=>mockupPrompt('Wall art',{place:'Bedroom',frame,angle:'Straight on',mat},['square'])
 assert.match(ask('Glass frame','With mat'),/wide off-white passepartout/);assert.match(ask('Matching frame','Without mat'),/No mat, passepartout/)
 assert.equal(ask('Matching frame'),ask('Matching frame','Without mat'))
 assert(!/passepartout/.test(ask('Canvas','With mat')));assert.throws(()=>ask('Canvas','Other'))
 assert.equal(planShots(['a'],'Wall art',{places:['Bedroom'],frames:['Glass frame'],angles:['Close-up'],tone:'Auto',mat:'With mat',per:'1',whole:false})[0].mat,'With mat')
})
