import { useState } from 'react'
import { MemoryReview } from './Memories'
import { Link } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import { api, apiRequest } from './services/api'
import { amount, emirates, Form, optional, Resource, useResource } from './App'

const productPath = '/api/producer/products'
const channelPath = '/api/producer/channels'
const csv = value => value.split(',').map(item => item.trim()).filter(Boolean)

export function ApplicationForm() {
  const auth = useAuth()
  const [confirmation, setConfirmation] = useState(false)
  return <>
    {confirmation && !auth.user && <section className="mah-panel" role="status">
      <h2 tabIndex={-1} ref={node=>{node?.focus()}}>Check your email</h2>
      <p>Open your confirmation link, then return to this tab to review and submit your business details. Keep this tab open to save your place.</p>
      <a href="/signin" target="_blank" rel="noopener noreferrer">Sign in after verification</a>
      <button className="toggle" onClick={()=>setConfirmation(false)}>Use a different email</button>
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
    <h2>Business details</h2>
    <label>Business name<input name="business_name" required minLength={2} maxLength={150} /></label>
    <label>Business name in Arabic<input name="business_name_ar" dir="rtl" maxLength={150} /></label>
    <label className="wide">Description<textarea name="description" placeholder="What do you make and where did your business begin?" required minLength={10} maxLength={2000} /></label>
    <label>Emirate<select name="emirate" required defaultValue=""><option value="" disabled>Choose an emirate</option>{emirates.map(item => <option key={item}>{item}</option>)}</select></label>
    <label>City<input name="city" required minLength={2} maxLength={100} /></label>
    <h2>Contact details</h2>
    <label>Contact name<input name="contact_name" required minLength={2} maxLength={100} /></label>
    <label>Contact phone<input name="contact_phone" type="tel" maxLength={30} /></label>
    <label>Registration number<input name="business_registration_number" maxLength={100} /></label>
    <label className="wide">Additional information<textarea name="additional_information" maxLength={2000} /></label>
    {!auth.user ? <>
      <h2>Account details</h2>
      <label>Email<input type="email" name="email" autoComplete="email" required /></label>
      <label>Password<input type="password" name="password" required minLength={8} autoComplete="new-password" placeholder="At least 8 characters" /></label>
      <p className="wide">Only your email and password are used to create your account. Your business details stay in this tab until you submit them.</p>
    </> : <label className="permission wide"><input type="checkbox" name="permission" required/>I agree to share these details with Mahalli for review and publish my business profile if approved.</label>}
    </Form></div>
  </>
}

export function Producer() {
  const overview = useResource('/api/dashboard/overview')
  return <Resource resource={overview}>{data => <>
    <section className="business-intro"><div>
      <small>{[data.business.city,data.business.emirate].filter(Boolean).join(' · ') || 'Business profile'}</small>
      <h2>{data.business.business_name}</h2><span className="badge">{data.business.status}</span>
    </div>{canContribute(data.business) && <Link to="/producer/stories#publish">Share a heritage story ↗</Link>}</section>
    {data.business.status === 'approved' && data.business.listing_type !== 'demo'
      ? <ApprovedWorkspace overview={data} onChange={overview.reload} />
      : <>
        {canContribute(data.business) && <>
          <p className="studio-note">Prepare your photos and product details here. {data.business.listing_type === 'demo' ? 'Demo listings stay in draft.' : 'You can publish listings once your business is approved.'}</p>
          <Products draftsOnly />
        </>}
        <ApplicationStatus />
      </>}
  </>}</Resource>
}

function canContribute(business) {
  return ['pending', 'approved'].includes(business.status)
}

export function StoryComposer({ onPublish }) {
  const overview = useResource('/api/dashboard/overview')
  return <Resource resource={overview}>{({ business }) => canContribute(business) ?
    <details open className="mah-panel" id="publish" ref={element=>{
      if (element && window.location.hash === '#publish' && !element.dataset.reached) {
        element.dataset.reached = 'true'
        element.scrollIntoView()
      }
    }}><summary>Share a heritage story</summary>
      <p>Your story will be public under {business.business_name}.</p>
      <Form className="business-form" label="Publish story" action={async (fields, form) => {
        const { file, ...story } = Object.fromEntries(fields)
        if (file.size > 5 * 1024 * 1024) throw new Error('Choose a cover up to 5 MB.')
        if (file.size) await apiRequest('/api/stories/with-cover', { method: 'POST', body: fields })
        else await api.post('/api/stories', story)
        form.reset()
        onPublish()
        return 'Your story is live.'
      }}>
        <label className="wide">Title<input name="title" required minLength={3} maxLength={150}/></label>
        <label className="wide">Cover photo (optional, up to 5 MB)<input type="file" name="file" accept="image/jpeg,image/png,image/webp"/></label>
        <label className="wide">Short introduction<textarea name="summary" required minLength={10} maxLength={500}/></label>
        <label className="wide">Story<textarea rows={8} name="content" placeholder="Share a tradition, recipe or craft passed down in your community." required minLength={30} maxLength={12000}/></label>
      </Form>
    </details> : <p>Story publishing is unavailable for this business status.</p>}</Resource>
}

function ApplicationStatus() {
  const application = useResource('/api/producer/application')
  return <Resource resource={application}>{({ application: item }) => item ? <div className="mah-panel">
    <h3>Application</h3><p>{item.producers?.description}</p>
    {item.admin_notes && <p>Review notes · {item.admin_notes}</p>}
    {item.created_at && <p>Submitted {new Date(item.created_at).toLocaleDateString()}</p>}
  </div> : <p>No application is linked to this business.</p>}</Resource>
}

function ApprovedWorkspace({ overview, onChange }) {
  const [tab, setTab] = useState('Overview')
  return <><div className="mah-tabs" aria-label="Producer sections">{['Overview', 'Products', 'Purchase channels', 'Demand'].map(item =>
    <button key={item} type="button" aria-pressed={tab === item} onClick={() => setTab(item)}>{item}</button>
  )}</div>
    {tab === 'Overview' && <><div className="mah-tabs"><button className="mah-button" onClick={() => setTab('Products')}>+ Add a product</button><button type="button" onClick={onChange}>Refresh overview</button></div><dl className="mah-metrics">{Object.entries(overview.overview).map(([key, value]) => <div key={key}><dt>{key.replaceAll('_', ' ')}</dt><dd>{value}</dd></div>)}</dl>
      <h2>Product interest</h2>
      <p>Passport saves are current. Views and purchase clicks are historical totals. Mahalli has paused collection of new views and clicks.</p>
      {overview.product_performance.length ? <div className="performance"><table><thead><tr><th>Product</th><th>Views</th><th>Purchase clicks</th><th>Saves</th></tr></thead>
        <tbody>{overview.product_performance.map(item => <tr key={item.id}><th scope="row">{item.name}</th><td>{item.views}</td><td>{item.purchase_clicks}</td><td>{item.saves}</td></tr>)}</tbody>
      </table></div> : <p>Once you add products, you’ll see which ones people save here.</p>}</>}
    {tab === 'Products' && <Products />}
    {tab === 'Purchase channels' && <Channels />}
    {tab === 'Demand' && <Demand />}
  </>
}

function ProductForm({ product, categories, onSave }) {
  const label = product ? 'Save changes' : 'Create draft'
  return <Form className="business-form" label={label} action={async (fields, form) => {
    const { file, ...body } = Object.fromEntries(fields)
    if (file?.size > 5 * 1024 * 1024) throw new Error('Choose an image up to 5 MB.')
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
    <h3 className="wide">The essentials</h3>
    <label>Product name<input name="name" defaultValue={product?.name} minLength={2} maxLength={150} required /></label>
    <label>Name in Arabic<input name="name_ar" dir="rtl" defaultValue={product?.name_ar || ''} maxLength={150} /></label>
    {!product && <label className="wide">Product photo (JPEG, PNG or WebP, up to 5 MB)<input type="file" name="file" accept="image/jpeg,image/png,image/webp"/></label>}
    <label>Description<textarea name="description" defaultValue={product?.description} minLength={10} maxLength={3000} required /></label>
    <label>Description in Arabic<textarea name="description_ar" dir="rtl" defaultValue={product?.description_ar || ''} maxLength={3000} /></label>
    <label>Category<select name="category_id" defaultValue={product?.category_id || ''} required><option value="">Choose a category</option>{categories.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
    {!product?.product_variants?.length && <label>Price (AED)<input name="price" type="number" min="0" step=".01" max="99999999.99" defaultValue={product?.price ?? ''} /></label>}
    <h3 className="wide">The story behind your product</h3>
    <label>Origin<input name="origin" defaultValue={product?.origin || ''} maxLength={150} /></label>
    <label>Cultural significance<textarea name="cultural_significance" defaultValue={product?.cultural_significance || ''} maxLength={2000} /></label>
    {Object.entries({ ingredients: 'Ingredients', flavors: 'Flavours', tags: 'Tags', festival_names: 'Festival names' }).map(([key, title]) =>
      <label key={key}>{title} (comma-separated)<input name={key} defaultValue={product?.[key]?.join(', ') || ''} maxLength={2000} /></label>)}
    <label className="mah-check"><input name="is_available" type="checkbox" defaultChecked={product?.is_available !== false} /> Available</label>
  </Form>
}

function Products({ draftsOnly = false }) {
  const resource = useResource(productPath)
  const categories = useResource('/api/categories')
  return <Resource resource={categories}>{classification => <>
    <details open className="mah-panel"><summary>Add a product</summary>
      {!draftsOnly && <p>Create a draft with a photo, then open the listing below to publish it.</p>}
      <ProductForm categories={classification.categories} onSave={resource.reload} /></details>
    <h2>My listings</h2>
    <Resource resource={resource}>{data => data.products.length ? data.products.map(product => <details className="mah-panel" key={product.id}>
      <summary>{product.name} <span className="badge">{product.status}</span></summary>
      {product.image_url && <img className="listing-photo" src={product.image_url} alt={product.name}/>}
      {product.status !== 'archived' && <><ProductForm product={product} categories={classification.categories} onSave={resource.reload} />
        <Form label="Upload image" action={async fields => {
          const file = fields.get('file')
          if (!file.size || file.size > 5 * 1024 * 1024) throw new Error('Choose an image up to 5 MB.')
          const response = await api.upload(`/api/producer/images/${product.id}`, file)
          resource.reload()
          return response.message
        }}><label>Product image<input type="file" name="file" accept="image/jpeg,image/png,image/webp" required /></label></Form></>}
      {!draftsOnly && <Form label="Change status" action={async fields => {
        await api.patch(`${productPath}/${product.id}/status`, { status: fields.get('status') })
        resource.reload()
      }}><label>Listing status<select name="status" defaultValue={product.status}>{['draft', 'published', 'archived'].map(status => <option key={status}>{status}</option>)}</select></label></Form>}
    </details>) : <p>No products yet.</p>}</Resource>
  </>}</Resource>
}

function Channels() {
  const resource = useResource(channelPath)
  const products = useResource(productPath)
  return <><h2>Purchase channels</h2><Resource resource={products}>{data => <Form label="Add channel" action={async (fields, form) => {
    const body = Object.fromEntries(fields)
    const response = await api.post(channelPath, { ...body, product_id: optional(body.product_id), is_primary: fields.has('is_primary') })
    form.reset()
    resource.reload()
    return response.message
  }}>
    <label>Product<select name="product_id"><option value="">All products</option>{data.products.filter(item => item.status !== 'archived').map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
    <label>Channel type<select name="channel_type">{['website', 'whatsapp', 'instagram', 'noon', 'amazon', 'marketplace', 'other'].map(item => <option key={item}>{item}</option>)}</select></label>
    <label>Label<input name="label" required minLength={2} maxLength={100} /></label>
    <label>HTTPS URL<input name="url" type="url" required /></label>
    <label className="mah-check"><input name="is_primary" type="checkbox" /> Primary channel</label>
  </Form>}</Resource>
  <Resource resource={resource}>{data => data.channels.length ? data.channels.map(item => <article className="mah-panel" key={item.id}>
    <h3>{item.label}</h3><p>{item.channel_type} · {item.is_active ? 'Active' : 'Inactive'}</p>
    <Form label={item.is_active ? 'Deactivate' : 'Activate'} action={async () => {
      await api.patch(`${channelPath}/${item.id}/status`, { is_active: !item.is_active })
      resource.reload()
    }} />
  </article>) : <p>No purchase channels have been added.</p>}</Resource></>
}

function Demand() {
  const resource = useResource('/api/dashboard/demand')
  const categories = useResource('/api/categories')
  return <Resource resource={resource}>{data => <>
    <p>{data.message}</p><h3>By emirate</h3>
    {data.geographic_demand.length ? <ul>{data.geographic_demand.map((item, index) => <li key={index}>{item.emirate} · {item.unique_customers} customers</li>)}</ul> : <p>No groups meet the privacy threshold.</p>}
    <h3>By relevant category</h3>
    {data.relevant_category_demand.length ? <ul>{data.relevant_category_demand.map((item, index) => <li key={index}>{item.category_name || categories.data?.categories.find(category => category.id === item.category_id)?.name || 'Category'} {item.emirate && `· ${item.emirate}`} · {item.unique_customers} customers</li>)}</ul> : <p>No relevant groups meet the privacy threshold.</p>}
  </>}</Resource>
}

export function Admin() {
  const [memories, setMemories] = useState(false)
  return <>
    <div className="mah-tabs" role="group" aria-label="Review queue">
      <button aria-pressed={!memories} onClick={()=>setMemories(false)}>Applications</button>
      <button aria-pressed={memories} onClick={()=>setMemories(true)}>Community memories</button>
    </div>
    {memories ? <MemoryReview/> : <Applications/>}
  </>
}

function Applications() {
  const [status, setStatus] = useState('pending')
  const [query, setQuery] = useState('')
  const resource = useResource(`/api/admin/applications?status=${status}`)
  return <><div className="review-tools"><h2>Producer applications</h2>
    <input aria-label="Search applications" type="search" placeholder="Business, contact or city" value={query} onChange={e=>setQuery(e.target.value)}/>
    <label>Application status<select value={status} onChange={event => {setStatus(event.target.value);setQuery('')}}>{['pending', 'approved', 'rejected', 'suspended'].map(item => <option key={item}>{item}</option>)}</select></label></div>
    <Resource resource={resource}>{data => {
      const matches = data.applications.filter(item=>[item.producers?.business_name,item.producers?.city,item.contact_name,item.contact_email].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
      return matches.length ? matches.map(item => <article className="mah-panel review-card" key={item.id}>
      <small>{status} · {item.producers?.emirate}</small>
      <h3>{item.producers?.business_name}</h3><p>{item.producers?.description}</p>
      <p>{[item.producers?.city, item.producers?.emirate, item.producers?.status].filter(Boolean).join(' · ')}</p>
      <p>{[item.contact_name, item.contact_email, item.contact_phone].filter(Boolean).join(' · ')}</p>
      {item.business_registration_number && <p>Registration · {item.business_registration_number}</p>}
      <p>{item.additional_information}</p>{item.admin_notes && <p>Review notes · {item.admin_notes}</p>}
      {item.producers?.status === 'pending' && <Form label="Submit decision" action={async fields => {
        await api.patch(`/api/admin/applications/${item.id}/review`, { decision: fields.get('decision'), admin_notes: optional(fields.get('admin_notes')) })
        resource.reload()
      }}><label>Decision<select name="decision"><option value="approved">Approve</option><option value="rejected">Reject</option></select></label>
        <label>Review notes (required for rejection)<textarea name="admin_notes" maxLength={2000} /></label></Form>}
    </article>) : <p className="empty-page">{query ? 'No matching applications.' : 'No applications with this status.'}</p>}}</Resource></>
}

