import {randomBytes,createHash} from 'node:crypto'
import {ProductError,imageNames} from './products.mjs'
import {flatten} from './etsy-categories.mjs'
import {localCallback,cleanCallback} from './etsy-address.mjs'
const root='https://openapi.etsy.com/v3/application/'
const nonce=()=>randomBytes(32).toString('base64url')
const pending=new Map()
const active=new Set()
const cache=new Map()
function config(env){
 const key=env.ETSY_KEY?.trim(),secret=env.ETSY_SECRET?.trim(),redirect=cleanCallback(env.ETSY_CALLBACK)||localCallback
 if(!key||!secret)throw new ProductError('Save the Etsy keystring and shared secret in Settings.')
 if(redirect!==localCallback&&!/^https:\/\/[^?#\s]+$/.test(redirect))throw new ProductError('The callback address in Settings must start with https://')
 return {key,secret,redirect}
}
export function connect(env){
 const {key,redirect}=config(env)
 const state=nonce(),verifier=nonce()
 for(const [s,p] of pending)if(p.until<Date.now())pending.delete(s)
 if(pending.size>=20)throw new ProductError('Too many pending authorizations. Try later.')
 pending.set(state,{key,redirect,verifier,until:Date.now()+600000})
 return 'https://www.etsy.com/oauth/connect?'+new URLSearchParams({response_type:'code',client_id:key,redirect_uri:redirect,scope:'shops_r listings_r listings_w',state,code_challenge_method:'S256',code_challenge:createHash('sha256').update(verifier).digest('base64url')})
}
export const cancelled=state=>pending.delete(state)
async function grant(key,fields,send){
 const r=await send('https://api.etsy.com/v3/public/oauth/token',{method:'POST',body:new URLSearchParams({client_id:key,...fields}),redirect:'error',signal:AbortSignal.timeout(30000)})
 if(!r.ok){
  const reason=(await r.json().catch(()=>null))?.error
  throw new ProductError('Etsy authorization failed. Reconnect the selected account.'+(/^[a-z_]{3,40}$/.test(reason)?' · '+reason:''))
 }
 const t=await r.json()
 if(!t.access_token||!t.refresh_token)throw new ProductError('Incomplete Etsy grant.')
 return t
}
async function api(env,token,path,body,send){
 const {key,secret}=config(env)
 const r=await send(root+path,{method:body?'POST':'GET',body,headers:{Authorization:'Bearer '+token,'x-api-key':key+':'+secret},redirect:'error',signal:AbortSignal.timeout(60000)})
 if(!r.ok)throw new ProductError('Etsy HTTP '+r.status+'. Check permissions, listing details and category.')
 return r.json()
}
export async function finish(env,callback,send=fetch){
 const {key,redirect}=config(env)
 if(!URL.canParse(callback))throw new ProductError('Paste the full address, starting with https://')
 const u=new URL(callback),state=u.searchParams.get('state'),code=u.searchParams.get('code')
 const p=pending.get(state)
 if(!p||!code||u.origin+u.pathname!==redirect||p.key!==key||p.redirect!==redirect||p.until<Date.now())throw new ProductError('Callback does not match this authorization or it expired.')
 pending.delete(state)
 const t=await grant(key,{grant_type:'authorization_code',code,redirect_uri:redirect,code_verifier:p.verifier},send)
 const user=t.access_token.split('.')[0]
 if(!/^\d+$/.test(user))throw new ProductError('Missing Etsy owner.')
 const data=await api(env,t.access_token,'users/'+user+'/shops',undefined,send)
 const shop=data.results?.[0]||data
 if(!shop.shop_id||!shop.shop_name||String(shop.user_id)!==user)throw new ProductError('No verified shop found for this user.')
 return {id:String(shop.shop_id),name:shop.shop_name,currency:shop.currency_code,user,key,refresh:t.refresh_token}
}
export function shops(env){
 return JSON.parse(env.ETSY_CONNECTIONS||'[]').filter(s=>s.key===env.ETSY_KEY?.trim())
}
export async function draft(env,shop,product,pack,save,send=fetch){
 if(!shop||shop.name!==product.confirmShop||!shop.currency||shop.currency!==product.currency)throw new ProductError('Verify the selected Etsy shop and currency again.')
 if(!/^\d{1,6}(\.\d{1,2})?$/.test(product.price)||Number(product.price)<=0||!/^\d{1,12}$/.test(product.taxonomy))throw new ProductError('Enter a price and choose an Etsy category.')
 if(active.has(shop.id))throw new ProductError('A draft is already in progress for this shop.')
 active.add(shop.id)
 let id=''
 try{
  let auth=cache.get(shop.id)
  if(!auth||auth.refresh!==shop.refresh||auth.expires<Date.now()){
   const t=await grant(config(env).key,{grant_type:'refresh_token',refresh_token:shop.refresh},send)
   if(t.access_token.split('.')[0]!==shop.user)throw new ProductError('Shop owner changed. Reconnect.')
   save({...shop,refresh:t.refresh_token})
   auth={token:t.access_token,refresh:t.refresh_token,expires:Date.now()+Math.max(0,t.expires_in-120)*1000}
   cache.set(shop.id,auth)
  }
  const path='shops/'+shop.id+'/listings'
  const fields=new URLSearchParams({title:pack.title,description:pack.description,price:product.price,quantity:'1',taxonomy_id:product.taxonomy,type:'download',who_made:'i_did',when_made:'2020_2026',is_supply:'false',should_auto_renew:'false'})
  if(pack.tags.length)fields.set('tags',pack.tags.join(','))
  const result=await api(env,auth.token,path,fields,send)
  if(!result.listing_id)throw new ProductError('Check drafts in Shop Manager before retrying.')
  id=String(result.listing_id)
  const images=imageNames(pack.covers)
  for(const f of [...images,...pack.downloads]){
   const image=f.name.endsWith('.jpg'),data=new FormData()
   data.append(image?'image':'file',new Blob([f.bytes],{type:image?'image/jpeg':'application/zip'}),f.name)
   if(image)data.append('rank',String(images.indexOf(f)+1));else data.append('name',f.name)
   await api(env,auth.token,path+'/'+id+(image?'/images':'/files'),data,send)
  }
  return {id,shop:shop.name}
 }catch(e){
  if(id)throw new ProductError('Draft '+id+' in '+shop.name+' has incomplete attachments. Check Shop Manager before retrying.')
  if(e instanceof ProductError)throw e
  throw new ProductError('Etsy request interrupted. Check Shop Manager for a draft before retrying.')
 }finally{active.delete(shop.id)}
}

let tree
/** Etsy's list for sellers. It rarely changes, so it is read once per run. */
export async function categories(env,send=fetch){
 if(tree)return tree
 const {key,secret}=config(env)
 const r=await send(root+'seller-taxonomy/nodes',{headers:{'x-api-key':key+':'+secret},redirect:'error',signal:AbortSignal.timeout(20000)})
 if(!r.ok)throw new ProductError('Etsy HTTP '+r.status)
 const list=flatten((await r.json()).results)
 if(!list.length)throw new ProductError('Etsy categories are unavailable. Try again later.')
 return tree=list
}
export async function shopOverview(env,id,send=fetch){
 const shop=shops(env).find(s=>s.id===id)
 if(!shop||!/^\d+$/.test(id))throw new ProductError('Choose a connected Etsy shop.')
 const {key,secret}=config(env)
 const r=await send(root+'shops/'+id,{headers:{'x-api-key':key+':'+secret},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000)})
 if(!r.ok)throw new ProductError('Etsy HTTP '+r.status)
 const data=await r.json()
 if(String(data.shop_id)!==id)throw new ProductError('Shop data unavailable.')
 return {listings:data.listing_active_count,sales:data.transaction_sold_count,favorites:data.num_favorers,reviews:data.review_count,rating:data.review_average,vacation:data.is_vacation}
}
