import photosByUrl from './localPhotos.json'
import { useState } from 'react'
import sources from './sellerPhotos.json'

const key = (maker,name) => [maker,name].map(v=>v?.trim().toLowerCase()).join('|')
const sellers = new Map(sources.map(s=>[key(s.maker,s.name),s]))

export function sellerFor(product) {
  return sellers.get(key(product?.producers?.business_name,product?.name))
}

export function ProductPhoto({ product, eager=false }) {
  const [failed, setFailed] = useState([])
  const seller = sellerFor(product)
  const candidates = [product?.image_url, ...(product?.product_variants || []).map(v=>v.image_url), seller?.img]
  const src = candidates.map(url=>photosByUrl[url] || url).find(url=>(url?.startsWith('/catalogue/') || url?.startsWith(import.meta.env.VITE_SUPABASE_URL + '/storage/')) && !failed.includes(url))
  if (!src) return <span className="product-monogram" aria-hidden="true">
    <b>{product?.name?.slice(0,1) || 'م'}</b><span>{product?.producers?.business_name || 'Mahalli'}</span>
  </span>
  return <img src={src} alt={product.name} loading={eager?'eager':'lazy'} decoding="async" referrerPolicy="no-referrer"
    onError={()=>setFailed(previous=>[...previous,src])}/>
}
