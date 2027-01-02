import test from 'node:test'
import assert from 'node:assert/strict'
import {listingText} from './app/listing-text.mjs'
import {types} from './app/product-types.mjs'
import {generate} from './app/cloud.mjs'
test('every product has a ready description',()=>{
 for(const t of types)assert(listingText(t,'Fog hills.',[{title:'Fog hills'}]).startsWith('Fog hills.\n\nThis is an instant digital download'),t)
 const set=listingText('Wall art','Set',[{title:'One'},{title:'Two'},{}])
 assert(set.includes('a set of 3 designs')&&set.includes('• One\n• Two'))
 assert.equal(listingText('Wall art','x',[]),'')
})
test('AI writes the description from facts, without an image',async()=>{
 let sent
 const out=await generate('Gemini','m',{title:'Fog'},{GEMINI_API_KEY:'k'},async(u,o)=>{sent=JSON.parse(o.body);return Response.json({candidates:[{content:{parts:[{text:'{"description":" Soft fog. "}'}]}}]})},'listing')
 assert.equal(out.description,'Soft fog.');assert.equal(sent.contents[0].parts.length,1);assert(sent.contents[0].parts[0].text.includes('"title":"Fog"'))
 await assert.rejects(generate('Gemini','m',{},{GEMINI_API_KEY:'k'},async()=>Response.json({candidates:[{content:{parts:[{text:'{}'}]}}]}),'listing'),/No description/)
})
