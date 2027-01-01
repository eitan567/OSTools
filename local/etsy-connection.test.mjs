import test from 'node:test'
import assert from 'node:assert/strict'
import net from 'node:net'
import {once} from 'node:events'
import {startConnection,connectionStatus,stopWaiting} from './app/etsy-listener.mjs'
import {connect,finish} from './app/etsy.mjs'
import {localCallback,localPort,cleanCallback} from './app/etsy-address.mjs'
const env={ETSY_KEY:'fake',ETSY_SECRET:'test'}
const etsy=async u=>Response.json(u.endsWith('/token')?{access_token:'101.x',refresh_token:'r'}:{user_id:101,shop_id:102,shop_name:'Shop',currency_code:'USD'})
const stateOf=url=>new URL(url).searchParams.get('state')

test('the shop connects when the browser returns, without pasting',async()=>{
 const saved=[],{url,automatic}=await startConnection(env,s=>saved.push(s),etsy)
 assert(automatic);assert.equal(new URL(url).searchParams.get('redirect_uri'),localCallback)
 assert.equal((await fetch(localCallback+'?code=X&state=other')).status,400)
 assert.equal((await fetch(localCallback.replace('localhost','127.0.0.1')+'?code=X&state='+stateOf(url))).status,404)
 assert.equal(connectionStatus().state,'waiting')
 const page=await fetch(localCallback+'?code=X&state='+stateOf(url))
 assert.equal(page.status,200);assert.match(await page.text(),/Shop connected/)
 assert.deepEqual(connectionStatus(),{state:'done',name:'Shop'});assert.equal(saved[0].id,'102')
 await assert.rejects(fetch(localCallback))
})
test('a refusal and an Etsy error are reported and can be retried',async()=>{
 let {url}=await startConnection(env,()=>assert.fail(),etsy)
 await fetch(localCallback+'?error=access_denied&state='+stateOf(url))
 assert.equal(connectionStatus().error,'Access was not approved on Etsy.')
 ;({url}=await startConnection(env,()=>assert.fail(),async()=>Response.json({error:'invalid_grant'},{status:400})))
 await fetch(localCallback+'?code=X&state='+stateOf(url))
 assert.match(connectionStatus().error,/Reconnect the selected account\. · invalid_grant$/)
 await startConnection(env,()=>{},etsy);await startConnection(env,()=>{},etsy);stopWaiting()
 assert.equal(connectionStatus().state,'idle')
})
test('a busy port is explained',async()=>{
 const other=net.createServer().listen(localPort,'127.0.0.1');await once(other,'listening')
 await assert.rejects(startConnection(env,()=>{},etsy),/used by another program/)
 other.close()
})
test('a result pasted into Settings still works as the registered address',async()=>{
 const own={...env,ETSY_CALLBACK:'https://www.example.com/etsy-callback?code=old&state=old'}
 assert.equal(cleanCallback(own.ETSY_CALLBACK),'https://www.example.com/etsy-callback')
 const url=connect(own)
 assert.equal(new URL(url).searchParams.get('redirect_uri'),'https://www.example.com/etsy-callback')
 assert.equal((await finish(own,'https://www.example.com/etsy-callback?code=X&state='+stateOf(url)+'&iss=x',etsy)).name,'Shop')
 await assert.rejects(finish(own,'nonsense',etsy),/Paste the full address/)
 assert.throws(()=>connect({...env,ETSY_CALLBACK:'http://example.com/x'}),/https/)
})
