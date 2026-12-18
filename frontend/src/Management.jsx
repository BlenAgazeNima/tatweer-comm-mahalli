import { LinkFields, readLinks, saveLinks, ImportCatalogue } from './StoreTools'
import { useLanguage, t, localized } from './Locale'
import { useEffect, useState } from 'react'
import { MemoryReview } from './Memories'
import { FestivalQR } from './FestivalQR'
import { Link } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import { api, apiRequest } from './services/api'
import { amount, emirates, Form, optional, Resource, useResource } from './App'

const productPath = '/api/producer/products'
const channelPath = '/api/producer/channels'
const csv = value => value.split(',').map(item => item.trim()).filter(Boolean)

export function ApplicationForm() {
  useLanguage()
  const auth = useAuth()
  const [sent, setSent] = useState('')
  const verified = !!auth.user?.email_confirmed_at
  if (!verified) return <section className="verify-producer">
    <h1>{t(sent || auth.user ? 'Check your email' : 'Verify your email')}</h1>
    {sent || auth.user ? <div className="mah-panel" role="status">
      <p>{t('Open the link sent to ')}<strong dir="ltr">{sent || auth.user.email}</strong>{t(' to continue your producer application.')}</p>
      <p>{t('You can open it on another device. Check your spam folder if it is missing.')}</p>
      {!auth.user && <button type="button" onClick={()=>setSent('')}>{t('Use a different email')}</button>}
    </div> : <>
      <p>{t('Help visitors find your shop after Al Dhafra’s festivals. Verify your email to start your business profile.')}</p>
      <Form className="mah-panel business-form" label="Send verification link" action={async fields=>{
        const email = fields.get('email').trim()
        await auth.verifyProducerEmail(email)
        setSent(email)
        return ''
      }}>
        <label className="wide">{t('Email')}<input name="email" type="email" autoComplete="email" required/></label>
      </Form>
    </>}
  </section>
  const needsPassword = auth.user.user_metadata?.producer_setup === true
  return <>
    <h1>{t('Tell us about your business')}</h1>
    <p>{t('Verified email')} · <bdi>{auth.user.email}</bdi></p>
    <p>{t('Submit your application for review. Once approved, you can list products and share heritage stories.')}</p>
    <Form className="mah-panel business-form" label="Submit application" action={async fields => {
    const storeLinks = readLinks(fields)
    const { password, permission, ...body } = Object.fromEntries(fields)
    if (auth.role !== 'customer') throw new Error('Wait for your account to finish loading.')
    if (needsPassword) await auth.setProducerPassword(password)
    const response = await api.post('/api/producer/register', body)
    try { await saveLinks(storeLinks) }
    catch { sessionStorage.setItem("storeLinkError","1") }
    await auth.refreshProfile()
    return response.message
  }}>
    <h2>{t("Business details")}</h2>
    <label>{t("Business name")}<input name="business_name" required minLength={2} maxLength={150} /></label>
    <label>{t("Business name in Arabic")}<input name="business_name_ar" dir="rtl" maxLength={150} /></label>
    <label className="wide">{t("Description")}<textarea name="description" placeholder={t("What do you make and where did your business begin?")} required minLength={10} maxLength={2000} /></label>
    <label>{t("Emirate")}<select name="emirate" required defaultValue=""><option value="" disabled>{t("Choose an emirate")}</option>{emirates.map(item => <option key={item} value={item}>{t(item)}</option>)}</select></label>
    <label>{t("City")}<input name="city" required minLength={2} maxLength={100} /></label>
    <LinkFields store/>
    <h2>{t("Contact details")}</h2>
    <label>{t("Contact name")}<input name="contact_name" required minLength={2} maxLength={100} /></label>
    <label>{t("Contact phone")}<input name="contact_phone" type="tel" maxLength={30} /></label>
    <label>{t("Registration number")}<input name="business_registration_number" maxLength={100} /></label>
    <label className="wide">{t("Additional information")}<textarea name="additional_information" maxLength={2000} /></label>
    {needsPassword && <label className="wide">{t('Create a password for future sign-ins')}<input name="password" type="password" required minLength={8} autoComplete="new-password" placeholder={t('At least 8 characters')}/></label>}
    <label className="permission wide"><input type="checkbox" name="permission" required/>{t("I agree to share these details with Mahalli for review and publish my business profile if approved.")}</label>
    </Form>
  </>
}

export function Producer() {
  const [storeError] = useState(()=>sessionStorage.getItem("storeLinkError"))
  useEffect(()=>{sessionStorage.removeItem("storeLinkError")},[])
  useLanguage()
  const overview = useResource('/api/dashboard/overview')
  return <Resource resource={overview}>{data => <>
    {storeError && <p role="alert">{t("Application saved. Please add your store links again.")}</p>}
    <section className="business-intro"><div>
      <small>{[data.business.city,data.business.emirate].filter(Boolean).join(' · ') || 'Business profile'}</small>
      <h2>{localized(data.business,'business_name')}</h2><p>{t("Business approval")}</p><span className="badge">{t(data.business.status)}</span>
    </div>{canPublish(data.business) && <Link className="mah-button" to="/producer/stories#publish">{t("Share a heritage story ↗")}</Link>}</section>
    {data.business.status === 'approved' && data.business.listing_type !== 'demo'
      ? <ApprovedWorkspace overview={data} onChange={overview.reload} />
      : <>
        {canContribute(data.business) && <>
          <p className="studio-note">{t("Prepare your photos and product details here. ")}{t(data.business.listing_type === 'demo' ? 'Demo listings stay in draft.' : 'You can publish listings once your business is approved.')}</p>
          <Products draftsOnly/>
        </>}
        <ApplicationStatus />
      </>}
  </>}</Resource>
}

function canPublish(business) { return business.status === 'approved' && business.listing_type !== 'demo' }

function canContribute(business) {
  return ['pending', 'approved'].includes(business.status)
}

export function StoryComposer({ onPublish }) {
  useLanguage()
  const overview = useResource('/api/dashboard/overview')
  return <Resource resource={overview}>{({ business }) => canPublish(business) ?
    <section className="mah-panel story-compose" id="publish" ref={element=>{
      if (element && window.location.hash === '#publish' && !element.dataset.reached) {
        element.dataset.reached = 'true'
        element.scrollIntoView()
      }
    }}><h2>{t("Share a heritage story")}</h2>
      <p>{t("Your story will be public under ")}{business.business_name}.</p>
      <Form className="business-form" label="Publish story" action={async (fields, form) => {
        const { file, ...story } = Object.fromEntries(fields)
        if (file.size > 4 * 1024 * 1024) throw new Error('Choose a cover up to 4 MB.')
        if (file.size) await apiRequest('/api/stories/with-cover', { method: 'POST', body: fields })
        else await api.post('/api/stories', story)
        form.reset()
        onPublish()
        return 'Your story is live.'
      }}>
        <label className="wide">{t("Title")}<input name="title" required minLength={3} maxLength={150}/></label>
        <label className="wide">{t("Cover photo (optional, up to 4 MB)")}<input type="file" name="file" accept="image/jpeg,image/png,image/webp"/></label>
        <label className="wide">{t("Short introduction")}<textarea name="summary" required minLength={10}/></label>
        <label className="wide">{t("Story")}<textarea rows={8} name="content" placeholder={t("Share a tradition, recipe or craft passed down in your community.")} required minLength={30}/></label>
      </Form>
    </section> : <section className="mah-panel">
      <h2>{t("Share a heritage story")}</h2>
      <p>{t(business.listing_type === 'demo' ? 'Demo accounts cannot publish stories.' : business.status === 'pending' ? 'You can publish stories once an admin approves your business.' : 'Story publishing is unavailable for this business status.')}</p>
      <Link to="/producer">{t('Business approval')}</Link>
    </section>}</Resource>
}

function ApplicationStatus() {
  useLanguage()
  const application = useResource('/api/producer/application')
  return <Resource resource={application}>{({ application: item }) => item ? <div className="mah-panel">
    <h3>{t("Application")}</h3><p>{item.producers?.description}</p>
    {item.admin_notes && <p>{t("Review notes · ")}{item.admin_notes}</p>}
    {item.created_at && <p>{t("Submitted ")}{new Date(item.created_at).toLocaleDateString()}</p>}
  </div> : <p>{t("This business has no submitted application. Demo accounts cannot be approved.")}</p>}</Resource>
}

function ApprovedWorkspace({ overview, onChange }) {
  useLanguage()
  const [tab, setTab] = useState('Overview')
  const [startNew,setStartNew] = useState(false)
  return <><div className="mah-tabs" aria-label={t("Producer sections")}>{['Overview', 'Products', 'Festival QR code', 'Purchase channels', 'Customer wishes', 'Demand'].map(item =>
    <button key={item} type="button" aria-pressed={tab === item} onClick={() => {setStartNew(false); setTab(item); if(item==='Overview') onChange()}}>{t(item)}</button>
  )}</div>
    {tab === 'Overview' && <><div className="mah-tabs"><button className="mah-button" onClick={() => {setStartNew(true); setTab('Products')}}>{t("+ Add a product")}</button><button type="button" onClick={onChange}>{t("Refresh overview")}</button></div><dl className="mah-metrics">{Object.entries(overview.overview).map(([key, value]) => <div key={key}><dt>{t(key.replaceAll('_', ' '))}</dt><dd>{value}</dd></div>)}</dl>
      <h2>{t("Product interest")}</h2>
      <p>{t("Passport saves are current. Views and purchase clicks are historical totals. Mahalli has paused collection of new views and clicks.")}</p>
      {overview.product_performance.length ? <div className="performance"><table><thead><tr><th>{t("Product")}</th><th>{t("Views")}</th><th>{t("Purchase clicks")}</th><th>{t("Saves")}</th></tr></thead>
        <tbody>{overview.product_performance.map(item => <tr key={item.id}><th scope="row">{localized(item, 'name')}</th><td>{item.views}</td><td>{item.purchase_clicks}</td><td>{item.saves}</td></tr>)}</tbody>
      </table></div> : <p>{t("Once you add products, you’ll see which ones people save here.")}</p>}</>}
    {tab === 'Products' && <Products startNew={startNew} />}
    {tab === 'Festival QR code' && <FestivalQR shop={overview.business}/>}
    {tab === 'Purchase channels' && <Channels />}
    {tab === 'Customer wishes' && <WishInbox />}
    {tab === 'Demand' && <Demand />}
  </>
}

function ProductForm({ product, categories, channels, onSave }) {
  const [version,resetLinks] = useState(0)
  useLanguage()
  const label = product ? 'Save changes' : 'Create draft'
  return <Form className="business-form" label={label} action={async (fields, form) => {
    const links = readLinks(fields).filter(link=>!channels.some(c=>c.url===link.url))
    const { file, ...body } = Object.fromEntries(fields)
    if (file?.size > 4 * 1024 * 1024) throw new Error('Choose an image up to 4 MB.')
    for (const key of ['name_ar', 'description_ar', 'origin', 'cultural_significance']) body[key] = optional(body[key])
    for (const key of ['ingredients', 'flavors', 'tags', 'festival_names']) body[key] = csv(body[key])
    if ('price' in body) body.price = amount(body.price)
    body.is_available = fields.has('is_available')
    const response = product ? await api.patch(`${productPath}/${product.id}`, body) : await api.post(productPath, body)
    const id = response.product.id
    const tasks = [saveLinks(links,id)]
    if (file?.size) tasks.push(api.upload('/api/producer/images/' + id, file))
    const results = await Promise.allSettled(tasks)
    if (!product) form.reset()
    else form.elements.file.value = ''
    resetLinks(n=>n+1)
    onSave(id,results.some(r=>r.status==='rejected'))
    return response.message
  }}>
    <h3 className="wide">{t("The essentials")}</h3>
    <label>{t("Product name")}<input name="name" defaultValue={product?.name} minLength={2} maxLength={150} required /></label>
    <label>{t("Name in Arabic")}<input name="name_ar" dir="rtl" defaultValue={product?.name_ar || ''} maxLength={150} /></label>
    <label className="wide">{t("Product photo (JPEG, PNG or WebP, up to 4 MB)")}<input type="file" name="file" accept="image/jpeg,image/png,image/webp"/></label>
    <label>{t("Description")}<textarea name="description" defaultValue={product?.description} minLength={10} required /></label>
    <label>{t("Description in Arabic")}<textarea name="description_ar" dir="rtl" defaultValue={product?.description_ar || ''} /></label>
    <label>{t("Category")}<select name="category_id" defaultValue={product?.category_id || ''} required><option value="">{t("Choose a category")}</option>{categories.map(item => <option key={item.id} value={item.id}>{localized(item, 'name')}</option>)}</select></label>
    {!product?.product_variants?.length && <label>{t("Price (AED)")}<input name="price" type="number" min="0" step=".01" max="99999999.99" defaultValue={product?.price ?? ''} /></label>}
    <LinkFields key={version} channels={channels}/>
    <details className="wide extra-fields"><summary>{t("Product details (optional)")}</summary>
    <label>{t("Origin")}<input name="origin" defaultValue={product?.origin || ''} maxLength={150} /></label>
    {product?.cultural_significance && <label>{t("Cultural significance")}<textarea name="cultural_significance" defaultValue={product?.cultural_significance || ''} maxLength={2000} /></label>}
    {Object.entries({ ingredients: 'Ingredients', flavors: 'Flavours', tags: 'Tags', festival_names: 'Festival names' }).map(([key, title]) =>
      <label key={key}>{t(title)}{t(" (comma-separated)")}<input name={key} defaultValue={product?.[key]?.join(', ') || ''} maxLength={2000} /></label>)}
    </details>
    <label className="mah-check"><input name="is_available" type="checkbox" defaultChecked={product?.is_available !== false} />{t(" Available")}</label>
  </Form>
}

function Products({ draftsOnly = false, startNew = false }) {
  useLanguage()
  const [filter,setFilter] = useState('all')
  const [editing,setEditing] = useState(startNew?'new':null)
  const [notice,setNotice]=useState("")
  const [removing,setRemoving] = useState(null)
  const resource = useResource(productPath)
  const categories = useResource('/api/categories')
  const channels = useResource(channelPath)
  const reload = ()=>{ resource.reload(); channels.reload() }
  function saved(id,failed) {
    setNotice(failed?"Product saved. Check the photo and links and retry any missing items.":"")
    setFilter('draft')
    setEditing(failed?id:null)
    reload()
  }
  return <Resource resource={categories}>{classification => <Resource resource={channels}>{sales =>
    <Resource resource={resource}>{data=>{
      const store = sales.channels.filter(c=>c.is_active && !c.product_id)
      const visible=data.products.filter(p=>filter==='all'?p.status!=='archived':p.status===filter)
      return <>
        <details className="mah-panel"><summary>{t('Store links')} ({store.length})</summary>
          <p>{t('These links appear on your store and all your products after approval.')}</p>
          <Channels onChange={channels.reload}/>
        </details>
        <details className="mah-panel" open={editing==='new'} onToggle={e=>{
          if(e.currentTarget.open) setEditing('new')
          else setEditing(old=>old==='new'?null:old)
        }}><summary>{t('+ Add a product')}</summary>
          <ProductForm categories={classification.categories} channels={store} onSave={saved}/>
        </details>
        <ImportCatalogue categories={classification.categories} products={data.products} onDone={()=>saved()}/>
        <h2>{t('My listings')}</h2>{notice && <p role='alert'>{t(notice)}</p>}
        <p>{t(draftsOnly ? 'Drafts stay private until your business is approved and you publish them.' : 'Your business is approved. Publish a draft directly when it is ready.')}</p>
        <div className="mah-tabs">{['all','draft','published','archived'].map(value=><button key={value} aria-pressed={filter===value} onClick={()=>setFilter(value)}>{t(value==='all'?'Current listings':value)}</button>)}</div>
        {!visible.length && <p>{t('No listings in this view.')}</p>}
        {visible.map(product=>{
          const links=sales.channels.filter(c=>c.is_active && (!c.product_id || c.product_id===product.id))
          const change = async status=>{
            await api.patch(productPath+'/'+product.id+'/status',{status})
            setRemoving(null)
            setEditing(null)
            setFilter(status==='archived'?'all':status)
            reload()
            return ''
          }
          const draft=product.status==='draft'
          return <article className="mah-panel listing-editor" key={product.id}>
            <div className="listing-head">
              {product.image_url && <img src={product.image_url} alt=""/>}
              <div><span className="badge">{t(product.status)}</span>
                <h3>{localized(product,'name')}</h3>
                <p>{product.price!=null && 'AED '+product.price+' · '}{links.length ? links.map(l=>l.label).join(' · ') : t('Add a purchase link before publishing.')}</p>
              </div>
            </div>
            <div className="listing-actions">
              {product.status!=='archived' && <button type="button" aria-expanded={editing===product.id} onClick={()=>setEditing(editing===product.id?null:product.id)}>{t(editing===product.id?'Close form':'Edit product')}</button>}
              {draft && editing!==product.id && !draftsOnly && !!links.length && <Form label="Publish product" action={()=>change('published')}/>}
              {!draft && <Form label={product.status==='published'?'Unpublish':'Restore draft'} action={()=>change('draft')}/>}
              {draft && <button type="button" className="remove-draft" onClick={()=>setRemoving(product.id)}>{t('Delete draft')}</button>}
            </div>
            {removing===product.id && <div className="delete-draft" role="group">
              <p>{t('Move this draft to the archive? You can restore it later.')}</p>
              <button type="button" onClick={()=>setRemoving(null)}>{t('Cancel')}</button>
              <Form label="Confirm deletion" action={()=>change('archived')}/>
            </div>}
            {editing===product.id && product.status!=='archived' && <ProductForm product={product} categories={classification.categories} channels={links} onSave={(id,failed)=>{if(!failed)setEditing(null); setNotice(failed?"Product saved. Check the photo and links and retry any missing items.":"Saved."); reload()}}/>}
            {product.status==='published' && <details className="extra-fields">
              <summary>{t('Product story (optional)')}</summary>
              {product.story_status ? <span className="badge">{t(product.story_status)}</span> :
              <Form label="Submit for review" className="business-form" action={async fields=>{
                await api.post(productPath+'/'+product.id+'/story',{content:fields.get('content'),consent:fields.has('consent')})
                resource.reload()
                return 'Submitted'
              }}>
                <label className="wide">{t('The story behind your product')}<textarea name="content" required minLength={30} rows={6}/></label>
                <label className="wide permission"><input type="checkbox" name="consent" required/>{t('I agree to publish this story under my business name in Our heritage after admin approval.')}</label>
              </Form>}
            </details>}
          </article>
        })}
      </>
    }}</Resource>}
  </Resource>}</Resource>
}

function Channels({ onChange }) {
  useLanguage()
  const resource = useResource(channelPath)
  const products = useResource(productPath)

  return <><h2>{t("Purchase channels")}</h2><Resource resource={products}>{data => <Form label="Add channel" action={async (fields, form) => {
    const body = Object.fromEntries(fields)
    const response = await api.post(channelPath, { ...body, product_id: optional(body.product_id), is_primary: fields.has('is_primary') })
    form.reset()
    resource.reload(); onChange?.()
    return response.message
  }}>
    <label>{t("Product")}<select name="product_id"><option value="">{t("All products")}</option>{data.products.filter(item => item.status !== 'archived').map(item => <option key={item.id} value={item.id}>{localized(item, 'name')}</option>)}</select></label>
    <label>{t("Channel type")}<select name="channel_type">{['website', 'whatsapp', 'instagram', 'noon', 'amazon', 'marketplace', 'other'].map(item => <option key={item} value={item}>{t(item)}</option>)}</select></label>
    <label>{t("Label")}<input name="label" required minLength={2} maxLength={100} /></label>
    <label>{t("HTTPS URL")}<input name="url" type="url" required /></label>
    <label className="mah-check"><input name="is_primary" type="checkbox" />{t(" Primary channel")}</label>
  </Form>}</Resource>
  <Resource resource={resource}>{data => data.channels.length ? data.channels.map(item => <article className="mah-panel" key={item.id}>
    <h3>{item.label}</h3><a href={item.url} rel="noopener noreferrer" target="_blank">{item.url}</a><p>{item.product_id ? products.data?.products.find(p=>p.id===item.product_id)?.name : t("All products")}</p><p>{t(item.channel_type)} · {t(item.is_active ? 'Active' : 'Inactive')}</p>
    <Form label={item.is_active ? 'Deactivate' : 'Activate'} action={async () => {
      await api.patch(`${channelPath}/${item.id}/status`, { is_active: !item.is_active })
      resource.reload(); onChange?.()
    }} />
  </article>) : <p>{t("No purchase channels have been added.")}</p>}</Resource></>
}

function WishInbox() {
  useLanguage()
  const inbox = useResource('/api/wishes/inbox')
  return <section>
    <div className="wish-heading"><h2>{t('Customer wishes')}</h2>
      <button className="mah-button" onClick={inbox.reload}>{t('Refresh')}</button></div>
    <p>{t('Suggest a product from your shop. The customer decides whether it fulfils their wish.')}</p>
    <Resource resource={inbox}>{({wishes,shops,products})=>wishes.length ?
      <div className="wish-items">{wishes.map(w=>{
        const available=products.filter(p=>p.producer_id===w.recipient_id)
        const budget=[w.preferred_price_min!=null && t('Minimum AED')+' '+w.preferred_price_min,
          w.preferred_price_max!=null && t('Maximum AED')+' '+w.preferred_price_max].filter(Boolean)
        return <article className="mah-panel" key={w.id}>
          <small>{localized(shops.find(s=>s.id===w.recipient_id),'business_name')}</small>
          <h3 dir="auto">{w.product_name}</h3>
          <p dir="auto">{w.description}</p>
          <p>{[t(w.emirate),t({either:'Either',delivery:'Delivery',physical_store:'Physical store'}[w.preferred_purchase_method]),...budget].join(' · ')}</p>
          {available.length ? <Form label={w.suggested_product_id?'Update suggestion':'Suggest product'} action={async fields=>{
            await api.patch('/api/wishes/'+w.id+'/suggestion',{product_id:fields.get('product_id')})
            inbox.reload()
            return 'Suggestion sent.'
          }}>
            <label>{t('Suggested product')}<select name="product_id" required defaultValue={available.some(p=>p.id===w.suggested_product_id)?w.suggested_product_id:''}>
              <option value="" disabled>{t('Choose a product')}</option>
              {available.map(p=><option value={p.id} key={p.id}>{localized(p,'name')}</option>)}
            </select></label>
          </Form> : <p>{t('Publish an available product in Products to suggest it here.')}</p>}
        </article>
      })}</div> : <p>{t('No active wishes have been sent to your shop yet.')}</p>}</Resource>
  </section>
}

function Demand() {
  useLanguage()
  const resource = useResource('/api/dashboard/demand')
  const categories = useResource('/api/categories')
  return <Resource resource={resource}>{data => <>
    <p>{data.message}</p><h3>{t("By emirate")}</h3>
    {data.geographic_demand.length ? <ul>{data.geographic_demand.map((item, index) => <li key={index}>{t(item.emirate)} · {item.unique_customers}{t(" customers")}</li>)}</ul> : <p>{t("No groups meet the privacy threshold.")}</p>}
    <h3>{t("By relevant category")}</h3>
    {data.relevant_category_demand.length ? <ul>{data.relevant_category_demand.map((item, index) => <li key={index}>{item.category_name || categories.data?.categories.find(category => category.id === item.category_id)?.name || 'Category'} {item.emirate && `· ${item.emirate}`} · {item.unique_customers}{t(" customers")}</li>)}</ul> : <p>{t("No relevant groups meet the privacy threshold.")}</p>}
  </>}</Resource>
}

export function Admin() {
  useLanguage()
  const [memories, setMemories] = useState(false)
  return <>
    <div className="mah-tabs" role="group" aria-label={t("Review queue")}>
      <button aria-pressed={!memories} onClick={()=>setMemories(false)}>{t("Applications")}</button>
      <button aria-pressed={memories} onClick={()=>setMemories(true)}>{t("Memories and product stories")}</button>
    </div>
    {memories ? <MemoryReview/> : <Applications/>}
  </>
}

function Applications() {
  useLanguage()
  const [status, setStatus] = useState('pending')
  const [query, setQuery] = useState('')
  const resource = useResource(`/api/admin/applications?status=${status}`)
  useEffect(()=>{
    const refresh = ()=>{if(document.visibilityState==='visible') resource.reload()}
    window.addEventListener('focus',refresh)
    const timer = setInterval(refresh,30000)
    return ()=>{clearInterval(timer);window.removeEventListener('focus',refresh)}
  },[status])
  return <><p>{t("Approve each business once. Approved producers publish their own listings.")}</p><button className="mah-button" onClick={resource.reload}>{t("Refresh applications")}</button><div className="review-tools"><h2>{t("Producer applications")}</h2>
    <input aria-label={t("Search applications")} type="search" placeholder={t("Business, contact or city")} value={query} onChange={e=>setQuery(e.target.value)}/>
    <label>{t("Application status")}<select value={status} onChange={event => {setStatus(event.target.value);setQuery('')}}>{['pending', 'approved', 'rejected', 'suspended'].map(item => <option key={item} value={item}>{t(item)}</option>)}</select></label></div>
    <Resource resource={resource}>{data => {
      const matches = data.applications.filter(item=>[item.producers?.business_name,item.producers?.city,item.contact_name,item.contact_email].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
      return matches.length ? matches.map(item => <article className="mah-panel review-card" key={item.id}>
      <small>{t(status)} · {t(item.producers?.emirate)}</small>
      <h3>{item.producers?.business_name}</h3><p>{item.producers?.description}</p>
      <p>{[item.producers?.city, item.producers?.emirate, item.producers?.status].filter(Boolean).join(' · ')}</p>
      {item.store_links?.map(link=><p key={link.id}><a target="_blank" rel="noopener noreferrer" href={link.url}>{link.label} · {new URL(link.url).hostname}</a></p>)}
      <p>{[item.contact_name, item.contact_email, item.contact_phone].filter(Boolean).join(' · ')}</p>
      {item.business_registration_number && <p>{t("Registration · ")}{item.business_registration_number}</p>}
      <p>{item.additional_information}</p>{item.admin_notes && <p>{t("Review notes · ")}{item.admin_notes}</p>}
      {item.producers?.status === 'pending' && <Form label="Submit decision" action={async fields => {
        await api.patch(`/api/admin/applications/${item.id}/review`, { decision: fields.get('decision'), admin_notes: optional(fields.get('admin_notes')) })
        resource.reload()
      }}><label>{t("Decision")}<select name="decision" required defaultValue=""><option disabled value="">{t("Choose a decision")}</option><option value="approved">{t("Approve")}</option><option value="rejected">{t("Reject")}</option></select></label>
        <label>{t("Review notes (required for rejection)")}<textarea name="admin_notes" maxLength={2000} /></label></Form>}
    </article>) : <p className="empty-page">{t(query ? 'No matching applications.' : 'No applications with this status.')}</p>}}</Resource></>
}

