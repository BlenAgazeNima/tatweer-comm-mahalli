import { ProductPhoto, sellerFor } from './ProductPhoto'
import { Journey } from './Journey'
import { ShortStories } from './ShortStories'
import { ShareMemory } from './Memories'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { BrowserRouter, Navigate, useLocation, Link, NavLink, Route, Routes, useParams, useSearchParams } from 'react-router-dom'
import { ArrowRight, Bookmark, Search, Store, ShoppingBag, ArrowLeft, MapPin, Eye, EyeOff } from 'lucide-react'
import { AuthProvider, useAuth } from './context/AuthContext'
import { api, apiRequest } from './services/api'
import { resetting } from './services/supabase'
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
  if (resource.error) return <div role="alert" className="mah-panel">{resource.error} <button onClick={resource.reload}>Retry</button></div>
  if (!resource.data) return <p role="status">Loading…</p>
  return children(resource.data)
}

export function Form({ action, children, label, className = 'mah-form' }) {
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
    <fieldset disabled={state.pending}>{children}<button className="mah-button">{state.pending ? 'Working…' : label}</button></fieldset>
    {state.error && <p role="alert">{state.error}</p>}
    {state.message && <p role="status">{state.message}</p>}
  </form>
}

export function Gate({ roles, children }) {
  const auth = useAuth()
  if (auth.loading) return <p role="status">Loading your account…</p>
  if (!auth.user) return <p><Link to="/signin">Sign in</Link> to continue.</p>
  if (auth.profileError) return <p role="alert">{auth.profileError}</p>
  if (!auth.profile) return <p role="status">Loading your profile…</p>
  if (roles && !roles.includes(auth.role)) return <p>This page is available to {roles.join(' and ')} accounts.</p>
  return children
}

const arabicTitles = new Map([
  ['Our heritage', 'تراثنا'],
  ['Explore the catalogue', 'اكتشف المنتجات المحلية'],
  ['Digital Passport', 'جواز السفر الرقمي'], ['My wishes', 'أمنياتي'], ['My account', 'حسابي'],
  ['Producer dashboard', 'لوحة المنتج'], ['Administration', 'الإدارة']
])

export function Page({ title, intro, children }) {
  const {pathname} = useLocation()
  const publicPath = pathname.replace(/^\/(producer|customer)\/stories(?=\/|$)/, '/stories')
  const chapter = publicPath.split('/')[1]
  const collection = ['/stories','/passport','/wishes'].includes(publicPath.replace(/\/$/, ''))
  return <section className={'mah-page shell chapter-'+chapter+(collection ? ' collection-page' : '')}>
    <div className="page-heading">
      <span lang="ar" dir="rtl">{arabicTitles.get(title) || 'محلي'}</span>
      <h1>{title}</h1>{intro && <p className="mah-intro">{intro}</p>}
    </div>
    {children}
  </section>
}

const money = (value, currency = 'AED') => value == null ? 'Price on request' : `${currency || 'AED'} ${Number(value).toFixed(2)}`
export function priceLabel(product) {
  const prices = (product.product_variants || []).filter(item => item.is_active !== false && item.is_available !== false && item.price != null).map(item => Number(item.price))
  return prices.length ? `From ${money(Math.min(...prices), product.currency)}` : money(product.price, product.currency)
}

function ProductGrid({ products, source = 'browse' }) {
  if (!products.length) return <p>No products match these criteria.</p>
  return <div className="mah-grid">{products.map((product,index) => <article className="mah-card" key={product.id}>
    <Link to={`/products/${product.id}?source=${source}`}>
      <ProductPhoto product={product} eager={index<3}/>
      <div className="mah-card-body"><small>{product.categories?.name}</small><h2>{product.name}</h2>
        {product.name_ar && <span lang="ar" dir="rtl">{product.name_ar}</span>}
        <p>{product.producers?.business_name} {product.producers?.emirate && `· ${product.producers.emirate}`}</p>
        <strong>{priceLabel(product)}</strong></div>
    </Link>
  </article>)}</div>
}

function Home() {
  const feed = useResource('/api/stories?limit=100')
  return <Journey stories={feed.data?.stories} />
}

function Explore() {
  const { role } = useAuth()
  const categories = useResource('/api/categories')
  const [discovery, setDiscovery] = useState(false)
  const [filters, setFilters] = useState('')
  const [mode, setMode] = useState('catalogue')
  const [ai, setAi] = useState(null)
  const catalogue = useResource(`/api/search/standard?${filters}`)
  return <Page title="Explore the catalogue" intro="Browse by category, emirate or price, or describe what you remember.">
    <div className="mah-tabs" role="group" aria-label="Search method">
      <button aria-pressed={!discovery} onClick={()=>{setDiscovery(false); setMode('catalogue')}}><ShoppingBag size={17}/>Browse the souk</button>
      <button aria-pressed={discovery} onClick={()=>{setDiscovery(true); if(ai) setMode('ai')}}><Search size={17}/>Search by memory</button>
    </div>
    <div hidden={discovery}><Form className="mah-form mah-filter" label="Apply filters" action={fields => {
      setFilters(new URLSearchParams([...fields].filter(([, value]) => value.trim())).toString())
      setMode('catalogue')
      return 'Filters applied.'
    }}>
      <label>Keyword<input name="q" placeholder="Dates, oud, pottery…" maxLength={500} /></label>
      <details className="refine"><summary>Category, location and budget</summary><div>
      <label>Category<select name="category"><option value="">All categories</option>{categories.data?.categories.map(item => <option key={item.id} value={item.slug}>{item.name}</option>)}</select></label>
      <label>Emirate<select name="emirate"><option value="">All emirates</option>{emirates.map(item => <option key={item}>{item}</option>)}</select></label>
      <label>Minimum AED<input name="min_price" type="number" min="0" step="0.01" /></label>
      <label>Maximum AED<input name="max_price" type="number" min="0" step="0.01" /></label>
      </div></details>
      <button type="reset" onClick={()=>{setFilters('');setMode('catalogue')}}>Clear</button>
    </Form></div>
    {categories.error && <Resource resource={categories} />}
    <div hidden={!discovery} className="mah-panel"><h2>What do you remember about it?</h2><p>Try “I bought a sweet with cardamom at a festival in Liwa. It came in a small glass box.”</p>
      <Form label="Find matches" action={async fields => {
        setAi(null)
        setMode('ai')
        try {
          const result = await api.post('/api/search/ai', { query: fields.get('query'), consent: fields.has('consent') })
          setAi(result)
          return ''
        } catch (error) {
          setMode('catalogue')
          throw error
        }
      }}><label>Describe your find<input required minLength={2} maxLength={500} name="query" placeholder="A flavour, colour, place or package…" /></label>
        <label className="permission"><input type="checkbox" name="consent"/>Allow Google Gemini to process this description for this search. Leave unchecked for keyword matching.</label>
      </Form>
    </div>
    {mode === 'ai' ? ai ? <><p>{ai.message}</p><ProductGrid products={ai.products} source="ai_search" />
      {role === 'customer' && ai.suggest_wish && <p><Link to="/wishes">Make a Wish</Link></p>}</> : <p role="status">Finding matches…</p>
      : <Resource resource={catalogue}>{data => <><h2 className="section-title">Local finds <span>{data.products.length}</span></h2><ProductGrid products={data.products} source={filters ? 'search' : 'browse'} /></>}</Resource>}
  </Page>
}

function Product() {
  const { id } = useParams()
  const [query] = useSearchParams()
  const resource = useResource(`/api/products/${encodeURIComponent(id)}`)
  return <Resource resource={resource}>{item => <ProductDetail key={item.id} item={item} source={query.get('source')} />}</Resource>
}

function ProductDetail({ item, source }) {
  const auth = useAuth()
  const seller = sellerFor(item)

  return <Page title={item.name} intro={item.producers?.business_name}>
    <Link className="return-link" to={source==='passport'?'/passport':'/explore'}><ArrowLeft size={17}/>{source==='passport'?'Back to Passport':'Back to catalogue'}</Link>
    <div className="mah-detail">
      <ProductPhoto product={item} eager/>
      <div className="product-copy">
        <small>{[item.categories?.name,item.producers?.emirate].filter(Boolean).join(' · ')}</small>
        {item.name_ar && <h2 lang="ar" dir="rtl">{item.name_ar}</h2>}<p>{item.description}</p>
        {item.description_ar && <p lang="ar" dir="rtl">{item.description_ar}</p>}
        <strong className="price">{priceLabel(item)}</strong>{item.is_available === false && <p>Currently unavailable</p>}
        {item.origin && <p>Origin · {item.origin}</p>}
        {!!item.ingredients?.length && <p>Ingredients · {item.ingredients.join(', ')}</p>}
        {!!item.flavors?.length && <p>Flavours · {item.flavors.join(', ')}</p>}
        {item.cultural_significance && <aside className="origin"><h2>Behind the craft</h2><p>{item.cultural_significance}</p></aside>}
        {item.producers?.id && <Link className="maker-link" to={'/producers/' + item.producers.id}><Store size={20}/>Meet {item.producers.business_name} <ArrowRight size={17}/></Link>}
        {item.product_variants?.filter(variant => variant.is_active !== false).map(variant => <p key={variant.id}>{variant.variant_name} · {money(variant.price, item.currency)}{variant.is_available === false && ' · Unavailable'}</p>)}
        <h2>Where to buy</h2>
        {seller && <a className="mah-button" href={seller.url} target="_blank" rel="noopener noreferrer">View at {seller.maker} ↗</a>}
        {!seller && !item.purchase_channels?.some(channel => safeUrl(channel.url)) && <p>No purchase links are listed.</p>}
        <ul>{item.purchase_channels?.filter(channel => safeUrl(channel.url)).map(channel => <li key={channel.id}>
          <a href={safeUrl(channel.url)} target="_blank" rel="noopener noreferrer">{channel.label}</a>
        </li>)}</ul>
        {auth.role === 'customer' && <Form className="mah-form passport-save" label="Save to Digital Passport" action={async () => {
          await api.post('/api/passport', { product_id: item.id })
          return <span className="passport-stamp">Saved to Passport <span lang="ar">تم الحفظ</span></span>
        }}><small>Producers see the total number of saves. Your personal notes stay private.</small></Form>}
        {!auth.user && <Link to="/signin"><Bookmark size={16} /> Sign in to save</Link>}
      </div></div>
  </Page>
}

function PublicProducer() {
  const { id } = useParams()
  const resource = useResource('/api/producers/' + encodeURIComponent(id))
  return <Resource resource={resource}>{producer => <Page title={producer.business_name} intro={producer.description}>
    {producer.business_name_ar && <p lang="ar" dir="rtl">{producer.business_name_ar}</p>}
    <p className="maker-location"><MapPin size={18}/> {[producer.city, producer.emirate].filter(Boolean).join(' · ')}</p>
    {safeUrl(producer.source_url) && <a href={safeUrl(producer.source_url)} target="_blank" rel="noopener noreferrer">Producer website</a>}
    <h2 className="section-title">From this maker <span>{producer.products.length}</span></h2><ProductGrid products={producer.products} />
  </Page>}</Resource>
}

const storyBase = role => role === 'producer' ? '/producer/stories' : '/customer/stories'

function Stories() {
  const { role } = useAuth()
  const resource = useResource('/api/stories')
  return <Page title="Our heritage" intro="Stories of the people and places behind Emirati craft.">
    {role === 'producer' && <StoryComposer onPublish={resource.reload} />}
    {role === 'customer' && <ShareMemory/>}
    <Resource resource={resource}>{data => data.stories.length ? <><h2 className="section-title">Community stories</h2><div className="mah-grid stories-grid">{data.stories.map(story => <article className="mah-card" key={story.id}><Link to={storyBase(role) + "/" + encodeURIComponent(story.slug)}>
    {safeUrl(story.cover_image_url) && <img loading="lazy" src={safeUrl(story.cover_image_url)} alt="" />}
    <div className="mah-card-body"><small>{story.slug.startsWith('memory-') ? 'Community memory' : story.is_featured ? 'Featured story' : story.region || 'Community journal'}</small><h2>{story.title}</h2>{story.producers?.business_name && <strong>By {story.producers.business_name}</strong>}<p>{story.summary}</p></div></Link></article>)}</div></> : null}</Resource>
    <ShortStories/>
  </Page>
}

function Story() {
  const { role } = useAuth()
  const { slug } = useParams()
  const resource = useResource(`/api/stories/${encodeURIComponent(slug)}`)
  return <Resource resource={resource}>{story => <Page title={story.title} intro={story.summary}>
    <article className="mah-story">
      <Link className="return-link" to={storyBase(role)}><ArrowLeft size={17}/>All stories</Link>
      <p className="byline">{[story.producers?.business_name,story.region,story.published_at && new Date(story.published_at).toLocaleDateString('en-GB',{dateStyle:'long'})].filter(Boolean).join(' · ')}</p>
      {safeUrl(story.cover_image_url) && <figure><img src={safeUrl(story.cover_image_url)} alt="" />{story.image_credit && <figcaption>{story.image_credit}</figcaption>}</figure>}
      <div className="mah-prose">{story.content}</div>
      {story.content_ar && <div className="mah-prose" lang="ar" dir="rtl">{story.content_ar}</div>}
      {Array.isArray(story.source_urls) && <ul>{story.source_urls.filter(safeUrl).map(url => <li key={url}><a href={safeUrl(url)}>{new URL(url).hostname}</a></li>)}</ul>}
    </article>
    {role !== 'producer' && !!story.related_products?.length && <><h2>Related products</h2><ProductGrid products={story.related_products} /></>}
  </Page>}</Resource>
}

export const optional = value => value?.trim() || null
export const amount = value => value === '' ? null : Number(value)

function Wishes() {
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
    <div className="wish-heading"><h2>Make a wish</h2><a className="jump-wishes" href="#my-wishes">View wishes ↓</a></div>
    <Form className="wish-form" label="Share wish" action={async (fields, form) => {
    const body = Object.fromEntries(fields)
    const response = await api.post('/api/wishes', { ...body, category_id: optional(body.category_id), preferred_price_min: amount(body.preferred_price_min), preferred_price_max: amount(body.preferred_price_max) })
    form.reset()
    setFilter('active')
    resource.reload()
    return <span className="wish-success"><span aria-hidden="true">✦</span>{response.message || 'Wish shared.'}</span>
  }}>
    <p className="wide">Sharing saves your wish to your account. Its category and emirate can contribute to grouped demand reports for producers.</p>
    <label>Product name<input ref={productField} placeholder="e.g. Rosewater dates" name="product_name" defaultValue={params.get('name')?.slice(0, 150)} required minLength={2} maxLength={150} /></label>
    <label>Description<textarea placeholder="What makes it special? Include flavours, colours or size." name="description" maxLength={1000} /></label>
    <label>Category<select name="category_id"><option value="">Optional</option>{categories.data?.categories.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
    <label>Emirate<select name="emirate" required defaultValue=""><option value="" disabled>Choose an emirate</option>{emirates.map(item => <option key={item}>{item}</option>)}</select></label>
    <label>City<input name="city" maxLength={100} /></label>
    <label>Minimum AED<input name="preferred_price_min" type="number" min="0" step=".01" /></label>
    <label>Maximum AED<input name="preferred_price_max" type="number" min="0" step=".01" /></label>
    <label>Purchase preference<select name="preferred_purchase_method"><option value="either">Either</option><option value="delivery">Delivery</option><option value="physical_store">Physical store</option></select></label>
  </Form></section><section className="wish-list" id="my-wishes"><h2>Your wishes</h2>
    <div className="mah-tabs" role="group" aria-label="Filter wishes">
      {Object.entries({ active: 'Active', fulfilled: 'Fulfilled', withdrawn: 'Withdrawn', all: 'All wishes' }).map(([value, label]) =>
        <button key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}</button>
      )}
    </div>
    <Resource resource={resource}>{({ wishes }) => {
      const visible = filter === 'all' ? wishes : wishes.filter(wish => wish.status === filter)
      if (!visible.length && filter === 'active') return <div className="mah-panel wish-ideas">
        <h3>What would you love to find?</h3>
        {categories.data?.categories?.length ? <>
          <p>Start with a category, then tell makers what you have in mind.</p>
          <div className="wish-categories">
            {categories.data.categories.map(category =>
              <button type="button" key={category.id} onClick={() => {
                const input = productField.current
                input.form.elements.namedItem('category_id').value = category.id
                input.focus()
              }}>{category.name} <ArrowRight size={16}/></button>)}
          </div>
        </> : <p>Describe the product, where you last saw it or what made it special.</p>}
      </div>
      if (!visible.length) return <p className="mah-panel" role="status">{filter==='all' ? 'Your wishes will appear here once you share them.' : `No ${filter} wishes yet.`}</p>
      return <div className="wish-items">{visible.map(wish => <article className={wish.status === 'active' ? 'mah-panel' : 'mah-panel wish-compact'} key={wish.id}>
    <div className="wish-heading"><h3>{wish.product_name}</h3><span className={'badge '+wish.status}>{wish.status}</span></div>
    <p><MapPin size={15} /> {[wish.city,wish.emirate].filter(Boolean).join(', ')}</p>{wish.description && <p>{wish.description}</p>}
    {(wish.preferred_price_min!=null || wish.preferred_price_max!=null) && <p>Budget · {wish.preferred_price_min!=null && 'from AED '+wish.preferred_price_min} {wish.preferred_price_max!=null && 'up to AED '+wish.preferred_price_max}</p>}
    <div className="wish-actions">
    {wish.status === 'active' && <Form label="Update" action={async fields => {
      await api.patch(`/api/wishes/${wish.id}/status`, { status: fields.get('status') }); resource.reload()
    }}><label><select required aria-label={"Change status of "+wish.product_name} name="status" defaultValue=""><option value="" disabled>Change status</option><option value="fulfilled">Fulfilled</option><option value="withdrawn">Withdrawn</option></select></label></Form>}
    <div className="delete"><button onClick={() => {
      setSelected(wish)
      setDeleteError('')
      dialog.current.showModal()
    }}>Delete</button></div>
    </div></article>)}</div>
    }}</Resource></section>
    <dialog ref={dialog} className="wish-dialog" aria-labelledby="delete-title" aria-describedby="delete-description"
      onCancel={event => { if (deleting) event.preventDefault() }}>
      <h2 id="delete-title">Delete this wish?</h2>
      <p id="delete-description">“{selected?.product_name}” will be permanently removed from your wishes. This can’t be undone.</p>
      {deleteError && <p role="alert">{deleteError}</p>}
      <div>
        <button disabled={deleting} onClick={() => dialog.current.close()}>Cancel</button>
        <button disabled={deleting} className="mah-button" onClick={deleteWish}>{deleting ? 'Deleting…' : 'Delete wish'}</button>
      </div>
    </dialog></div>
}

function Entrance({ welcome, admin = false }) {
  const auth = useAuth()
  const [params] = useSearchParams()
  const producer = !admin && params.get('as') === 'producer'
  const [register, setRegister] = useState(false)
  const [confirmation, setConfirmation] = useState('')
  const [visible, setVisible] = useState(false)
  if (auth.user && admin && auth.role !== 'admin') return <main className="entrance admin-login">
    <div className="landscape"><div className="brand">Mahalli <span lang="ar">محلي</span></div></div>
    <section className="entry-content"><div>
      <h1>Admin access required</h1>
      <p role="alert">Your account doesn’t have administrator access.</p>
      <Link to="/" replace>Return to my account</Link>
      <Form label="Use another account" action={async ()=>{await auth.signOut(true); return ''}}/>
    </div></section>
  </main>
  if (auth.user && producer && auth.role === 'customer') return <main className="entrance maker-login">
    <div className="landscape"><div className="brand">Mahalli <span lang="ar">محلي</span></div></div>
    <section className="entry-content"><div>
      <small>Customer account</small>
      <h1>Producer access required</h1>
      <p role="alert">This email belongs to a customer account. You don’t have access to the producer dashboard.</p>
      <Link className="mah-button" replace to="/home">Continue as a customer <ArrowRight size={18}/></Link>
      <Form label="Use another account" action={async ()=>{await auth.signOut(true); return ''}}/>
    </div></section>
  </main>
  if (auth.user) return <Navigate replace to="/" />
  return <main className={'entrance '+(admin?'admin-login':welcome?'welcome':producer?'maker-login':'customer-login')}>
    <div className="landscape"><div className="brand">Mahalli <span lang="ar">محلي</span></div>
      {welcome ? <div className="place-credit">Abu Dhabi <span lang="ar">أبوظبي</span></div> :
      admin ? <div className="caption">Administration<span lang="ar">الإدارة</span></div> : <div className="caption">{producer ? <>The hands behind<br/>every find.</> : <>A little piece<br/>of home.</>}
        <span lang="ar">{producer ? 'حكاية كل منتج' : 'قطعة من الوطن'}</span>
      </div>}</div>
    <section className="entry-content"><div>
      {welcome ? <>
        <small>Welcome to Mahalli</small>
        <h1>Find your way in.</h1>
        <p>Discover the Emirates through the people who make, grow and craft local goods.</p>
        <Link className="choice" to="/signin"><ShoppingBag/><span><strong>Customer</strong>Explore products and save favourites</span><ArrowRight/></Link>
        <Link className="choice" to="/signin?as=producer"><Store/><span><strong>Producer</strong>List products or apply to sell</span><ArrowRight/></Link>
        <Link className="guest" to="/home">Continue as a guest <ArrowRight size={17}/></Link>
      </> : confirmation ? <>
        <small>Customer account</small>
        <h1 tabIndex={-1} ref={node=>{node?.focus()}}>Check your email</h1>
        <p>Open the confirmation link sent to <strong style={{overflowWrap:'anywhere'}}>{confirmation}</strong> to verify your account.</p>
        <p>If you don’t see it, check your spam folder. If you already have an account, sign in instead.</p>
        <button className="mah-button" onClick={()=>{setConfirmation(''); setRegister(false)}}>Go to sign in <ArrowRight size={17}/></button>
        <button className="toggle" onClick={()=>setConfirmation('')}>Use a different email</button>
      </> : <>
        {admin ? <>
          <Link className="back" to="/welcome"><ArrowLeft size={17}/> Back to Mahalli</Link>
          <small>Mahalli administration</small>
          <h1>Admin sign in</h1>
          <p>Use your administrator account to review applications and community memories.</p>
        </> : <>
        <Link className="back" to="/welcome"><ArrowLeft size={17}/> Change role</Link>
        <small>{producer ? 'Producer' : 'Customer'} account</small>
        <h1>{register ? 'Join Mahalli' : 'Welcome back'}</h1>
        <p>{producer ? 'Access your workspace or start a producer application.' : 'Keep your favourite finds and wishes in one place.'}</p>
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
      {register && <p>Use your email and a unique password. Mahalli uses Supabase to manage your account. Browsing as a guest is also available.</p>}
      <label>Email<input name="email" type="email" required autoComplete="email" /></label>
      <label>Password<span className="password"><input name="password" type={visible ? 'text' : 'password'} required minLength={register ? 8 : undefined} autoComplete={register ? 'new-password' : 'current-password'} /><button type="button" aria-label={visible ? 'Hide password' : 'Show password'} onClick={()=>setVisible(!visible)}>{visible ? <EyeOff size={19}/> : <Eye size={19}/>}</button></span></label>
    </Form>
    {!register && <Link className="guest" to={'/forgot-password'+(admin?'?as=admin':producer?'?as=producer':'')}>Forgot password?</Link>}
    {admin ? null : producer ? <Link className="guest" to="/apply">Sign up as a producer <ArrowRight size={17}/></Link> :
      <><button className="toggle" type="button" onClick={() => {setVisible(false); setRegister(!register)}}>{register ? 'Use an existing account' : 'Create an account'}</button>
        <Link className="guest" to="/home">Continue as a guest</Link></>}
      </>}
    </div></section>
  </main>
}

function DeleteAccount({ auth }) {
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
    <button type="button" className="close-account" onClick={()=>dialog.current.showModal()}>Delete account</button>
    <dialog className="wish-dialog" ref={dialog} aria-labelledby="close-title"
      onCancel={e=>{if(pending) e.preventDefault()}}
      onClose={()=>{dialog.current.querySelector('form').reset(); setError('')}}>
      <h2 id="close-title">Delete your account?</h2>
      <p>You will permanently lose access to {auth.user.email} on Mahalli. This cannot be undone.</p>
      <p>{auth.role==='producer' ? 'You may lose your business profile and listings.' : 'You will lose access to your passport and wishes.'} Previously published stories may remain visible.</p>
      <form method="post" onSubmit={remove}>
        <label>Current password<input name="password" type="password" autoComplete="current-password" required disabled={pending}/></label>
        {error && <p role="alert">{error}</p>}
        <div><button type="button" disabled={pending} onClick={()=>dialog.current.close()}>Cancel</button>
          <button className="mah-button" disabled={pending}>{pending?'Deleting…':'Permanently delete'}</button></div>
      </form>
    </dialog>
  </>
}

function Account() {
  const auth = useAuth()
  if (!auth.user) return <Navigate replace to="/welcome" />
  const shortcuts = auth.role==='customer' ? [['/passport','Revisit saved finds'],['/wishes','Manage wishes']] :
    auth.role==='producer' ? [['/producer','Manage your business'],[storyBase(auth.role)+'#publish','Share a story']] : [['/admin','Review applications']]
  return <Page title="My account"><div className="profile-grid"><div className="mah-panel account">
    <small>{auth.role}</small><h2>{auth.profile?.full_name || auth.user.email}</h2>
    {auth.profile?.full_name && <p>{auth.user.email}</p>}
    <Form label="Sign out" action={auth.signOut}/>
    {['customer','producer'].includes(auth.role) && <DeleteAccount auth={auth}/>}
  </div><div className="shortcuts"><h2>Pick up where you left off</h2>{shortcuts.map(([to,label])=><Link key={to} to={to}>{label}<ArrowRight size={18}/></Link>)}</div></div></Page>
}

function Layout() {
  const auth = useAuth()
  const { pathname, search, hash } = useLocation()
  useEffect(() => { window.scrollTo(0,0) }, [pathname])
  if (pathname === '/forgot-password') return <Recovery/>
  if (pathname === '/apply' && !auth.loading && !auth.profileError) {
    if (auth.role && auth.role !== 'customer') return <Navigate replace to="/" />
    return <main className="shell application">
      <Link className="back" to={auth.user ? '/account' : '/signin?as=producer'}><ArrowLeft size={17}/> {auth.user ? 'Account' : 'Already registered? Sign in'}</Link>
      <small lang="ar">تسجيل المنتجين</small>
      <h1>Tell us about your business</h1>
      <p>Submit your application for review. Once approved, you can list products and share heritage stories.</p>
      <ol className="steps"><li>Business profile</li><li>Contact details</li><li>Submit for review</li></ol>
      <ApplicationForm />
    </main>
  }
  if (auth.loading || (auth.user && !auth.profile && !auth.profileError))
    return <p className="shell" role="status">Loading Mahalli…</p>
  if (auth.user && auth.profileError) return <Page title="Couldn’t load your account">
    <p role="alert">{auth.profileError}</p><button onClick={()=>window.location.reload()}>Retry</button>
    <Form label="Sign out" action={auth.signOut}/></Page>
  const home = auth.role === 'producer' ? '/producer' : auth.role === 'admin' ? '/admin' : '/home'
  if (/^\/admin\/login\/?$/i.test(pathname)) return <Entrance key="admin" admin/>
  if (/^\/admin\/?$/i.test(pathname) && auth.role !== 'admin') return <Navigate replace to="/admin/login"/>
  if (pathname === '/') return <Navigate replace to={auth.user ? home : '/welcome'}/>
  if (pathname === '/welcome' || pathname === '/signin') return <Entrance key={pathname} welcome={pathname === '/welcome'}/>
  const producer = auth.role === 'producer'
  const base = storyBase(auth.role)
  const storyRoute = pathname.match(/^\/(?:(?:producer|customer)\/)?stories(\/[^/]+)?\/?$/i)
  if (storyRoute) {
    const canonical = base + (storyRoute[1] || '')
    if (pathname !== canonical) return <Navigate replace to={{pathname: canonical, search, hash}}/>
  } else if (producer && !/^\/(producer|account)\/?$/i.test(pathname)) {
    return <Navigate replace to="/producer"/>
  }
  const links = [[home, home === '/home' ? 'Home' : 'Dashboard']]
  if (!producer) links.push(['/explore', 'Explore'])
  links.push([base, 'Our heritage'])
  if (auth.role === 'customer') links.push(['/passport','Passport'], ['/wishes','Wishes'])
  links.push(auth.user ? ['/account','Account'] : ['/welcome','Sign in'])
  return <><a className="skip" href="#content">Skip to content</a>
    <header className="sticky-header"><div className="shell mah-header"><Link className="brand" to={home}>Mahalli <span lang="ar">محلي</span></Link>
      <nav aria-label="Main">{links.map(([to, label]) => <NavLink key={to} to={to} end={to === home}>{label}</NavLink>)}</nav></div></header>
    <main id="content"><Routes>
      <Route path="/home" element={<Home />} /><Route path="/explore" element={<Explore />} />
      <Route path="/products/:id" element={<Product />} /><Route path="/producers/:id" element={<PublicProducer />} /><Route path={base} element={<Stories />} />
      <Route path={base + "/:slug"} element={<Story />} /><Route path="/account" element={<Account />} />
      <Route path="/passport" element={<Page title="Digital Passport" intro="Revisit the makers and places behind your saved finds."><Gate roles={['customer']}><Passport /></Gate></Page>} />
      <Route path="/wishes" element={<Page title="My wishes" intro="Tell local producers what you would like to find."><Gate roles={['customer']}><Wishes /></Gate></Page>} />
      <Route path="/producer" element={<Page title="Producer dashboard"><Gate roles={['producer']}><Producer /></Gate></Page>} />
      <Route path="/admin" element={<Page title="Administration"><Gate roles={['admin']}><Admin /></Gate></Page>} />
      <Route path="*" element={<Page title="Page unavailable"><Link to="/">Return home</Link></Page>} />
    </Routes></main><footer className="mah-footer"><div className="shell">
      <span>Mahalli · <span lang="ar">محلي</span></span>
      <a href="/abu-dhabi/credits.txt">Photography credits</a>
    </div></footer></>
}

export default function App() {
  if (resetting) return <BrowserRouter><Recovery reset/></BrowserRouter>
  return <BrowserRouter><AuthProvider><Suspense fallback={<p role="status" className="shell">Loading Mahalli…</p>}><Layout /></Suspense></AuthProvider></BrowserRouter>
}
