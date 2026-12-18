import QRCode from 'qrcode'

export function stallUrl(id, origin) {
  return new URL('/producers/'+encodeURIComponent(id)+'?source=festival', origin).href
}

// Paint whole modules with a four-module quiet zone, even at print resolution.
export function drawCode(canvas, url) {
  const {size,data} = QRCode.create(url,{errorCorrectionLevel:'M'}).modules
  const unit = Math.floor(1350/(size+8))
  canvas.width=canvas.height=(size+8)*unit
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='#fff'
  ctx.fillRect(0,0,canvas.width,canvas.height)
  ctx.fillStyle='#301520'
  data.forEach((value,i)=>{
    if(value) ctx.fillRect((i%size+4)*unit,(Math.floor(i/size)+4)*unit,unit,unit)
  })
}

export function drawDisplay(canvas, code, shop) {
  canvas.width=1748
  canvas.height=2480
  const ctx=canvas.getContext('2d')
  const wine='#571c30', gold='#eac58f', ivory='#fff8e9'
  ctx.fillStyle=wine
  ctx.fillRect(0,0,1748,2480)
  ctx.strokeStyle=gold
  ctx.lineWidth=3
  ctx.strokeRect(58,58,1632,2364)
  ctx.textAlign='center'
  function line(value,y,size,color=ivory,rtl=false,serif=false) {
    ctx.fillStyle=color
    ctx.direction=rtl?'rtl':'ltr'
    ctx.font='bold '+size+'px '+(serif?'Georgia, serif':'Arial, sans-serif')
    ctx.fillText(value,874,y,1460)
  }
  for(const y of [325,2280]) {
    for(let i=-9;i<=9;i++) {
      ctx.save()
      ctx.translate(874+i*79,y)
      ctx.rotate(Math.PI/4)
      ctx.fillStyle=i%2?gold:ivory
      ctx.fillRect(-22,-22,44,44)
      ctx.fillStyle=wine
      ctx.fillRect(-10,-10,20,20)
      ctx.restore()
    }
  }
  line('Mahalli   محلي',238,117,gold,false,true)
  line(shop.business_name,490,89,ivory,false,true)
  if(shop.business_name_ar) line(shop.business_name_ar,600,76,gold,true)
  const width=code.width
  ctx.drawImage(code,(1748-width)/2,1325-width/2)
  line('Scan to explore our shop',2120,76,ivory,false,true)
  line('امسح الرمز لتصفح متجرنا',2215,70,gold,true)
  line('Save your finds in Passport   •   احفظ اختياراتك في جوازك',2372,46)
}
