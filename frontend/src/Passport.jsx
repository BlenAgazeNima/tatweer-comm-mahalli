import { useState, useRef } from 'react'
import { Link } from 'react-router-dom'
import { TreePalm, Sun, Waves, CupSoda, Flower2, Candy, Hexagon, Wheat, Scissors, Compass, MapPin, Bookmark, Pencil, Trash2 } from 'lucide-react'
import { useLanguage, localized, t } from './Locale'
import { ProductPhoto, sellerFor } from './ProductPhoto'
import { api, apiRequest } from './services/api'
import { useAuth } from './context/AuthContext'
import { Form, Resource, useResource, priceLabel, safeUrl } from './App'
import { collection, timeline, experiences, dubaiDay, journalDay } from './journal'
import './passport.css'

const motifs = { dates:TreePalm, honey:Hexagon, sweets:Candy, beverages:CupSoda,
  'specialty-foods':Wheat, handicrafts:Scissors, perfumes:Flower2 }

function Cover({name, fallback, refresh}) {
  const [editing,setEditing] = useState(false)
  return <header className="pp-cover">
    <div className="pp-seal" aria-hidden="true"><Sun/><TreePalm size={54}/><Waves/></div>
    <h1>{t('Digital Passport')}</h1>
    {editing ? <Form label="Save" action={async fields=>{
      await apiRequest('/api/passport/cover',{method:'PUT',body:JSON.stringify({display_name:fields.get('name').trim() || null})})
      refresh()
      setEditing(false)
    }}>
      <label>{t('Cover name')}<input maxLength={60} name="name" defaultValue={name || ''} dir="auto"/></label>
      <button type="button" onClick={()=>setEditing(false)}>{t('Cancel')}</button>
    </Form> : <button onClick={()=>setEditing(true)} aria-label={t('Edit cover name')}>
      <bdi>{name || fallback || t('Add your name')}</bdi> <Pencil size={15}/>
    </button>}
  </header>
}

function Editor({row,close,refresh}) {
  return <Form className="mah-form pp-editor" label="Save entry" action={async fields=>{
    const changes = Object.fromEntries([...fields].filter(([key,value])=>value !== (row[key] || ''))
      .map(([key,value])=>[key,value.trim() || null]))
    if(Object.keys(changes).length) {
      await api.patch('/api/passport/'+row.product_id,changes)
      refresh()
    }
    close()
  }}>
    <label>{t('My experience')}<select name="experience" defaultValue={row.experience || ''}>
      <option value="">{t('Leave blank')}</option>
      {Object.entries(experiences).map(([key,label])=><option key={key} value={key}>{t(label)}</option>)}
    </select></label>
    <label>{t('Discovery date')}<input type="date" max={dubaiDay()} name="discovered_on" defaultValue={row.discovered_on || ''}/></label>
    {[['festival_name','Festival name'],['discovery_location','Discovery location']].map(([key,label])=>
      <label key={key}>{t(label)}<input dir="auto" name={key} maxLength={160} defaultValue={row[key] || ''}/></label>)}
    {[['personal_note','Personal note',500],['memory','Personal memory',5000]].map(([key,label,max])=>
      <label className="pp-wide" key={key}>{t(label)}<textarea dir="auto" name={key} maxLength={max} defaultValue={row[key] || ''}/></label>)}
    <button type="button" onClick={close}>{t('Cancel')}</button>
  </Form>
}

function Entry({row,refresh}) {
  const ar = useLanguage()
  const [editing,setEditing] = useState(false)
  const dialog = useRef(null)
  const p = row.products, maker = p?.producers, seller = sellerFor(p)
  const links = new Map()
  if(seller && safeUrl(seller.url)) links.set(safeUrl(seller.url),seller.maker)
  for(const channel of p?.purchase_channels || []) {
    const url = safeUrl(channel.url)
    if(url) links.set(url,channel.label)
  }
  const day = journalDay(row)
  return <article className="pp-entry">
    <time dateTime={day}>{t(row.discovered_on?'Discovered':'Saved on')} {new Date(day+'T12:00:00Z').toLocaleDateString(ar?'ar-AE':'en-GB',{dateStyle:'long',timeZone:'UTC'})}</time>
    <div className="pp-page">
      {p && <div className="pp-picture"><ProductPhoto product={p}/></div>}
      <div className="pp-copy">
        {p && <small>{localized(p.categories,'name')} {maker?.emirate && <> · {t(maker.emirate)}</>}</small>}
        <h3>{p ? <Link to={'/products/'+row.product_id+'?source=passport'}>{localized(p,'name')}</Link> : t('Product no longer listed')}</h3>
        {maker && <Link to={'/producers/'+maker.id}>{localized(maker,'business_name')} ↗</Link>}
        {p && <p>{p.is_available===false ? t('Currently unavailable') : t(priceLabel(p))}</p>}
        {p?.is_available!==false && links.size>0 && <div className="pp-links">{t('Where to buy')}
          {[...links].map(([url,label])=><a key={url} href={url} target="_blank" rel="noopener noreferrer">{label} ↗</a>)}
        </div>}
        {row.experience && <strong>{t(experiences[row.experience])} · {t('Self-reported')}</strong>}
        {(row.festival_name || row.discovery_location) && <p><MapPin size={15}/> {[row.festival_name,row.discovery_location].filter(Boolean).join(' · ')}</p>}
        {row.personal_note && <p dir="auto">{row.personal_note}</p>}
        {row.memory && <blockquote dir="auto">{row.memory}</blockquote>}
        {!editing && <div className="pp-links">
          <button onClick={()=>setEditing(true)}><Pencil size={16}/> {t('Edit journal entry')}</button>
          <button onClick={()=>dialog.current.showModal()}><Trash2 size={16}/> {t('Remove')}</button>
        </div>}
      </div>
      {editing && <Editor row={row} refresh={refresh} close={()=>setEditing(false)}/>}
    </div>
    <dialog ref={dialog} className="wish-dialog" aria-label={t('Remove discovery?')}>
      <h2>{t('Remove discovery?')}</h2><p>{t('This also deletes your note and memory for this product.')}</p>
      <Form label="Remove" action={async()=>{await api.delete('/api/passport/'+row.product_id);dialog.current.close();refresh()}}>
        <button type="button" onClick={()=>dialog.current.close()}>{t('Cancel')}</button>
      </Form>
    </dialog>
  </article>
}

function Journal({data,refresh,fallback}) {
  useLanguage()
  const entries = data.saved_products
  const {regions,categories} = collection(entries)
  const [filter,setFilter] = useState({})
  const visible = timeline(entries,filter)
  const stamps = [
    ...regions.map(region=>['region',region,t(region),MapPin]),
    ...categories.map(c=>['category',c.id,localized(c,'name'),motifs[c.slug] || Compass])
  ]
  return <>
    <div className="pp-book">
      <Cover name={data.display_name} fallback={fallback} refresh={refresh}/>
      <section className="pp-leaf">
        <p><Bookmark size={20}/> {t('Save finds from Al Dhafra and across the UAE to buy later. Add a private memory and return to the maker anytime.')}</p>
        <dl>{[[entries.length,'Saved finds'],[regions.length,'Emirates'],[categories.length,'Heritage categories']].map(([n,label])=>
          <div key={label}><dt>{t(label)}</dt><dd>{n}</dd></div>)}</dl>
        <h2>{t('Heritage stamps')}</h2>
        <p>{t('Stamps reflect producer emirates and product categories. Select a stamp to filter your timeline.')}</p>
        <div className="pp-stamps">{stamps.map(([type,id,label,Icon])=>
          <button key={type+id} aria-pressed={filter[type]===id} onClick={()=>setFilter({...filter,[type]:filter[type]===id?'':id})}>
            <Icon size={26}/>{label}
          </button>)}</div>
        {!entries.length && <Link className="mah-button" to="/explore">{t('Find something to save')}</Link>}
      </section>
    </div>
    <section className="pp-history">
      <h2>{t('Discovery timeline')}</h2>
      <p>{t('Your experiences are self-reported. Mahalli does not verify visits or purchases. Entries without a discovery date use the date saved.')}</p>
      {entries.length ? <>
        <div className="pp-tools">
          <input type="search" aria-label={t('Search collection')} placeholder={t('Find a product, maker or note')} value={filter.query || ''} onChange={e=>setFilter({...filter,query:e.target.value})}/>
          <select aria-label={t('Timeline order')} value={filter.oldest?'old':'new'} onChange={e=>setFilter({...filter,oldest:e.target.value==='old'})}>
            <option value="new">{t('Newest first')}</option><option value="old">{t('Oldest first')}</option>
          </select>
          <button onClick={()=>setFilter({})}>{t('Clear filters')}</button>
          <Link to="/explore">{t('Explore the souk')}</Link>
        </div>
        {!visible.length && <p role="status">{t('No matching finds.')}</p>}
        {visible.map(row=><Entry key={row.id} row={row} refresh={refresh}/>)}
      </> : <p>{t('Open a product and choose “Save for later in Passport” to start your journal.')}</p>}
    </section>
  </>
}

function PrivatePassport({fallback}) {
  const resource = useResource('/api/passport')
  return <Resource resource={resource}>{data=><Journal data={data} refresh={resource.reload} fallback={fallback}/>}</Resource>
}

export function Passport() {
  const {user,profile} = useAuth()
  return <PrivatePassport key={user.id} fallback={profile?.full_name || user.email?.slice(0,1).toUpperCase()}/>
}
