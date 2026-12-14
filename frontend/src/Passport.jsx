import { useLanguage, localized, t } from './Locale'
import { useState, useRef } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, MapPin, ArrowRight, Pencil, BookmarkMinus } from 'lucide-react'
import { ProductPhoto, sellerFor } from './ProductPhoto'
import { api } from './services/api'
import { Form, Resource, useResource, priceLabel } from './App'

function Entry({ saved, refresh }) {
  useLanguage()
  const [editing, setEditing] = useState(false)
  const [note, setNote] = useState(saved.personal_note || '')
  const [notice, setNotice] = useState('')
  const confirm = useRef(null)
  const product = saved.products
  const maker = product?.producers
  const id = saved.product_id || product?.id
  const path = '/products/' + id + '?source=passport'
  const seller = sellerFor(product)
  return <article className="journal-entry">
    <div className="entry-photo">
      <ProductPhoto product={product}/>
    </div>
    <div className="entry-text">
      <small>{localized(product?.categories, 'name') || t('Saved find')}</small>
      <h3>{product ? <Link to={path}>{localized(product, 'name')} ↗</Link> : t('Product no longer listed')}</h3>
      {maker && <Link to={'/producers/'+maker.id}>{maker.business_name}</Link>}
      {product && <p>{priceLabel(product)!=='Price on request' && <strong>{t(priceLabel(product))} </strong>}
        {product.is_available === false ? t('Currently unavailable') : seller ? <a className="seller-link" href={seller.url} target="_blank" rel="noopener noreferrer">{t("View at ")}{seller.maker} ↗</a> : priceLabel(product)==='Price on request' && 'Price on request'}</p>}
      {editing ? <Form label="Save note" action={async fields=>{
        const value = fields.get('note').trim()
        await api.patch('/api/passport/'+id,{personal_note:value || null})
        setNote(value)
        setNotice(value ? 'Note saved.' : 'Note cleared.')
        setEditing(false)
        refresh()
      }}>
        <label>{t("Personal note")}<textarea name="note" maxLength={500} defaultValue={note} autoFocus placeholder={t("Who would love this? Where did you find it?")}/></label>
        <button type="button" onClick={()=>setEditing(false)}>{t("Cancel")}</button>
      </Form> : <>
        {note && <blockquote>{note}</blockquote>}
        {notice && <p role="status">{t(notice)}</p>}
        <div className="journal-actions">
          <button onClick={()=>{setNotice('');setEditing(true)}}><Pencil size={16}/>{t(note ? 'Edit note' : 'Add note')}</button>
          <button onClick={()=>confirm.current.showModal()}><BookmarkMinus size={16}/>{t("Remove")}</button>
        </div>
      </>}
    </div>
    <aside className="passport-stub">
      <span className="ink-seal"><MapPin size={16}/>{maker?.emirate || 'Mahalli'}</span>
      <div><small>{t("Saved")}</small>{saved.saved_at && <time dateTime={saved.saved_at}>{new Date(saved.saved_at).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})}</time>}</div>
    </aside>
    <dialog className="wish-dialog" ref={confirm} aria-label={t("Remove saved find")}>
      <h2>{t("Remove from Passport?")}</h2>
      <p>{t("This will remove ")}{product?.name || 'this entry'}{t(" and its personal note from your collection.")}</p>
      <Form label="Remove find" action={async ()=>{
        await api.delete('/api/passport/'+id)
        confirm.current?.close()
        refresh()
        return ''
      }}><button type="button" onClick={()=>confirm.current.close()}>{t("Cancel")}</button></Form>
    </dialog>
  </article>
}

export function Passport() {
  useLanguage()
  const resource = useResource('/api/passport')
  const catalogue = useResource(resource.data?.saved_products.length < 3 ? '/api/products' : null)
  const [query,setQuery] = useState('')
  const [region,setRegion] = useState('')
  const [oldest,setOldest] = useState(false)
  return <Resource resource={resource}>{({saved_products: entries})=>{
    const regions = [...new Set(entries.map(e=>e.products?.producers?.emirate).filter(Boolean))]
    const makers = new Set(entries.map(e=>e.products?.producers?.id).filter(Boolean))
    const activeRegion = regions.includes(region) ? region : ''
    const visible = entries.filter(({products:p,personal_note})=>
      (!activeRegion || p?.producers?.emirate===activeRegion) &&
      [p?.name,p?.name_ar,p?.producers?.business_name,p?.categories?.name,personal_note].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
    if (oldest) visible.reverse()
    const savedIds = new Set(entries.map(entry=>entry.product_id || entry.products?.id))
    const suggestions = catalogue.data?.products?.filter(p=>!savedIds.has(p.id)).slice(0,3) || []
    return <div className="journal">
      <dl className="journal-counts">{[['Saved find',entries.length],['Maker',makers.size],['Emirate',regions.length]].map(([label,n])=><div key={label}><dt>{t(label)}{t(n===1?'':'s')}</dt><dd>{n}</dd></div>)}</dl>
      {!entries.length ? <div className="empty-page"><BookOpen size={36}/><h2>{t("Your first discovery")}</h2><p>{t("Open a product and choose “Save to Digital Passport” to keep its photo, maker and your own notes here.")}</p><Link className="mah-button" to="/explore">{t("Find something to save")}</Link></div> : <>
        <div className="journal-tools">
          <h2>{t("My collection")}</h2><Link to="/explore">{t("Explore the souk")}</Link>
          <input type="search" aria-label={t("Search collection")} placeholder={t("Find a product, maker or note")} value={query} onChange={e=>setQuery(e.target.value)}/>
          <select aria-label={t("Filter by emirate")} value={activeRegion} onChange={e=>setRegion(e.target.value)}><option value="">{t("All emirates")}</option>{regions.map(r=><option key={r} value={r}>{t(r)}</option>)}</select>
          <select aria-label={t("Sort by date saved")} value={oldest?'old':'new'} onChange={e=>setOldest(e.target.value==='old')}><option value="new">{t("Newest first")}</option><option value="old">{t("Oldest first")}</option></select>
        </div>
        <div className="journal-pages">{visible.map(saved=><Entry key={saved.id} saved={saved} refresh={resource.reload}/>)}</div>
        {!visible.length && <p role="status">{t("No matching finds. ")}<button onClick={()=>{setQuery('');setRegion('')}}>{t("Clear filters")}</button></p>}
      </>}
      {!!suggestions.length && <section className="next-finds">
        <h2 className="section-title">{t("More to discover")}</h2>
        <div>{suggestions.map(p=><Link key={p.id} to={'/products/'+p.id}>
          <ProductPhoto product={p}/>
          <span>{localized(p,'name')}<small>{p.producers?.business_name}</small></span><ArrowRight size={17}/>
        </Link>)}</div>
      </section>}
    </div>
  }}</Resource>
}
