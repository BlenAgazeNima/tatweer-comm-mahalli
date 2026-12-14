import { useLanguage, t } from './Locale'
import photosByUrl from './localPhotos.json'
import { useState, useEffect, useRef } from 'react'
import { ArrowLeft, ArrowRight, Pause, Play } from 'lucide-react'

const archive = 'https://www.mediaoffice.abudhabi/en/arts-culture/hamdan-bin-zayed-visits-21st-liwa-dates-festival/'
const photos = [
  {
    "label": "Dates on display",
    "alt": "Visitors at the festival’s date stalls",
    "url": "https://www.mediaoffice.abudhabi/assets/resized/sm/upload/9z/mh/ei/1d/4-img-0-680-0-0.webp?k=d9b661ae90"
  },
  {
    "label": "Heritage in miniature",
    "alt": "A model of a traditional tower at the festival",
    "url": "https://www.mediaoffice.abudhabi/assets/resized/sm/upload/o1/rl/5o/78/5-img-0-680-0-0.webp?k=5bb70fdaa4"
  },
  {
    "label": "From the growers",
    "alt": "Visitors examining plants in the agricultural pavilion",
    "url": "https://www.mediaoffice.abudhabi/assets/resized/sm/upload/iw/yo/sw/1f/6-img-0-680-0-0.webp?k=34f4a5bffe"
  },
  {
    "label": "Inside the souk",
    "alt": "A conversation at a festival stall",
    "url": "https://www.mediaoffice.abudhabi/assets/resized/sm/upload/oz/1a/lo/n4/9-img-0-680-0-0.webp?k=f6da583516"
  }
]

export function Festival() {
  useLanguage()
  const panel = useRef(null)
  const [visible,setVisible] = useState(false)
  const [paused,setPaused] = useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [failed,setFailed] = useState([])
  const [position,setPosition] = useState(0)
  const slides = photos.filter(photo=>!failed.includes(photo.url))
  const index = position % (slides.length || 1)

  useEffect(()=>{
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    const change = ()=>setPaused(media.matches)
    const observer = new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting))
    observer.observe(panel.current)
    media.addEventListener('change',change)
    return ()=>{observer.disconnect();media.removeEventListener('change',change)}
  },[])
  useEffect(()=>{
    if (!visible || paused || slides.length<2) return
    const timer = setInterval(()=>{if (!document.hidden) setPosition(n=>n+1)},5500)
    return ()=>clearInterval(timer)
  },[visible,paused,slides.length])

  function move(delta) {
    setPaused(true)
    setPosition(index+slides.length+delta)
  }
  return <section className="night festival" ref={panel} aria-label={t("Liwa Dates Festival 2025")}>
    <div className="shell">
      <div className="festival-copy">
        <small>{t("July 2025 ")}</small>
        <h2>{t("Discover the")}<br/><em>{t("Liwa Dates Festival")}</em></h2>
        <p>{t("Step back into the summer harvest in Al Dhafra, where growers brought their finest dates to the market and artisans shared the crafts of the oasis.")}</p>
        <a href={archive} target="_blank" rel="noopener noreferrer">{t("Visit the festival archive ")}<ArrowRight size={18}/></a>
      </div>
      {slides.length > 0 && <figure className="festival-album">
        <div className="festival-frame">
          {slides.map((photo,i)=><img key={photo.url} loading="lazy" src={photosByUrl[photo.url]} alt={photo.alt} aria-hidden={index!==i}
            onError={()=>setFailed(list=>[...list,photo.url])}/>)}

        </div>
        <figcaption>
          <div aria-live={paused?'polite':'off'}>{(index+1)+' / '+slides.length+' · '+slides[index].label}</div>
          {slides.length>1 && <div className="festival-controls">
            <button aria-label={t("Previous festival photo")} onClick={()=>move(-1)}><ArrowLeft size={18}/></button>
            <button aria-label={paused?'Play slideshow':'Pause slideshow'} onClick={()=>setPaused(!paused)}>{paused?<Play size={16}/>:<Pause size={16}/>}</button>
            <button aria-label={t("Next festival photo")} onClick={()=>move(1)}><ArrowRight size={18}/></button>
          </div>}
        </figcaption>
        <span>{t("Photos · Abu Dhabi Media Office")}</span>
      </figure>}
    </div>
  </section>
}
