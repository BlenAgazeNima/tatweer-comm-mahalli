export const experiences = {
  online:'Discovered Online', festival:'Discovered at a Festival',
  tried:'Tried It', purchased:'Purchased It'
}
export function dubaiDay(date = new Date()) {
  return new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Dubai'}).format(new Date(date))
}
export const journalDay = row => row.discovered_on || dubaiDay(row.saved_at)

export function collection(entries) {
  const regions = new Set(), categories = new Map()
  for(const {products:p} of entries) {
    if(p?.producers?.emirate) regions.add(p.producers.emirate)
    if(p?.categories?.id) categories.set(p.categories.id,p.categories)
  }
  return { regions:[...regions], categories:[...categories.values()] }
}
export function timeline(entries,{region='',category='',query='',oldest=false}={}) {
  const term=query.trim().toLowerCase()
  return entries.filter(row=>{
    const p=row.products, maker=p?.producers, kind=p?.categories
    return (!region || maker?.emirate===region) && (!category || kind?.id===category) &&
      [p?.name,p?.name_ar,maker?.business_name,maker?.business_name_ar,kind?.name,kind?.name_ar,
       row.personal_note,row.memory,row.festival_name,row.discovery_location].join(' ').toLowerCase().includes(term)
  }).sort((a,b)=>(oldest?1:-1)*(journalDay(a).localeCompare(journalDay(b)) || a.saved_at.localeCompare(b.saved_at)))
}
