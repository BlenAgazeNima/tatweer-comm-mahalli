import { useLanguage, t } from './Locale'
import { Festival } from './Festival'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowLeft, Images, Search, BookOpen, Sparkles } from 'lucide-react'

const photo = id => '/abu-dhabi/' + id + '.jpg'
const local = [
  { src: photo('IWqMsS8LonE'), title: 'Qasr Al Watan' },
  { src: photo('Mirifu3mh6M'), title: 'Dune drive in Liwa' },
  { src: photo('TjokWyz4h_Q'), title: 'Abu Dhabi Corniche' }
]

// Each print has its own lifetime. Bound the pool even on long pointer movements.
function PhotoTrail({ stories = [] }) {
  useLanguage()
  const [index, setIndex] = useState(0)
  const [prints, setPrints] = useState([])
  const previous = useRef(null)
  const sequence = useRef(0)
  const [failed, setFailed] = useState([])
  const covers = stories.filter(story => story.slug && story.cover_image_url?.startsWith('https://') && !failed.includes(story.cover_image_url))
    .sort((a,b) => Number(!!b.is_featured) - Number(!!a.is_featured))
    .map(story => ({src:story.cover_image_url, title:story.title, slug:story.slug, maker:story.producers?.business_name}))
  const photos = [...covers, ...local].filter((p,i,list)=>list.findIndex(other=>other.src===p.src)===i).slice(0,10)
  const {src, title, slug, maker} = photos[index % photos.length]
  function unavailable(event) {
    const url = event.currentTarget.src
    if (covers.some(entry=>entry.src===url)) setFailed(list=>[...list,url])
  }
  function reveal(event) {
    if (event.target.closest('a,button') || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const {clientX:x, clientY:y} = event
    const last = previous.current
    if (event.type === 'pointermove' && (event.pointerType !== 'mouse' || (last && Math.hypot(x-last.x,y-last.y)<100))) return
    previous.current = {x,y}
    const box = event.currentTarget.getBoundingClientRect()
    const key = sequence.current++
    const alternatives = photos.filter(p=>p.src!==src)
    const entry = {key, x:x-box.left, y:y-box.top, src:alternatives[key%alternatives.length].src}
    setPrints(items => [...items.filter(item=>item.src!==entry.src).slice(-5),entry])
  }
  return <section className="trail" aria-label={t("Emirati photo trail")} onPointerMove={reveal}
    onPointerDown={e=>{if(e.pointerType!=='mouse') reveal(e)}} onPointerLeave={()=>{previous.current=null}}>
    <div className="trail-copy">
      <small><Images size={18}/>{t(" The heritage collection")}</small>
      <h2>{t("Every place")}<br/><em>{t("tells a story.")}</em></h2>
      <p className="trail-hint">{t("Move your pointer over the photos to reveal photographs.")}</p>
      <p className="tap-hint">{t("Tap the banner or use the arrows to explore.")}</p>
      <Link to="/customer/stories">{t("Read the stories ")}<ArrowRight size={18}/></Link>
    </div>
    <div className="album">
      <figure key={src}><img src={src} alt={title} onError={unavailable}/>
        <figcaption aria-live="polite">{slug ? <Link to={'/customer/stories/'+encodeURIComponent(slug)}>{t(title)} ↗</Link> : title}
          {maker && <span>{maker}</span>}
        </figcaption>
      </figure>
      <div className="album-nav">
        <button aria-label={t("Previous photo")} onClick={()=>setIndex((index+photos.length-1)%photos.length)}><ArrowLeft size={18}/></button>
        <span>{index+1} / {photos.length}</span>
        <button aria-label={t("Next photo")} onClick={()=>setIndex((index+1)%photos.length)}><ArrowRight size={18}/></button>
      </div>
    </div>
    {prints.filter(print=>print.src!==src).map(print=><img key={print.key} className="print" alt="" src={print.src} onError={unavailable}
      style={{left:print.x,top:print.y,'--tilt':(print.key*17%29-14)+'deg'}}
      onAnimationEnd={()=>setPrints(items=>items.filter(item=>item.key!==print.key))}/>)}
  </section>
}

export function Journey({ stories, customer }) {
  const arabic = useLanguage()
  const page = useRef(null)
  useEffect(()=>{
    const root = page.current
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    let frame
    function update(){
      frame = null
      const distance = Math.max(1, document.documentElement.scrollHeight - innerHeight)
      const progress = Math.min(1, Math.max(0, scrollY / distance))
      const time = progress*4
      const step = Math.min(3,Math.floor(time))
      const palette = [[255,242,214],[249,199,136],[174,77,54],[77,48,80],[13,26,52]]
      const rgb = palette[step].map((v,i)=>Math.round(v+(palette[step+1][i]-v)*(time-step)))
      root.closest('#root').style.setProperty('--sky','rgb('+rgb.join(',')+')')
      root.style.setProperty('--sunset', reduced.matches ? 0 : Math.min(1,progress*1.65))
      root.style.setProperty('--nightfall', Math.max(0,Math.min(1,(progress-.52)*2.6)))
      root.style.setProperty('--light',1-progress*.26)
      root.classList.toggle('evening',time>=1.85)
    }
    function schedule(){ if(!frame) frame=requestAnimationFrame(update) }
    update()
    window.addEventListener('scroll',schedule,{passive:true})
    window.addEventListener('resize',schedule)
    reduced.addEventListener('change',schedule)
    return ()=>{
      window.removeEventListener('resize',schedule)
      window.removeEventListener('scroll',schedule)
      reduced.removeEventListener('change',schedule)
      cancelAnimationFrame(frame)
      document.getElementById('root')?.style.removeProperty('--sky')
    }
  },[])
  return <div className="journey" ref={page}>
    <div className="sky" aria-hidden="true"><div className="sun"/><div className="moon"/></div>
    <section className="dunes">
      <div className="shell">
        <small>{t("Liwa · Al Dhafra ")}</small>
        <figure className="liwa"><img src={photo('VaqwgedQ9XM')} alt={t("Walking with a camel across the Liwa dunes")}/></figure>
        <h1 key={arabic ? 'ar' : 'en'} lang={arabic ? 'ar' : 'en'} translate="no">
          {arabic ? <>جذورنا في <em>الظفرة</em></> : <>Rooted in <em>Al Dhafra.</em></>}
        </h1>
        <p>{t("Find the products you loved in Liwa and reconnect with their makers long after the festival.")}</p>
        <Link to="/explore">{t("Explore the souk ")}<ArrowRight size={19}/></Link>
      </div>
    </section>
    <nav className="shell start-guide" aria-label={t("Where to start")}>
      {[[Search,"Explore","Describe a product, even if you forgot its name.","/explore"],
        [BookOpen,"Passport","Save a find to buy later and return to its maker.",customer?"/passport":"/signin"],
        [Sparkles,"Wishes","Request something you could not find.",customer?"/wishes":"/signin"]
      ].map(([Icon,title,description,path])=><Link key={title} to={path}>
        <Icon aria-hidden="true"/><span><strong>{t(title)}</strong>{t(description)}
        {path==="/signin" && <small>{t("Sign in to start")}</small>}</span>
      </Link>)}
    </nav>
    <section id="market"><div className="shell market-inner">
      <div className="market-pair"><img src="/emirates/J614-rcvcXw.jpg" alt={t("Spices and dried flowers at Al Seef")}/><img src={photo('9FZqVGWtlXU')} alt={t("A man greeting his camel in Liwa")}/></div>
      <div><small>{t("Abu Dhabi ")}</small>
        <h2>{t("From Liwa")}<br/><em>{t("to Al Sila.")}</em></h2>
        <p>{t("Start with dates from Liwa or honey from Al Sila. Save a favourite in your Passport to find the producer again when you get home.")}</p>
        <Link to="/explore">{t("Browse local products ")}<ArrowRight size={18}/></Link>
      </div>
    </div></section>
    <PhotoTrail stories={stories}/>
    <Festival/>
  </div>
}
