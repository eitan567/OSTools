const {test}=require('node:test');
const assert=require('node:assert/strict');
const {metadata}=require('./backend/mobile/vision.js');
const hit=(label,score=.91,box=[0,0,80,90])=>({class:label,score,bbox:box});
const run=(...hits)=>metadata(hits,100,100);
test('dominant supported subject and deduplicated tags',()=>{
  const row=run(hit('dog'),hit('dog'),hit('cat',.78));
  assert.equal(row.category,1);
  assert.equal(row.title,'Dog near the center of the square frame');
  assert.equal(row.keywords.split(', ').filter(t=>t==='dog').length,1);
  assert.match(row.keywords,/cat/);
});
test('skip uncertain, unsupported, tiny or people-containing scenes',()=>{
  for(const hits of [[],[hit('dog',.74)],[hit('unknown')],[hit('cat',.98,[0,0,4,4])],[hit('car'),hit('person',.6)]])
    assert.throws(()=>run(...hits));
});
test('all mappings pass CSV minimums',()=>{
  for(const subject of ['bird','bus','apple','cell phone','cake','bed','potted plant','sports ball']){
    const row=run(hit(subject));
    assert.ok(row.title.length<=70);
    assert.ok(row.keywords.split(', ').length>=5);
    assert.ok(row.category>=1 && row.category<=21);
  }
});
