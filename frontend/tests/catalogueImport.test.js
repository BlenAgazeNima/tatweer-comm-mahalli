import test from 'node:test'
import assert from 'node:assert/strict'
import {previewRows} from '../src/catalogueImport.js'

test('preview handles quoted commas, existing items and unsafe links',()=>{
  const rows=previewRows('name,description,price,url\nDates,"Fresh, local dates",30,https://example.com/dates\nDates,Second batch,25,\nHoney,Desert honey,50,\nBag,Handmade bag,35,http://example.com', [{name:'Honey'}])
  assert.equal(rows[0].description,'Fresh, local dates')
  assert.deepEqual(rows.map(r=>r.reason),['','Duplicate name','Duplicate name','Enter an HTTPS link.'])
})
test('export headers and HTML text are converted to plain fields',()=>{
  const [row]=previewRows('Title,Body (HTML),Variant Price,Product URL\nBag,<p>Handmade bag</p>,40,https://example.com/bag',[])
  assert.deepEqual(row,{name:'Bag',description:'Handmade bag',price:'40',url:'https://example.com/bag',reason:''})
})
