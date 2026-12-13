import { useState, useRef } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, MapPin, ArrowRight, Pencil, BookmarkMinus } from 'lucide-react'
import { ProductPhoto, sellerFor } from './ProductPhoto'
import { api } from './services/api'
import { Form, Resource, useResource, priceLabel } from './App'

function Entry({ saved, refresh }) {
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
      <small>{product?.categories?.name || 'Saved find'}</small>
      <h3>{product ? <Link to={path}>{product.name} ↗</Link> : 'Product no longer listed'}</h3>
      {maker && <Link to={'/producers/'+maker.id}>{maker.business_name}</Link>}
      {product && <p>{priceLabel(product)!=='Price on request' && <strong>{priceLabel(product)} </strong>}
        {product.is_available === false ? 'Currently unavailable' : seller ? <a className="seller-link" href={seller.url} target="_blank" rel="noopener noreferrer">View at {seller.maker} ↗</a> : priceLabel(product)==='Price on request' && 'Price on request'}</p>}
      {editing ? <Form label="Save note" action={async fields=>{
        const value = fields.get('note').trim()
        await api.patch('/api/passport/'+id,{personal_note:value || null})
        setNote(value)
        setNotice(value ? 'Note saved.' : 'Note cleared.')
        setEditing(false)
        refresh()
      }}>
        <label>Personal note<textarea name="note" maxLength={500} defaultValue={note} autoFocus placeholder="Who would love this? Where did you find it?"/></label>
        <button type="button" onClick={()=>setEditing(false)}>Cancel</button>
      </Form> : <>
        {note && <blockquote>{note}</blockquote>}
        {notice && <p role="status">{notice}</p>}
        <div className="journal-actions">
          <button onClick={()=>{setNotice('');setEditing(true)}}><Pencil size={16}/>{note ? 'Edit note' : 'Add note'}</button>
          <button onClick={()=>confirm.current.showModal()}><BookmarkMinus size={16}/>Remove</button>
        </div>
      </>}
    </div>
    <aside className="passport-stub">
      <span className="ink-seal"><MapPin size={16}/>{maker?.emirate || 'Mahalli'}</span>
      <div><small>Saved</small>{saved.saved_at && <time dateTime={saved.saved_at}>{new Date(saved.saved_at).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})}</time>}</div>
    </aside>
    <dialog className="wish-dialog" ref={confirm} aria-label="Remove saved find">
      <h2>Remove from Passport?</h2>
      <p>This will remove {product?.name || 'this entry'} and its personal note from your collection.</p>
      <Form label="Remove find" action={async ()=>{
        await api.delete('/api/passport/'+id)
        confirm.current?.close()
        refresh()
        return ''
      }}><button type="button" onClick={()=>confirm.current.close()}>Cancel</button></Form>
    </dialog>
  </article>
}

export function Passport() {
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
      <dl className="journal-counts">{[['Saved find',entries.length],['Maker',makers.size],['Emirate',regions.length]].map(([label,n])=><div key={label}><dt>{label}{n===1?'':'s'}</dt><dd>{n}</dd></div>)}</dl>
      {!entries.length ? <div className="empty-page"><BookOpen size={36}/><h2>Your first discovery</h2><p>Open a product and choose “Save to Digital Passport” to keep its photo, maker and your own notes here.</p><Link className="mah-button" to="/explore">Find something to save</Link></div> : <>
        <div className="journal-tools">
          <h2>My collection</h2><Link to="/explore">Explore the souk</Link>
          <input type="search" aria-label="Search collection" placeholder="Find a product, maker or note" value={query} onChange={e=>setQuery(e.target.value)}/>
          <select aria-label="Filter by emirate" value={activeRegion} onChange={e=>setRegion(e.target.value)}><option value="">All emirates</option>{regions.map(r=><option key={r}>{r}</option>)}</select>
          <select aria-label="Sort by date saved" value={oldest?'old':'new'} onChange={e=>setOldest(e.target.value==='old')}><option value="new">Newest first</option><option value="old">Oldest first</option></select>
        </div>
        <div className="journal-pages">{visible.map(saved=><Entry key={saved.id} saved={saved} refresh={resource.reload}/>)}</div>
        {!visible.length && <p role="status">No matching finds. <button onClick={()=>{setQuery('');setRegion('')}}>Clear filters</button></p>}
      </>}
      {!!suggestions.length && <section className="next-finds">
        <h2 className="section-title">More to discover</h2>
        <div>{suggestions.map(p=><Link key={p.id} to={'/products/'+p.id}>
          <ProductPhoto product={p}/>
          <span>{p.name}<small>{p.producers?.business_name}</small></span><ArrowRight size={17}/>
        </Link>)}</div>
      </section>}
    </div>
  }}</Resource>
}
