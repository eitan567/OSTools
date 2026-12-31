import test from 'node:test'
import assert from 'node:assert/strict'
import {creationGroup} from './app/creation-dates.mjs'
test('local calendar groups, including Sunday and the year boundary',()=>{
 const now=new Date(2026,0,1,0,1)
 const sample=days=>creationGroup(new Date(2026,0,1-days,0,0).getTime(),now)
 assert.deepEqual([0,1,2,4,5,11,12,30,90].map(sample),['Today','Yesterday','Earlier this week','Earlier this week','Last week','Last week','Previous 30 days','A long time ago','A long time ago'])
 assert.equal(creationGroup(null,now),'Unknown date')
 assert.equal(creationGroup(new Date(2026,0,3,23,59).getTime(),new Date(2026,0,4)),'Yesterday')
})
