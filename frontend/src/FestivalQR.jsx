import { useEffect, useRef, useState } from 'react'
import { t, useLanguage } from './Locale'
import { drawCode, drawDisplay, stallUrl } from './stall'

export function FestivalQR({shop}) {
  useLanguage()
  const poster=useRef(null), code=useRef(null)
  const [message,setMessage]=useState('')
  const url=stallUrl(shop.id,window.location.origin)
  useEffect(()=>{
    drawCode(code.current,url)
    drawDisplay(poster.current,code.current,shop)
  },[url,shop])
  function download(ref,kind) {
    const a=document.createElement('a')
    a.download='Mahalli-'+kind+'-'+shop.id+'.png'
    a.href=ref.current.toDataURL('image/png')
    a.click()
  }
  return <section className="mah-panel stall-display">
    <canvas ref={poster} aria-label={t('Bilingual stall display')}/>
    <canvas hidden ref={code}/>
    <div>
      <h2>{t('Festival QR code')}</h2>
      <p>{t('Display this code at your stall. Visitors can browse without signing in and save products after signing in.')}</p>
      <button className="mah-button" onClick={()=>download(poster,'stall')}>{t('Download bilingual display')}</button>
      <p>{t('Print the PNG on A5 or A4 paper using Fit to page.')}</p>
      <div className="mah-tabs">
        <button onClick={()=>download(code,'qr')}>{t('Download QR code')}</button>
        <button onClick={async()=>{
          try { await navigator.clipboard.writeText(url); setMessage('Link copied.') }
          catch { setMessage('Copy the link below.') }
        }}>{t('Copy link')}</button>
      </div>
      <span role="status">{t(message)}</span>
      <a href={url} target="_blank" rel="noopener noreferrer" dir="ltr">{url}</a>
    </div>
  </section>
}
