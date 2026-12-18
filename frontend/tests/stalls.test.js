import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createCanvas } from '@napi-rs/canvas'
import jsQR from 'jsqr'
import { drawCode, drawDisplay, stallUrl } from '../src/stall.js'
import { writeFileSync, mkdirSync } from 'node:fs'

const stores=[
 ['liwa','c95f6ae0-04e7-4a13-941a-9c6c58697b26','Liwa Date House (Demo)','بيت تمور ليوا (تجريبي)'],
 ['crafts','b5bd8b6a-cb63-4a90-8f86-e5e602268a56','Al Dhafra Crafts (Demo)','حرف الظفرة (تجريبي)']
]
for(const [slug,id,business_name,business_name_ar] of stores) test(slug+' QR and bilingual poster decode to the correct public shop',()=>{
  const url=stallUrl(id,'https://tatweer-comm-mahalli.vercel.app')
  assert.equal(new URL(url).pathname,'/producers/'+id)
  assert.equal(new URL(url).search,'?source=festival')
  const qr=createCanvas(1,1), poster=createCanvas(1,1)
  drawCode(qr,url)
  drawDisplay(poster,qr,{business_name,business_name_ar})
  for(const [kind,image] of [['qr',qr],['stall',poster]]){
    const w=510,h=Math.round(w*image.height/image.width)
    const preview=createCanvas(w,h),ctx=preview.getContext('2d')
    ctx.drawImage(image,0,0,w,h)
    assert.equal(jsQR(ctx.getImageData(0,0,w,h).data,w,h)?.data,url)
    if(process.env.MAHALLI_PRINT){
      mkdirSync('../festival',{recursive:true})
      writeFileSync('../festival/'+slug+'-'+kind+'.png',image.toBuffer('image/png'))
      if(kind==='stall') writeFileSync('dist/'+slug+'-preview.png',preview.toBuffer('image/png'))
    }
  }
})
