import test from 'node:test'
import assert from 'node:assert/strict'
import {roleEnabled} from './app/connectors/index.mjs'
import {modelCatalog} from './app/cloud.mjs'
import {shopOverview} from './app/etsy.mjs'
import {upcoming} from './app/seasons.mjs'

test('Plugin roles constrain both provider selection and transport',async()=>{
 const env={pluginRoles:JSON.stringify({Gemini:['vision'],OpenAI:['vision','image'],Fal:['vision','image']})}
 assert(roleEnabled('Gemini','vision',env))
 assert(!roleEnabled('Gemini','image',env))
 assert(!roleEnabled('Fal','vision',env))
 assert(roleEnabled('OpenAI','image',env))
 assert(!roleEnabled('OpenAI','plan',env))
 assert(!roleEnabled('OpenAI','image',{...env,disabledConnectors:'["OpenAI"]'}))
 await assert.rejects(modelCatalog('Gemini',env,()=>assert.fail(),'image'),/disabled/)
 assert(roleEnabled('Gemini','image',{}))
})
test('Upcoming calendar rolls over at local midnight',()=>{
 assert.deepEqual(upcoming(new Date(2026,11,25,23)).map(e=>e.days),[0,7,51])
})
test('Shop metrics are scoped to saved shops and exclude credentials',async()=>{
 const env={ETSY_KEY:'example',ETSY_SECRET:'dummy',ETSY_CALLBACK:'https://example.org',ETSY_CONNECTIONS:'[{"key":"example","id":"42"}]'}
 await assert.rejects(shopOverview(env,'43',()=>assert.fail()),/connected/)
 const result=await shopOverview(env,'42',async url=>{
  assert.match(url,/shops\/42$/)
  return Response.json({shop_id:42,transaction_sold_count:17,user_id:19})
 })
 assert.equal(result.sales,17)
 assert.deepEqual(JSON.parse(JSON.stringify(result)),{sales:17})
})
