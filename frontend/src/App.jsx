import { useLanguage, t, localized, Language } from './Locale'
import { ProductPhoto, sellerFor } from './ProductPhoto'
import { Journey } from './Journey'
import { dubaiDay } from './journal'
import { ShortStories } from './ShortStories'
import { ShareMemory } from './Memories'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { BrowserRouter, Navigate, useLocation, Link, NavLink, Route, Routes, useParams, useSearchParams } from 'react-router-dom'
import { ArrowRight, Bookmark, Search, Store, ShoppingBag, ArrowLeft, MapPin, Eye, EyeOff } from 'lucide-react'
import { AuthProvider, useAuth } from './context/AuthContext'
import { api, apiRequest } from './services/api'
import { resetting, producerEmailReturn } from './services/supabase'
import { Recovery } from './Recovery'

const Passport = lazy(() => import('./Passport').then(module => ({default:module.Passport})))
function managementPage(name) {
  return lazy(() => import('./Management').then(module => ({default:module[name]})))
}
const Producer = managementPage('Producer')
const Admin = managementPage('Admin')
const ApplicationForm = managementPage('ApplicationForm')
const StoryComposer = managementPage('StoryComposer')

export const emirates = ['Abu Dhabi', 'Dubai', 'Sharjah', 'Ajman', 'Umm Al Quwain', 'Ras Al Khaimah', 'Fujairah']

export function safeUrl(value) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : undefined
  } catch {
    return undefined
  }
}

export function useResource(path) {
  const [revision, setRevision] = useState(0)
  const [state, setState] = useState({})
  useEffect(() => {
    if (!path) return
    let active = true
    api.get(path, revision > 0).then(
      data => { if (active) setState({ path, revision, data }) },
      error => { if (active) setState({ path, revision, error: error.message }) }
    )
    return () => { active = false }
  }, [path, revision])
  return {
    ...(state.path === path && (state.data || state.revision === revision) ? state : {}),
    reload: () => setRevision(value => value + 1)
  }
}

export function Resource({ resource, children }) {
  useLanguage()
  if (resource.error) return <div role="alert" className="mah-panel">{t(resource.error)} <button onClick={resource.reload}>{t("Retry")}</button></div>
  if (!resource.data) return <p role="status">{t("Loading…")}</p>
  return children(resource.data)
}

export function Form({ action, children, label, className = 'mah-form' }) {
  useLanguage()
  const [state, setState] = useState({})
  async function submit(event) {
    event.preventDefault()
    const form = event.currentTarget
    if (state.pending) return
    setState({ pending: true })
    try {
      const message = await action(new FormData(form), form)
      setState({ message: message ?? 'Saved.' })
    } catch (error) {
      setState({ error: error.message })
    }
  }
  return <form method="post" className={className} onSubmit={submit}>
    <fieldset disabled={state.pending}>{children}<button className="mah-button">{t(state.pending ? 'Working…' : label)}</button></fieldset>
    {state.error && <p role="alert">{t(state.error)}</p>}
    {state.message && <p role="status">{t(state.message)}</p>}
  </form>
}

export function Gate({ roles, children }) {
  useLanguage()
  const auth = useAuth()
  if (auth.loading) return <p role="status">{t("Loading your account…")}</p>
  if (!auth.user) return <p><Link to="/signin">{t("Sign in")}</Link>{t(" to continue.")}</p>
  if (auth.profileError) return <p role="alert">{t(auth.profileError)}</p>
  if (!auth.profile) return <p role="status">{t("Loading your profile…")}</p>
  if (roles && !roles.includes(auth.role)) return <p>{t("This page is available to ")}{roles.join(' and ')}{t(" accounts.")}</p>
  return children
}


export function Page({ title, intro, children }) {
  useLanguage()
  const {pathname} = useLocation()
  const publicPath = pathname.replace(/^\/(producer|customer)\/stories(?=\/|$)/, '/stories')
  const chapter = publicPath.split('/')[1]
  const collection = pathname === '/producer' || ['/stories','/passport','/wishes'].includes(publicPath.replace(/\/$/, ''))
  return <section className={'mah-page shell chapter-'+chapter+(collection ? ' collection-page' : '')}>
    <div className="page-heading">

      <h1>{t(title)}</h1>{intro && <p className="mah-intro">{t(intro)}</p>}
    </div>
    {children}
  </section>
}

const money = (value, currency = 'AED') => value == null ? 'Price on request' : `${currency || 'AED'} ${Number(value).toFixed(2)}`
export function priceLabel(product) {
  const prices = (product.product_variants || []).filter(item => item.is_active !== false && item.is_available !== false && item.price != null).map(item => Number(item.price))
  return prices.length ? `${t("From")} ${money(Math.min(...prices), product.currency)}` : money(product.price, product.currency)
}

const dhafraPlaces = new Set(['liwa','al sila','al silaa','madinat zayed','ghayathi','ruwais','al ruwais','delma','dalma','al mirfa','mirfa','al dhafra','ليوا','السلع','مدينة زايد','غياثي','الرويس','دلما','المرفأ','الظفرة'])
function regionalRank(item) {
  const shop = item.producers
  return shop?.emirate === 'Abu Dhabi' && dhafraPlaces.has(shop.city?.trim().toLowerCase()) ? 0 : 1
}

function ProductGrid({ products, source = 'browse' }) {
  useLanguage()
  if (!products.length) return <p>{t("No products match these criteria.")}</p>
  return <div className="mah-grid">{products.map((product,index) => <article className="mah-card" key={product.id}>
    <Link to={`/products/${product.id}?source=${source}`}>
      <ProductPhoto product={product} eager={index<3}/>
      <div className="mah-card-body"><small>{localized(product.categories, 'name')}</small><h2>{localized(product, 'name')}</h2>

        <p>{[localized(product.producers,'business_name'),t(product.producers?.city || product.producers?.emirate)].filter(Boolean).join(' · ')}</p>
        <strong>{t(priceLabel(product))}</strong></div>
    </Link>
  </article>)}</div>
}

function Home() {
  useLanguage()
  const { role } = useAuth()
  const feed = useResource('/api/stories?limit=100')
  return <Journey customer={role === "customer"} stories={feed.data?.stories} />
}

function Explore() {
  useLanguage()
  const { role } = useAuth()
  const categories = useResource('/api/categories')
  const [discovery, setDiscovery] = useState(true)
  const [filters, setFilters] = useState('')
  const [mode, setMode] = useState('catalogue')
  const [ai, setAi] = useState(null)
  const catalogue = useResource(`/api/search/standard?${filters}`)
  return <Page title="Explore the catalogue" intro="Start in Al Dhafra or browse across the UAE. Describe a taste, a package or a stall you remember from Liwa.">
    <div className="mah-tabs" role="group" aria-label={t("Search method")}>
      <button aria-pressed={!discovery} onClick={()=>{setDiscovery(false); setMode('catalogue')}}><ShoppingBag size={17}/>{t("Browse the souk")}</button>
      <button aria-pressed={discovery} onClick={()=>{setDiscovery(true); if(ai) setMode('ai')}}><Search size={17}/>{t("Search by memory")}</button>
    </div>
    <div hidden={discovery}><Form className="mah-form mah-filter" label="Apply filters" action={fields => {
      setFilters(new URLSearchParams([...fields].filter(([, value]) => value.trim())).toString())
      setMode('catalogue')
      return 'Filters applied.'
    }}>
      <label>{t("Keyword")}<input name="q" placeholder={t("Dates, oud, pottery…")} maxLength={500} /></label>
      <details className="refine"><summary>{t("Category, location and budget")}</summary><div>
      <label>{t("Category")}<select name="category"><option value="">{t("All categories")}</option>{categories.data?.categories.map(item => <option key={item.id} value={item.slug}>{localized(item, 'name')}</option>)}</select></label>
      <label>{t("Emirate")}<select name="emirate"><option value="">{t("All emirates")}</option>{emirates.map(item => <option key={item} value={item}>{t(item)}</option>)}</select></label>
      <label>{t("Minimum AED")}<input name="min_price" type="number" min="0" step="0.01" /></label>
      <label>{t("Maximum AED")}<input name="max_price" type="number" min="0" step="0.01" /></label>
      </div></details>
      <button type="reset" onClick={()=>{setFilters('');setMode('catalogue')}}>{t("Clear")}</button>
    </Form></div>
    {categories.error && <Resource resource={categories} />}
    <div hidden={!discovery} className="mah-panel"><h2>{t("What do you remember about it?")}</h2><p>{t("Try “I bought a sweet with cardamom at a festival in Liwa. It came in a small glass box.”")}</p>
      <Form label="Find matches" action={async fields => {
        setAi(null)
        setMode('ai')
        try {
          const result = await api.post('/api/search/ai', { query: fields.get('query'), search_mode: 'description' })
          setAi(result)
          return ''
        } catch (error) {
          setMode('catalogue')
          throw error
        }
      }}><label>{t("Describe your find")}<input required minLength={2} maxLength={500} name="query" placeholder={t("A flavour, colour, place or package…")} /></label>
        <small>{t("Google Gemini processes the description you submit. Leave out personal details.")}</small>
      </Form>
    </div>
    {mode === 'ai' ? ai ? <><p>{t(ai.message)}</p><ProductGrid products={ai.products} source="ai_search" />
      {role === 'customer' && ai.suggest_wish && <p><Link to="/wishes">{t("Make a Wish")}</Link></p>}</> : <p role="status">{t("Finding matches…")}</p>
      : <Resource resource={catalogue}>{data => <><h2 className="section-title">{t("Local finds ")}<span>{data.products.length}</span></h2><ProductGrid products={filters ? data.products : [...data.products].sort((a,b)=>regionalRank(a)-regionalRank(b))} source={filters ? 'search' : 'browse'} /></>}</Resource>}
  </Page>
}

function Product() {
  useLanguage()
  const { id } = useParams()
  const [query] = useSearchParams()
  const resource = useResource(`/api/products/${encodeURIComponent(id)}`)
  return <Resource resource={resource}>{item => <ProductDetail key={item.id} item={item} source={query.get('source')} />}</Resource>
}

function ProductDetail({ item, source }) {
  useLanguage()
  const auth = useAuth()
  const seller = sellerFor(item)
  const festival = source === 'festival'
  const [record,setRecord] = useState(false)
  const [saved,setSaved] = useState(false)
  const [existing,setExisting] = useState(false)
  const [created,setCreated] = useState(false)
  const shop = '/producers/'+item.producer_id+'?source=festival'

  return <Page title={localized(item,'name')} intro={localized(item.producers,'business_name')}>
    <Link className="return-link" to={festival?shop:source==='passport'?'/passport':'/explore'}><ArrowLeft size={17}/>{t(festival?'Back to the stall':source==='passport'?'Back to Passport':'Back to catalogue')}</Link>
    <div className="mah-detail">
      <ProductPhoto product={item} eager/>
      <div className="product-copy">
        <small>{[localized(item.categories, 'name'),t(item.producers?.emirate)].filter(Boolean).join(' · ')}</small>
        <p>{localized(item, 'description')}</p>

        <strong className="price">{t(priceLabel(item))}</strong>{item.is_available === false && <p>{t("Currently unavailable")}</p>}
        {item.origin && <p>{t("Origin · ")}{item.origin}</p>}
        {!!item.ingredients?.length && <p>{t("Ingredients · ")}{item.ingredients.join(', ')}</p>}
        {!!item.flavors?.length && <p>{t("Flavours · ")}{item.flavors.join(', ')}</p>}
        {item.cultural_significance && <aside className="origin"><h2>{t("Behind the craft")}</h2><p>{item.cultural_significance}</p></aside>}
        {item.producers?.id && <Link className="maker-link" to={'/producers/' + item.producers.id}><Store size={20}/>{t("Meet ")}{localized(item.producers,'business_name')} <ArrowRight size={17}/></Link>}
        {item.product_variants?.filter(variant => variant.is_active !== false).map(variant => <p key={variant.id}>{variant.variant_name} · {money(variant.price, item.currency)}{variant.is_available === false && ' · Unavailable'}</p>)}
        {item.story_slug && <Link to={"/customer/stories/"+item.story_slug}>{t("Read the product story")}</Link>}
        {item.is_available!==false && <><h2>{t("Where to buy")}</h2>
        {seller && <a className="mah-button" href={seller.url} target="_blank" rel="noopener noreferrer">{t("View at ")}{seller.maker} ↗</a>}
        {!seller && !item.purchase_channels?.some(channel => safeUrl(channel.url)) && <p>{t("No purchase links are listed.")}</p>}
        <ul>{item.purchase_channels?.filter(channel => safeUrl(channel.url)).map(channel => <li key={channel.id}>
          <a href={safeUrl(channel.url)} target="_blank" rel="noopener noreferrer">{channel.label}</a>
        </li>)}</ul></>}
        {auth.role === 'customer' && (saved ? <p role="status"><Link to="/passport">{t(existing?'Already saved. Edit this entry in Passport.':'Saved. Open my Passport')}</Link></p> :
          <Form className="mah-form passport-save" label="Save for later in Passport" action={async fields => {
            try {
              if(!created) await api.post('/api/passport',{product_id:item.id})
            } catch(error) {
              if(error.message!=='Product is already in your passport.') throw error
              setExisting(true)
              setSaved(true)
              return
            }
            if(record && festival) {
              setCreated(true)
              try {
                await api.patch('/api/passport/'+item.id,{
                  experience:'festival', discovered_on:dubaiDay(), festival_name:fields.get('festival_name').trim()
                })
              } catch {
                throw new Error('Product saved. Retry to add the festival details or edit them in Passport.')
              }
            }
            setSaved(true)
          }}>
          {festival && <>
            <label className="mah-check"><input type="checkbox" checked={record} onChange={e=>setRecord(e.target.checked)}/>{t('I discovered this at a festival today.')}</label>
            {record && <label>{t('Festival name')}<input name="festival_name" required pattern=".*\S.*" maxLength={160} defaultValue={t('Liwa Festival')}/></label>}
            <small>{t('Optional. This records your own experience, not a verified visit.')}</small>
          </>}
          <small>{t("Producers see the total number of saves. Your personal notes stay private.")}</small></Form>)}
        {!auth.user && <Link to={festival?'/signin?stallProduct='+item.id:'/signin'}><Bookmark size={16} />{t(" Sign in to save")}</Link>}
      </div></div>
  </Page>
}

function PublicProducer() {
  useLanguage()
  const [params]=useSearchParams()
  const festival=params.get('source')==='festival'
  const { id } = useParams()
  const resource = useResource('/api/producers/' + encodeURIComponent(id))
  return <Resource resource={resource}>{producer => <Page title={localized(producer,'business_name')} intro={producer.description}>
    {producer.listing_type==='curated' && <p>{t('Mahalli compiled this listing from public sources. The producer does not manage this page.')}</p>}

    <p className="maker-location"><MapPin size={18}/> {[producer.city, producer.emirate].filter(Boolean).join(' · ')}</p>
    <div className="mah-tabs">{producer.store_links?.filter(link=>safeUrl(link.url)).map(link=><a className="mah-button" key={link.id} href={link.url} target="_blank" rel="noopener noreferrer">{link.label}</a>)}</div>
    {safeUrl(producer.source_url) && <a href={safeUrl(producer.source_url)} target="_blank" rel="noopener noreferrer">{t("Producer website")}</a>}
    {festival && <p className="mah-panel"><Bookmark size={18}/> {t('Open a product to save it in your Passport. You can browse without signing in.')}</p>}
    <h2 className="section-title">{t("From this maker ")}<span>{producer.products.length}</span></h2><ProductGrid products={producer.products} source={festival?'festival':'browse'} />
  </Page>}</Resource>
}

const storyBase = role => role === 'producer' ? '/producer/stories' : '/customer/stories'

function Stories() {
  useLanguage()
  const { role } = useAuth()
  const resource = useResource('/api/stories')
  return <Page title="Our heritage" intro="Explore stories from Al Dhafra and across the Emirates, or share a memory of your own.">
    {role === 'producer' && <StoryComposer onPublish={resource.reload} />}
    {role === 'customer' && <ShareMemory/>}
    <Resource resource={resource}>{data => data.stories.length ? <><h2 className="section-title">{t("Community stories")}</h2><div className="mah-grid stories-grid">{data.stories.map(story => <article className="mah-card" key={story.id}><Link to={storyBase(role) + "/" + encodeURIComponent(story.slug)}>
    {safeUrl(story.cover_image_url) && <img loading="lazy" src={safeUrl(story.cover_image_url)} alt="" />}
    <div className="mah-card-body"><small>{t(story.slug.startsWith('memory-') ? 'Community memory' : story.is_featured ? 'Featured story' : story.region || 'Community journal')}</small><h2>{localized(story, 'title')}</h2>{story.producers?.business_name && <strong>{t("By ")}{story.producers.business_name}</strong>}<p>{localized(story,'summary')}</p></div></Link></article>)}</div></> : null}</Resource>
    <ShortStories/>
  </Page>
}

function Story() {
  useLanguage()
  const { role } = useAuth()
  const { slug } = useParams()
  const resource = useResource(`/api/stories/${encodeURIComponent(slug)}`)
  return <Resource resource={resource}>{story => <Page title={localized(story,'title')} intro={localized(story,'summary')}>
    <article className="mah-story">
      <Link className="return-link" to={storyBase(role)}><ArrowLeft size={17}/>{t("All stories")}</Link>
      <p className="byline">{[story.producers?.business_name,story.region,story.published_at && new Date(story.published_at).toLocaleDateString('en-GB',{dateStyle:'long'})].filter(Boolean).join(' · ')}</p>
      {safeUrl(story.cover_image_url) && <figure><img src={safeUrl(story.cover_image_url)} alt="" />{story.image_credit && <figcaption>{story.image_credit}</figcaption>}</figure>}
      <div className="mah-prose">{localized(story, 'content')}</div>

      {Array.isArray(story.source_urls) && <ul>{story.source_urls.filter(safeUrl).map(url => <li key={url}><a href={safeUrl(url)}>{new URL(url).hostname}</a></li>)}</ul>}
    </article>
    {role !== 'producer' && !!story.related_products?.length && <><h2>{t("Related products")}</h2><ProductGrid products={story.related_products} /></>}
  </Page>}</Resource>
}

export const optional = value => value?.trim() || null
export const amount = value => value === '' ? null : Number(value)

function RecipientPicker({resource}) {
  return <div className="wide">
    <p>{t('Only participating shops receive wishes. Demo shops are run by the Mahalli team for practice requests.')}</p>
    <label>{t('Send to a producer')}
      <select required name="recipient_id" defaultValue="">
        <option value="" disabled>{t('Choose a producer')}</option>
        {resource.data?.producers.map(shop=><option key={shop.id} value={shop.id}>
          {localized(shop,'business_name')} · {t(shop.emirate)}
        </option>)}
      </select>
    </label>
    {resource.error && <button type="button" onClick={resource.reload}>{t('Retry')}</button>}
    {resource.data?.producers.length===0 && <p>{t('No producers are accepting wishes right now.')}</p>}
    <small>{t('Only the selected shop sees the active request, including description, emirate, budget and purchase preference. Leave out contact details. Grouped demand reports may include your category and emirate.')}</small>
  </div>
}

function Wishes() {
  const recipients = useResource('/api/wishes/recipients')
  useLanguage()
  const dialog = useRef(null)
  const [selected, setSelected] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  async function deleteWish() {
    if (deleting || !selected) return
    setDeleting(true)
    setDeleteError('')
    try {
      await api.delete('/api/wishes/' + selected.id)
      dialog.current?.close()
      resource.reload()
    } catch (error) {
      setDeleteError(error.message)
    } finally {
      setDeleting(false)
    }
  }
  const [filter, setFilter] = useState('active')
  const productField = useRef(null)
  const resource = useResource('/api/wishes')
  const categories = useResource('/api/categories')
  const [params] = useSearchParams()
  return <div className="wish-layout"><section className="composer">
    <div className="wish-heading"><h2>{t("Make a wish")}</h2><a className="jump-wishes" href="#my-wishes">{t("View wishes ↓")}</a></div>
    <Form className="wish-form" label="Send wish" action={async (fields, form) => {
    const body = Object.fromEntries(fields)
    await api.post('/api/wishes', { ...body, category_id: optional(body.category_id), preferred_price_min: amount(body.preferred_price_min), preferred_price_max: amount(body.preferred_price_max) })
    form.reset()
    setFilter('active')
    resource.reload()
    return <span className="wish-success"><span aria-hidden="true">✦</span>{t('Sent. Check your wishes for a product suggestion.')}</span>
  }}>
    <RecipientPicker resource={recipients}/>
    <label>{t("Product name")}<input ref={productField} placeholder={t("e.g. Rosewater dates")} name="product_name" defaultValue={params.get('name')?.slice(0, 150)} required minLength={2} maxLength={150} /></label>
    <label className="wide">{t("Description")}<textarea placeholder={t("What makes it special? Include flavours, colours or size.")} name="description" maxLength={1000} /></label>
    <label>{t("Category")}<select name="category_id"><option value="">{t("Optional")}</option>{categories.data?.categories.map(item => <option key={item.id} value={item.id}>{localized(item, 'name')}</option>)}</select></label>
    <label>{t("Emirate")}<select name="emirate" required defaultValue=""><option value="" disabled>{t("Choose an emirate")}</option>{emirates.map(item => <option key={item} value={item}>{t(item)}</option>)}</select></label>
    <label>{t("City")}<input name="city" maxLength={100} /></label>
    <label>{t("Minimum AED")}<input name="preferred_price_min" type="number" min="0" step=".01" /></label>
    <label>{t("Maximum AED")}<input name="preferred_price_max" type="number" min="0" step=".01" /></label>
    <label>{t("Purchase preference")}<select name="preferred_purchase_method"><option value="either">{t("Either")}</option><option value="delivery">{t("Delivery")}</option><option value="physical_store">{t("Physical store")}</option></select></label>
  </Form></section><section className="wish-list" id="my-wishes">
    <div className="wish-heading"><h2>{t("Your wishes")}</h2>
      <button type="button" onClick={resource.reload}>{t("Refresh")}</button>
    </div>
    <p>{t("Check here for suggestions from the shop. If one is right for you, mark your wish fulfilled.")}</p>
    <div className="mah-tabs" role="group" aria-label={t("Filter wishes")}>
      {Object.entries({ active: 'Active', fulfilled: 'Fulfilled', withdrawn: 'Withdrawn', all: 'All wishes' }).map(([value, label]) =>
        <button key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}>{t(label)}</button>
      )}
    </div>
    <Resource resource={resource}>{({ wishes }) => {
      const visible = filter === 'all' ? wishes : wishes.filter(wish => wish.status === filter)
      if (!visible.length && filter === 'active') return <div className="mah-panel wish-ideas">
        <h3>{t("What would you love to find?")}</h3>
        {categories.data?.categories?.length ? <>
          <p>{t("Start with a category, then tell makers what you have in mind.")}</p>
          <div className="wish-categories">
            {categories.data.categories.map(category =>
              <button type="button" key={category.id} onClick={() => {
                const input = productField.current
                input.form.elements.namedItem('category_id').value = category.id
                input.focus()
              }}>{localized(category, 'name')} <ArrowRight size={16}/></button>)}
          </div>
        </> : <p>{t("Describe the product, where you last saw it or what made it special.")}</p>}
      </div>
      if (!visible.length) return <p className="mah-panel" role="status">{t(filter==='all' ? 'Your wishes will appear here once you share them.' : `No ${filter} wishes yet.`)}</p>
      return <div className="wish-items">{visible.map(wish => <article className={wish.status === 'active' ? 'mah-panel' : 'mah-panel wish-compact'} key={wish.id}>
    <div className="wish-heading"><h3>{wish.product_name}</h3><span className={'badge '+wish.status}>{t(wish.status)}</span></div>
    <p><MapPin size={15} /> {[wish.city,wish.emirate].filter(Boolean).join(', ')}</p>{wish.description && <p>{wish.description}</p>}
    {(wish.preferred_price_min!=null || wish.preferred_price_max!=null) && <p>{t("Budget · ")}{wish.preferred_price_min!=null && 'from AED '+wish.preferred_price_min} {wish.preferred_price_max!=null && 'up to AED '+wish.preferred_price_max}</p>}
    {wish.recipient_id ? <p>{t('Sent to')} <strong>{localized(recipients.data?.producers.find(shop=>shop.id===wish.recipient_id),'business_name') || t('Selected producer')}</strong></p>
      : wish.status==='active' && <details><summary>{t('Unsent · Choose a producer')}</summary>
        <Form label="Send wish" action={async fields=>{
          await api.patch('/api/wishes/'+wish.id+'/recipient',{recipient_id:fields.get('recipient_id')})
          resource.reload()
        }}><RecipientPicker resource={recipients}/></Form>
      </details>}
    {wish.suggestion && <p>{t('Suggested product')} <Link to={'/products/'+wish.suggestion.id}>{localized(wish.suggestion,'name')} ↗</Link></p>}
    {wish.suggested_product_id && !wish.suggestion && <p>{t('This suggestion is no longer available.')}</p>}
    <div className="wish-actions">
    {wish.status === 'active' && <Form label="Update" action={async fields => {
      await api.patch(`/api/wishes/${wish.id}/status`, { status: fields.get('status') }); resource.reload()
    }}><label><select required aria-label={t("Change status of ")+wish.product_name} name="status" defaultValue=""><option value="" disabled>{t("Change status")}</option><option value="fulfilled">{t("Fulfilled")}</option><option value="withdrawn">{t("Withdrawn")}</option></select></label></Form>}
    <div className="delete"><button onClick={() => {
      setSelected(wish)
      setDeleteError('')
      dialog.current.showModal()
    }}>{t("Delete")}</button></div>
    </div></article>)}</div>
    }}</Resource></section>
    <dialog ref={dialog} className="wish-dialog" aria-labelledby="delete-title" aria-describedby="delete-description"
      onCancel={event => { if (deleting) event.preventDefault() }}>
      <h2 id="delete-title">{t("Delete this wish?")}</h2>
      <p id="delete-description">“{selected?.product_name}{t("” will be permanently removed from your wishes. This can’t be undone.")}</p>
      {deleteError && <p role="alert">{deleteError}</p>}
      <div>
        <button disabled={deleting} onClick={() => dialog.current.close()}>{t("Cancel")}</button>
        <button disabled={deleting} className="mah-button" onClick={deleteWish}>{t(deleting ? 'Deleting…' : 'Delete wish')}</button>
      </div>
    </dialog></div>
}

function Entrance({ welcome, admin = false }) {
  useLanguage()
  const auth = useAuth()
  const [params] = useSearchParams()
  const producer = !admin && params.get('as') === 'producer'
  const [register, setRegister] = useState(false)
  const [confirmation, setConfirmation] = useState('')
  const [visible, setVisible] = useState(false)
  if (auth.user && admin && auth.role !== 'admin') return <main className="entrance admin-login">
    <div className="landscape"><div className="entry-brand"><div className="brand">Mahalli <span lang="ar">محلي</span></div><Language/></div></div>
    <section className="entry-content"><div>
      <h1>{t("Admin access required")}</h1>
      <p role="alert">{t("Your account doesn’t have administrator access.")}</p>
      <Link to="/" replace>{t("Return to my account")}</Link>
      <Form label="Use another account" action={async ()=>{await auth.signOut(true); return ''}}/>
    </div></section>
  </main>
  if (auth.user && producer && auth.role === 'customer') return <main className="entrance maker-login">
    <div className="landscape"><div className="entry-brand"><div className="brand">Mahalli <span lang="ar">محلي</span></div><Language/></div></div>
    <section className="entry-content"><div>
      <small>{t("Customer account")}</small>
      <h1>{t("Producer access required")}</h1>
      <p role="alert">{t("This email belongs to a customer account. You don’t have access to the producer dashboard.")}</p>
      <Link to="/apply">{t("Continue producer application")}</Link> <Link className="mah-button" replace to="/home">{t("Continue as a customer ")}<ArrowRight size={18}/></Link>
      <Form label="Use another account" action={async ()=>{await auth.signOut(true); return ''}}/>
    </div></section>
  </main>
  const stallProduct=params.get('stallProduct')
  const returnToStall = !admin && !producer && /^[a-f0-9-]{36}$/i.test(stallProduct || '') ? '/products/'+stallProduct+'?source=festival' : null
  if (auth.user) return <Navigate replace to={auth.role==='customer' && returnToStall || '/'} />
  return <main className={'entrance '+(admin?'admin-login':welcome?'welcome':producer?'maker-login':'customer-login')}>
    <div className="landscape"><div className="entry-brand"><div className="brand">Mahalli <span lang="ar">محلي</span></div><Language/></div>
      {welcome ? <div className="place-credit">{t("Abu Dhabi ")}</div> :
      admin ? <div className="caption">{t("Administration")}</div> : <div className="caption">{producer ? <>{t("The hands behind")}<br/>{t("every find.")}</> : <>{t("A little piece")}<br/>{t("of home.")}</>}

      </div>}</div>
    <section className="entry-content"><div>
      {welcome ? <>
        <small>{t("Welcome to Mahalli")}</small>
        <h1>{t("Find your way in.")}</h1>
        <p>{t("Discover Al Dhafra through its growers, artisans and family businesses. Find them again after the festival.")}</p>
        <Link className="choice" to="/signin"><ShoppingBag/><span><strong>{t("Customer")}</strong>{t("Explore products and save favourites")}</span><ArrowRight/></Link>
        <Link className="choice" to="/signin?as=producer"><Store/><span><strong>{t("Producer")}</strong>{t("List products or apply to sell")}</span><ArrowRight/></Link>
        <Link className="guest" to="/home">{t("Continue as a guest ")}<ArrowRight size={17}/></Link>
      </> : confirmation ? <>
        <small>{t("Customer account")}</small>
        <h1 tabIndex={-1} ref={node=>{node?.focus()}}>{t("Check your email")}</h1>
        <p>{t("Open the confirmation link sent to ")}<strong style={{overflowWrap:'anywhere'}}>{confirmation}</strong>{t(" to verify your account.")}</p>
        <p>{t("If you don’t see it, check your spam folder. If you already have an account, sign in instead.")}</p>
        <button className="mah-button" onClick={()=>{setConfirmation(''); setRegister(false)}}>{t("Go to sign in ")}<ArrowRight size={17}/></button>
        <button className="toggle" onClick={()=>setConfirmation('')}>{t("Use a different email")}</button>
      </> : <>
        {admin ? <>
          <Link className="back" to="/welcome"><ArrowLeft size={17}/>{t(" Back to Mahalli")}</Link>
          <small>{t("Mahalli administration")}</small>
          <h1>{t("Admin sign in")}</h1>
          <p>{t("Use your administrator account to review applications and community memories.")}</p>
        </> : <>
        <Link className="back" to="/welcome"><ArrowLeft size={17}/>{t(" Change role")}</Link>
        <small>{t(producer ? 'Producer account' : 'Customer account')}</small>
        <h1>{t(register ? 'Join Mahalli' : 'Welcome back')}</h1>
        <p>{t(producer ? 'Access your workspace or start a producer application.' : 'Keep your favourite finds and wishes in one place.')}</p>
        </>}
        <Form className="login" key={String(register)} label={register ? 'Create account' : 'Sign in'} action={async fields => {
      if (register) {
        const result = await auth.signUp(fields.get('email'), fields.get('password'))
        setVisible(false)
        if (!result.session) setConfirmation(fields.get('email'))
        return ''
      }
      await auth.signIn(fields.get('email'), fields.get('password'))
      return 'Signed in.'
    }}>
      {register && <p>{t("Use your email and a unique password. Mahalli uses Supabase to manage your account. Browsing as a guest is also available.")}</p>}
      <label>{t("Email")}<input name="email" type="email" required autoComplete="email" /></label>
      <label>{t("Password")}<span className="password"><input name="password" type={visible ? 'text' : 'password'} required minLength={register ? 8 : undefined} autoComplete={register ? 'new-password' : 'current-password'} /><button type="button" aria-label={t(visible ? 'Hide password' : 'Show password')} onClick={()=>setVisible(!visible)}>{visible ? <EyeOff size={19}/> : <Eye size={19}/>}</button></span></label>
    </Form>
    {!register && <Link className="guest" to={'/forgot-password'+(admin?'?as=admin':producer?'?as=producer':'')}>{t("Forgot password?")}</Link>}
    {admin ? null : producer ? <Link className="guest" to="/apply">{t("Sign up as a producer ")}<ArrowRight size={17}/></Link> :
      <><button className="toggle" type="button" onClick={() => {setVisible(false); setRegister(!register)}}>{t(register ? 'Use an existing account' : 'Create an account')}</button>
        <Link className="guest" to={returnToStall || '/home'}>{t("Continue as a guest")}</Link></>}
      </>}
    </div></section>
  </main>
}

function DeleteAccount({ auth }) {
  useLanguage()
  const dialog = useRef(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  async function remove(event) {
    event.preventDefault()
    if (pending) return
    const password = new FormData(event.currentTarget).get('password')
    setPending(true)
    setError('')
    try {
      await apiRequest('/api/auth/me', { method:'DELETE', body:JSON.stringify({password}) })
    } catch (err) {
      setError(err.message)
      setPending(false)
      return
    }
    try { await auth.signOut(true) } finally { window.location.replace('/welcome') }
  }
  return <>
    <button type="button" className="close-account" onClick={()=>dialog.current.showModal()}>{t("Delete account")}</button>
    <dialog className="wish-dialog" ref={dialog} aria-labelledby="close-title"
      onCancel={e=>{if(pending) e.preventDefault()}}
      onClose={()=>{dialog.current.querySelector('form').reset(); setError('')}}>
      <h2 id="close-title">{t("Delete your account?")}</h2>
      <p>{t("You will permanently lose access to ")}{auth.user.email}{t(" on Mahalli. This cannot be undone.")}</p>
      <p>{t(auth.role==='producer' ? 'You may lose your business profile and listings.' : 'You will lose access to your passport and wishes.')}{t(" Previously published stories may remain visible.")}</p>
      <form method="post" onSubmit={remove}>
        <label>{t("Current password")}<input name="password" type="password" autoComplete="current-password" required disabled={pending}/></label>
        {error && <p role="alert">{t(error)}</p>}
        <div><button type="button" disabled={pending} onClick={()=>dialog.current.close()}>{t("Cancel")}</button>
          <button className="mah-button" disabled={pending}>{t(pending?'Deleting…':'Permanently delete')}</button></div>
      </form>
    </dialog>
  </>
}

function Account() {
  useLanguage()
  const auth = useAuth()
  if (!auth.user) return <Navigate replace to="/welcome" />
  const shortcuts = auth.role==='customer' ? [['/passport','Revisit saved finds'],['/wishes','Manage wishes']] :
    auth.role==='producer' ? [['/producer','Manage your business'],[storyBase(auth.role)+'#publish','Share a story']] : [['/admin','Review applications']]
  return <Page title="My account"><div className="profile-grid"><div className="mah-panel account">
    <small>{t(auth.role)}</small><h2>{auth.profile?.full_name || auth.user.email}</h2>
    {auth.profile?.full_name && <p>{auth.user.email}</p>}
    <Form label="Sign out" action={auth.signOut}/>
    {['customer','producer'].includes(auth.role) && <DeleteAccount auth={auth}/>}
  </div><div className="shortcuts"><h2>{t("Pick up where you left off")}</h2>{shortcuts.map(([to,label])=><Link key={to} to={to}>{t(label)}<ArrowRight size={18}/></Link>)}</div></div></Page>
}

function Layout() {
  useLanguage()
  const auth = useAuth()
  const { pathname, search, hash } = useLocation()
  useEffect(() => { window.scrollTo(0,0) }, [pathname])
  if (pathname === '/forgot-password') return <Recovery/>
  if (pathname === '/apply' && !auth.loading && !auth.profileError && (!auth.user || auth.profile)) {
    if (auth.role && auth.role !== 'customer') return <Navigate replace to="/" />
    return <main className="shell application">
      <Link className="back" to={auth.user ? '/account' : '/signin?as=producer'}><ArrowLeft size={17}/> {t(auth.user ? 'Account' : 'Already registered? Sign in')}</Link>
      <Language/>
      <ApplicationForm />
    </main>
  }
  if (auth.loading || (auth.user && !auth.profile && !auth.profileError))
    return <p className="shell" role="status">{t("Loading Mahalli…")}</p>
  if (auth.user && auth.profileError) return <Page title="Couldn’t load your account">
    <p role="alert">{t(auth.profileError)}</p><button onClick={()=>window.location.reload()}>{t("Retry")}</button>
    <Form label="Sign out" action={auth.signOut}/></Page>
  const home = auth.role === 'producer' ? '/producer' : auth.role === 'admin' ? '/admin' : '/home'
  if (/^\/admin\/login\/?$/i.test(pathname)) return <Entrance key="admin" admin/>
  if (/^\/admin\/?$/i.test(pathname) && auth.role !== 'admin') return <Navigate replace to="/admin/login"/>
  if (pathname === '/' && auth.role === 'customer' && (producerEmailReturn || auth.user.user_metadata?.producer_setup === true)) return <Navigate replace to="/apply"/>
  if (pathname === '/') return <Navigate replace to={auth.user ? home : '/welcome'}/>
  if (pathname === '/welcome' || pathname === '/signin') return <Entrance key={pathname} welcome={pathname === '/welcome'}/>
  const producer = auth.role === 'producer'
  const base = storyBase(auth.role)
  const storyRoute = pathname.match(/^\/(?:(?:producer|customer)\/)?stories(\/[^/]+)?\/?$/i)
  if (storyRoute) {
    const canonical = base + (storyRoute[1] || '')
    if (pathname !== canonical) return <Navigate replace to={{pathname: canonical, search, hash}}/>
  } else if (producer && !/^\/(producer|account)\/?$/i.test(pathname) &&
      !(new URLSearchParams(search).get('source')==='festival' && /^\/(products|producers)\/[a-f0-9-]{36}$/i.test(pathname))) {
    return <Navigate replace to="/producer"/>
  }
  const links = [[home, home === '/home' ? 'Home' : 'Dashboard']]
  if (!producer) links.push(['/explore', 'Explore'])
  links.push([base, 'Our heritage'])
  if (auth.role === 'customer') links.push(['/passport','Passport'], ['/wishes','Wishes'])
  links.push(auth.user ? ['/account','Account'] : ['/welcome','Sign in'])
  return <><a className="skip" href="#content">{t("Skip to content")}</a>
    <header className="sticky-header"><div className="shell mah-header"><Link className="brand" to={home}>Mahalli <span lang="ar">محلي</span></Link>
      <Language/><nav aria-label={t("Main")}>{links.map(([to, label]) => <NavLink key={to} to={to} end={to === home}>{t(label)}</NavLink>)}</nav></div></header>
    <main id="content"><Routes>
      <Route path="/home" element={<Home />} /><Route path="/explore" element={<Explore />} />
      <Route path="/products/:id" element={<Product />} /><Route path="/producers/:id" element={<PublicProducer />} /><Route path={base} element={<Stories />} />
      <Route path={base + "/:slug"} element={<Story />} /><Route path="/account" element={<Account />} />
      <Route path="/passport" element={<section className="shell pp"><Gate roles={['customer']}><Passport /></Gate></section>} />
      <Route path="/wishes" element={<Page title="My wishes" intro="Missing something in the souk? Make a wish to tell producers what you want. A wish is a request, not an order."><Gate roles={['customer']}><Wishes /></Gate></Page>} />
      <Route path="/producer" element={<Page title="Producer dashboard" intro="Manage your store, products and purchase links."><Gate roles={['producer']}><Producer /></Gate></Page>} />
      <Route path="/admin" element={<Page title="Administration"><Gate roles={['admin']}><Admin /></Gate></Page>} />
      <Route path="*" element={<Page title="Page unavailable"><Link to="/">{t("Return home")}</Link></Page>} />
    </Routes></main><footer className="mah-footer"><div className="shell">
      <span>Mahalli · <span lang="ar">محلي</span></span>
      <a href="/abu-dhabi/credits.txt">{t("Photography credits")}</a>
    </div></footer></>
}

export default function App() {
  useLanguage()
  if (resetting) return <BrowserRouter><Recovery reset/></BrowserRouter>
  return <BrowserRouter><AuthProvider><Suspense fallback={<p role="status" className="shell">{t("Loading Mahalli…")}</p>}><Layout /></Suspense></AuthProvider></BrowserRouter>
}
