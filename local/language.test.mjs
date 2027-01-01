import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {hebrewMessage} from './app/language.ts'

const plain=text=>hebrewMessage(text).replace(/[\u2066-\u2069]/g,'')
const hebrew=/[\u05d0-\u05ea]/
// Product names and technical values stay as written.
const names=['Google Flow Browser','CSV','Web','Google Flow']

test('every fixed interface label has a Hebrew text',()=>{
 const missing=[]
 for(const file of readdirSync('app').filter(f=>f.endsWith('.tsx'))){
  const code=readFileSync('app/'+file,'utf8')
  for(const [,quote,key] of code.matchAll(/\btr\((['"])((?:(?!\1).)+)\1\)/g))
   if(!names.includes(key)&&!hebrew.test(hebrewMessage(key)))missing.push(file+': '+key)
 }
 assert.deepEqual(missing,[])
})
test('categories, settings fields and toolbar hints have a Hebrew text',()=>{
 const code=readFileSync('app/page.tsx','utf8')
 const categories=code.match(/const categories=\[(.+)\]/)[1].split(',').map(c=>c.slice(1,-1))
 const fields=[...code.matchAll(/\bfield\('[A-Z_]+','([^']+)'/g)].map(m=>m[1])
 const hints=[...code.matchAll(/\bicon\('\w+','([^']+)'/g)].map(m=>m[1])
 assert.equal(categories.length,21)
 assert.deepEqual([...categories,...fields,...hints].filter(k=>!hebrew.test(hebrewMessage(k))),[])
})
test('fixed server errors have a Hebrew text',()=>{
 const code=readFileSync('app/api/batch/route.ts','utf8')
 const missing=[...code.matchAll(/\b(?:fail|Error)\('([^']+)'[,)]/g)].map(m=>m[1]).filter(k=>!hebrew.test(hebrewMessage(k)))
 assert.deepEqual(missing,[])
})
test('progress and notices are translated around their values',()=>{
 assert.equal(plain('Generating image · 2 / 5'),'יוצר תמונה · 2 / 5')
 assert.equal(plain('Importing 1 / 3 · beach.jpg'),'מייבא 1 / 3 · beach.jpg')
 assert.equal(plain('Saved keywords · sea · night.jpg'),'נשמר: מילות מפתח · sea · night.jpg')
 assert.equal(plain('Gemini HTTP 429 · Quota or rate limit reached. Retry later.'),'Gemini HTTP 429 · המכסה או מגבלת הקצב נוצלו. יש לנסות שוב מאוחר יותר.')
 assert.equal(plain('Metadata or naming stopped at 1 / 2 · Invalid metadata'),'יצירת המטא־דאטה או השמות נעצרה בתמונה 1 / 2 · המטא־דאטה אינה תקינה')
 assert.match(plain('Send 3 previews to Gemini / gemini-3.8-flash? Charges may apply. Successful results replace existing metadata.'),/לשלוח 3 .*Gemini \/ gemini-3\.8-flash/)
})
test('Hebrew values are not isolated, so cells read in order',()=>{
 assert.equal(hebrewMessage('Add title'),'הוספת כותרת')
})
test('unknown text, file names and Hebrew stay unchanged',()=>{
 for(const text of ['beach.jpg','Something unexpected','שלום'])assert.equal(hebrewMessage(text),text)
})
