import test from 'node:test'
import assert from 'node:assert/strict'
import { collection, timeline, journalDay } from '../src/journal.js'

const product={name:'Dates', producers:{emirate:'Abu Dhabi'},categories:{id:'a',name:'Dates'}}
const original={saved_at:'2026-01-01T21:00:00Z',products:product,personal_note:'Gift'}
const entry={...original,discovered_on:'2025-12-31',memory:'Liwa',personal_note:null}
test('stamps count distinct catalogue metadata only',()=>{
  assert.deepEqual(collection([original,entry,{products:null,discovery_location:'Dubai'}]),{
    regions:['Abu Dhabi'], categories:[product.categories]
  })
  assert.deepEqual(collection([]),{regions:[],categories:[]})
})
test('Dubai save date fallback preserves the original entry',()=>{
  assert.equal(journalDay(original),'2026-01-02')
  assert.deepEqual(timeline([entry,original]),[original,entry])
  assert.deepEqual(timeline([original,entry],{oldest:true}),[entry,original])
  assert.equal(original.experience,undefined)
})
test('combined filters search notes and memories',()=>{
  assert.deepEqual(timeline([original,entry],{query:'gift',category:'a'}),[original])
  assert.deepEqual(timeline([original,entry],{region:'Abu Dhabi',query:'liwa'}),[entry])
})
