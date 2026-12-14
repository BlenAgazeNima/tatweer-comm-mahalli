import { useLanguage, t, localized } from './Locale'
import { useEffect, useState } from 'react'
import { MemoryReview } from './Memories'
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
  const [confirmation, setConfirmation] = useState(false)
  return <>
    {confirmation && !auth.user && <section className="mah-panel" role="status">
      <h2 tabIndex={-1} ref={node=>{node?.focus()}}>{t("Check your email")}</h2>
      <p>{t("Open your confirmation link, then return to this tab to review and submit your business details. Keep this tab open to save your place.")}</p>
      <a href="/signin" target="_blank" rel="noopener noreferrer">{t("Sign in after verification")}</a>
      <button className="toggle" onClick={()=>setConfirmation(false)}>{t("Use a different email")}</button>
    </section>}
    <div hidden={confirmation && !auth.user}>
    <Form className="mah-panel business-form" label={auth.user ? 'Submit application' : 'Create account and continue'} action={async (fields, form) => {
    const { email, password, ...body } = Object.fromEntries(fields)
    if (!auth.user) {
      const result = await auth.signUp(email, password)
      if (!result.session) {
        form.elements.password.value = ''
        setConfirmation(true)
      }
      return ''
    }
    if (auth.role !== 'customer') throw new Error('Wait for your account to finish loading.')
    delete body.permission
    const response = await api.post('/api/producer/register', body)
    await auth.refreshProfile()
    return response.message
  }}>
    <h2>{t("Business details")}</h2>
    <label>{t("Business name")}<input name="business_name" required minLength={2} maxLength={150} /></label>
    <label>{t("Business name in Arabic")}<input name="business_name_ar" dir="rtl" maxLength={150} /></label>
    <label className="wide">{t("Description")}<textarea name="description" placeholder={t("What do you make and where did your business begin?")} required minLength={10} maxLength={2000} /></label>
    <label>{t("Emirate")}<select name="emirate" required defaultValue=""><option value="" disabled>{t("Choose an emirate")}</option>{emirates.map(item => <option key={item} value={item}>{t(item)}</option>)}</select></label>
    <label>{t("City")}<input name="city" required minLength={2} maxLength={100} /></label>
    <h2>{t("Contact details")}</h2>
    <label>{t("Contact name")}<input name="contact_name" required minLength={2} maxLength={100} /></label>
    <label>{t("Contact phone")}<input name="contact_phone" type="tel" maxLength={30} /></label>
    <label>{t("Registration number")}<input name="business_registration_number" maxLength={100} /></label>
    <label className="wide">{t("Additional information")}<textarea name="additional_information" maxLength={2000} /></label>
    {!auth.user ? <>
      <h2>{t("Account details")}</h2>
      <label>{t("Email")}<input type="email" name="email" autoComplete="email" required /></label>
      <label>{t("Password")}<input type="password" name="password" required minLength={8} autoComplete="new-password" placeholder={t("At least 8 characters")} /></label>
      <p className="wide">{t("Only your email and password are used to create your account. Your business details stay in this tab until you submit them.")}</p>
    </> : <label className="permission wide"><input type="checkbox" name="permission" required/>{t("I agree to share these details with Mahalli for review and publish my business profile if approved.")}</label>}
    </Form></div>
  </>
}

export function Producer() {
  const [revision, setRevision] = useState(0)
  useLanguage()
  const overview = useResource('/api/dashboard/overview')
  return <Resource resource={overview}>{data => <>
    <section className="business-intro"><div>
      <small>{[data.business.city,data.business.emirate].filter(Boolean).join(' · ') || 'Business profile'}</small>
      <h2>{data.business.business_name}</h2><p>{t("Business approval")}</p><span className="badge">{t(data.business.status)}</span>
    </div>{canPublish(data.business) && <Link to="/producer/stories#publish">{t("Share a heritage story ↗")}</Link>}</section>
    {data.business.status === 'approved' && data.business.listing_type !== 'demo'
      ? <ApprovedWorkspace overview={data} onChange={overview.reload} />
      : <>
        {canContribute(data.business) && <>
          <p className="studio-note">{t("Prepare your photos and product details here. ")}{t(data.business.listing_type === 'demo' ? 'Demo listings stay in draft.' : 'You can publish listings once your business is approved.')}</p>
          <Products draftsOnly onDraft={()=>setRevision(n=>n+1)} /><Channels revision={revision}/>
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
    <details open className="mah-panel" id="publish" ref={element=>{
      if (element && window.location.hash === '#publish' && !element.dataset.reached) {
        element.dataset.reached = 'true'
        element.scrollIntoView()
      }
    }}><summary>{t("Share a heritage story")}</summary>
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
    </details> : <p>{t("Story publishing is unavailable for this business status.")}</p>}</Resource>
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
  return <><div className="mah-tabs" aria-label={t("Producer sections")}>{['Overview', 'Products', 'Purchase channels', 'Demand'].map(item =>
    <button key={item} type="button" aria-pressed={tab === item} onClick={() => setTab(item)}>{t(item)}</button>
  )}</div>
    {tab === 'Overview' && <><div className="mah-tabs"><button className="mah-button" onClick={() => setTab('Products')}>{t("+ Add a product")}</button><button type="button" onClick={onChange}>{t("Refresh overview")}</button></div><dl className="mah-metrics">{Object.entries(overview.overview).map(([key, value]) => <div key={key}><dt>{t(key.replaceAll('_', ' '))}</dt><dd>{value}</dd></div>)}</dl>
      <h2>{t("Product interest")}</h2>
      <p>{t("Passport saves are current. Views and purchase clicks are historical totals. Mahalli has paused collection of new views and clicks.")}</p>
      {overview.product_performance.length ? <div className="performance"><table><thead><tr><th>{t("Product")}</th><th>{t("Views")}</th><th>{t("Purchase clicks")}</th><th>{t("Saves")}</th></tr></thead>
        <tbody>{overview.product_performance.map(item => <tr key={item.id}><th scope="row">{localized(item, 'name')}</th><td>{item.views}</td><td>{item.purchase_clicks}</td><td>{item.saves}</td></tr>)}</tbody>
      </table></div> : <p>{t("Once you add products, you’ll see which ones people save here.")}</p>}</>}
    {tab === 'Products' && <Products />}
    {tab === 'Purchase channels' && <Channels />}
    {tab === 'Demand' && <Demand />}
  </>
}

function ProductForm({ product, categories, onSave }) {
  useLanguage()
  const label = product ? 'Save changes' : 'Create draft'
  return <Form className="business-form" label={label} action={async (fields, form) => {
    const { file, ...body } = Object.fromEntries(fields)
    if (file?.size > 4 * 1024 * 1024) throw new Error('Choose an image up to 4 MB.')
    for (const key of ['name_ar', 'description_ar', 'origin', 'cultural_significance']) body[key] = optional(body[key])
    for (const key of ['ingredients', 'flavors', 'tags', 'festival_names']) body[key] = csv(body[key])
    if ('price' in body) body.price = amount(body.price)
    body.is_available = fields.has('is_available')
    const response = product ? await api.patch(`${productPath}/${product.id}`, body) : await api.post(productPath, body)
    if (!product) form.reset()
    if (file?.size) {
      try {
        await api.upload('/api/producer/images/' + response.product.id, file)
      } catch (error) {
        onSave()
        throw new Error('Draft saved. Open the listing to retry the image upload. ' + error.message)
      }
    }
    onSave()
    return response.message
  }}>
    <h3 className="wide">{t("The essentials")}</h3>
    <label>{t("Product name")}<input name="name" defaultValue={product?.name} minLength={2} maxLength={150} required /></label>
    <label>{t("Name in Arabic")}<input name="name_ar" dir="rtl" defaultValue={product?.name_ar || ''} maxLength={150} /></label>
    {!product && <label className="wide">{t("Product photo (JPEG, PNG or WebP, up to 4 MB)")}<input type="file" name="file" accept="image/jpeg,image/png,image/webp"/></label>}
    <label>{t("Description")}<textarea name="description" defaultValue={product?.description} minLength={10} required /></label>
    <label>{t("Description in Arabic")}<textarea name="description_ar" dir="rtl" defaultValue={product?.description_ar || ''} /></label>
    <label>{t("Category")}<select name="category_id" defaultValue={product?.category_id || ''} required><option value="">{t("Choose a category")}</option>{categories.map(item => <option key={item.id} value={item.id}>{localized(item, 'name')}</option>)}</select></label>
    {!product?.product_variants?.length && <label>{t("Price (AED)")}<input name="price" type="number" min="0" step=".01" max="99999999.99" defaultValue={product?.price ?? ''} /></label>}
    <h3 className="wide">{t("The story behind your product")}</h3>
    <label>{t("Origin")}<input name="origin" defaultValue={product?.origin || ''} maxLength={150} /></label>
    <label>{t("Cultural significance")}<textarea name="cultural_significance" defaultValue={product?.cultural_significance || ''} maxLength={2000} /></label>
    {Object.entries({ ingredients: 'Ingredients', flavors: 'Flavours', tags: 'Tags', festival_names: 'Festival names' }).map(([key, title]) =>
      <label key={key}>{t(title)}{t(" (comma-separated)")}<input name={key} defaultValue={product?.[key]?.join(', ') || ''} maxLength={2000} /></label>)}
    <label className="mah-check"><input name="is_available" type="checkbox" defaultChecked={product?.is_available !== false} />{t(" Available")}</label>
  </Form>
}

function Products({ draftsOnly = false, onDraft }) {
  useLanguage()
  const [filter,setFilter] = useState('all')
  const resource = useResource(productPath)
  const categories = useResource('/api/categories')
  return <Resource resource={categories}>{classification => <>
    <details className="mah-panel"><summary>{t("+ Add a product")}</summary>
      {!draftsOnly && <p>{t("Create a draft with a photo, then open the listing below to publish it.")}</p>}
      <ProductForm categories={classification.categories} onSave={()=>{setFilter('draft'); resource.reload(); onDraft?.()}} /></details>
    <h2>{t("My listings")}</h2>
    <p>{t(draftsOnly ? 'Drafts stay private until your business is approved and you publish them.' : 'Your business is approved. Publish a draft directly when it is ready.')}</p>
    <div className="mah-tabs">{['all','draft','published','archived'].map(value=><button key={value} aria-pressed={filter===value} onClick={()=>setFilter(value)}>{t(value)}</button>)}</div>
    <Resource resource={resource}>{data => data.products.some(item=>filter==='all'||item.status===filter) ? data.products.filter(item=>filter==='all'||item.status===filter).map(product => <details className="mah-panel" key={product.id}>
      <summary>{localized(product, 'name')} <span className="badge">{t(product.status)}</span></summary>
      {product.image_url && <img className="listing-photo" src={product.image_url} alt={product.name}/>}
      {product.status !== 'archived' && <><ProductForm product={product} categories={classification.categories} onSave={resource.reload} />
        <Form label="Upload image" action={async fields => {
          const file = fields.get('file')
          if (!file.size || file.size > 4 * 1024 * 1024) throw new Error('Choose an image up to 4 MB.')
          const response = await api.upload(`/api/producer/images/${product.id}`, file)
          resource.reload()
          return response.message
        }}><label>{t("Product image")}<input type="file" name="file" accept="image/jpeg,image/png,image/webp" required /></label></Form></>}
      {!draftsOnly && <Form label="Change status" action={async fields => {
        await api.patch(`${productPath}/${product.id}/status`, { status: fields.get('status') })
        resource.reload()
      }}><label>{t("Listing status")}<select name="status" defaultValue={product.status}>{['draft', 'published', 'archived'].map(status => <option key={status} value={status}>{t(status)}</option>)}</select></label></Form>}
    </details>) : <p>{t("No listings in this view.")}</p>}</Resource>
  </>}</Resource>
}

function Channels({ revision = 0 }) {
  useLanguage()
  const resource = useResource(channelPath)
  const products = useResource(productPath)
  useEffect(()=>{ if (revision) products.reload() }, [revision])
  return <><h2>{t("Purchase channels")}</h2><Resource resource={products}>{data => <Form label="Add channel" action={async (fields, form) => {
    const body = Object.fromEntries(fields)
    const response = await api.post(channelPath, { ...body, product_id: optional(body.product_id), is_primary: fields.has('is_primary') })
    form.reset()
    resource.reload()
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
      resource.reload()
    }} />
  </article>) : <p>{t("No purchase channels have been added.")}</p>}</Resource></>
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
      <button aria-pressed={memories} onClick={()=>setMemories(true)}>{t("Community memories")}</button>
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

