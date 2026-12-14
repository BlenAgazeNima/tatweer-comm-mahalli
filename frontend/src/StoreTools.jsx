import { useState } from 'react'
import {previewRows, secureUrl} from './catalogueImport'
import { t, localized, useLanguage } from './Locale'
import { api } from './services/api'

const platforms = ['website','whatsapp','instagram','noon','amazon','marketplace','other']
export function LinkFields({ store = false, channels = [] }) {
  useLanguage()
  const [rows,setRows] = useState([0])
  return <section className="wide sales-links">
    <h3>{t(store ? 'Store links' : 'Where to buy')}</h3>
    <p>{t(store ? 'These links appear on your store and all your products after approval.' : 'Add a direct product link or use your store links. One active link is required to publish.')}</p>
    {channels.map(link=><a key={link.id} href={link.url} target="_blank" rel="noopener noreferrer">{link.label} · {t(link.product_id ? 'Product' : 'Store')} ↗</a>)}
    {rows.map(id=><div className="sales-row" key={id}>
      <label>{t('Channel type')}<select name="platform">{platforms.map(p=><option key={p} value={p}>{t(p)}</option>)}</select></label>
      <label>{t('HTTPS URL')}<input name="destination" type="url" pattern="https://.*" placeholder="https://…" /></label>
      {rows.length>1 && <button type="button" onClick={()=>setRows(old=>old.filter(n=>n!==id))}>{t('Remove')}</button>}
    </div>)}
    <button type="button" onClick={()=>setRows(old=>[...old,old.at(-1)+1])}>{t('Add another link')}</button>
  </section>
}

export function readLinks(fields) {
  const types = fields.getAll('platform')
  const urls = fields.getAll('destination')
  fields.delete('platform')
  fields.delete('destination')
  const seen = new Set()
  return urls.flatMap((input,index)=>{
    if(!input.trim()) return []
    const url = secureUrl(input.trim())
    if(seen.has(url)) return []
    seen.add(url)
    const channel_type = types[index]
    const label = ({whatsapp:'WhatsApp',instagram:'Instagram',amazon:'Amazon',noon:'Noon'})[channel_type] || new URL(url).hostname.slice(0,100)
    return [{channel_type,label,url}]
  })
}

export async function saveLinks(links, product_id = null) {
  for(const link of links) await api.post('/api/producer/channels',{...link,product_id})
}

export function ImportCatalogue({ categories, products, onDone }) {
  useLanguage()
  const [rows,setRows] = useState([])
  const [category,setCategory] = useState('')
  const [busy,setBusy] = useState(false)
  const [notice,setNotice] = useState('')
  async function read(file) {
    setRows([])
    setNotice('')
    if (!file) return
    setBusy(true)
    try {
      const parsed=previewRows(await file.text(),products)
      setRows(parsed)
    } catch { setNotice('Check your CSV and try again.') }
    finally {setBusy(false)}
  }
  async function run() {
    setBusy(true)
    const next=[...rows]
    for (const row of next) {
      if(row.reason) continue
      try {
        const {product}=await api.post('/api/producer/products',{name:row.name,description:row.description,price:row.price?Number(row.price):null,category_id:category,is_available:true})
        row.reason='Draft saved'
        if(row.url) await saveLinks([{channel_type:'website',label:new URL(row.url).hostname.slice(0,100),url:row.url}], product.id)
      } catch { row.reason=row.reason?'Draft saved. Add the link manually.':'Import failed' }
      setRows([...next])
    }
    setBusy(false)
    onDone()
  }
  const ready=rows.filter(row=>!row.reason).length
  return <details className="mah-panel import-catalogue">
    <summary>{t('Import a catalogue')}</summary>
    <p>{t('Export a CSV from your store. Import one category at a time, then add photos to your drafts. Prices are in AED.')}</p>
    <a download="mahalli.csv" href="data:text/csv;charset=utf-8,name%2Cdescription%2Cprice%2Curl%0A">{t('Download CSV template')}</a>
    <label>{t('Store CSV')}<input type="file" accept=".csv,text/csv" disabled={busy} onChange={e=>read(e.target.files[0])}/></label>
    <label>{t('Category')}<select disabled={busy} value={category} onChange={e=>setCategory(e.target.value)}>
      <option value="">{t('Choose a category')}</option>
      {categories.map(c=><option key={c.id} value={c.id}>{localized(c,'name')}</option>)}
    </select></label>
    {notice && <p role="alert">{t(notice)}</p>}
    {!!rows.length && <><ol>{rows.map((r,i)=><li key={i}>{r.name} · {t(r.reason||'Ready')} {r.url}</li>)}</ol>
      <button className="mah-button" disabled={busy||!ready||!category} onClick={run}>{t(busy?'Working…':'Import drafts')} ({ready})</button></>}
  </details>
}
