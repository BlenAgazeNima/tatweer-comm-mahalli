import Papa from 'papaparse'

export function secureUrl(value) {
  const url = new URL(value)
  if (url.protocol !== 'https:' || url.username || url.password) throw new Error('Enter an HTTPS link.')
  return url.href
}

export function previewRows(text,products) {
  const result=Papa.parse(text,{header:true,skipEmptyLines:'greedy',transformHeader:h=>h.trim().toLowerCase()})
  if(result.errors.length || !result.data.length) throw new Error('Invalid CSV')
  const seen = new Set(products.map(p=>p.name.trim().toLowerCase()))
  const parsed=result.data.map(item=>{
    const name=(item.name || item.title || '').trim()
    const description=(item.description || item['body (html)'] || '').replace(/<[^>]*>/g,' ').trim()
    const price=(item.price || item['variant price'] || '').trim()
    const url=(item.url || item['product url'] || '').trim()
    let reason=''
    if(!name || name.length<2 || name.length>150 || description.length<10) reason='Check name and description'
    else if(seen.has(name.toLowerCase())) reason='Duplicate name'
    else if(price && (!Number.isFinite(Number(price)) || Number(price)<0)) reason='Check price'
    try { if(url) secureUrl(url) } catch {reason='Enter an HTTPS link.'}
    if(!reason) seen.add(name.toLowerCase())
    return {name,description,price,url,reason}
  })
  return parsed
}
