import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowDown, ArrowRight, Bookmark, Menu, Search, X } from 'lucide-react'
import { categories, emirates, products, sampleDemand, searchProducts, stories } from './data'
import './style.css'

const links = [['explore', 'Explore'], ['stories', 'Our heritage'], ['passport', 'Passport'], ['wishes', 'Wishes'], ['dashboard', 'For producers']]
const example = 'Chocolate-covered dates I tried at a festival'
const productPhotos = {
  dates: { alt: 'Chocolate-covered dates cut open to show the filling', position: '50% 55%' },
  sadu: { alt: 'Red, black and cream geometric patterns on woven cushions', position: '50% 30%' },
  oud: { alt: 'Oud chips next to a smoking incense burner', position: '50% 47%' },
  basket: { alt: 'Hands weaving palm leaves beside finished baskets', position: '50% 26%' },
  coffee: { alt: 'A brass dallah with patterned coffee cups and dates', position: '50% 57%' },
}

function useStoredList(key) {
  const [value, setValue] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key))
      return Array.isArray(saved) ? saved : []
    } catch {
      return []
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      // The demo remains usable in memory when storage is unavailable.
    }
  }, [key, value])
  return [value, setValue]
}

function ProductCard({ product, saved, toggle }) {
  const photo = productPhotos[product.id]
  return <article className="product">
    <div className="product-art">
      <img src={`/products/${product.id}.png`} alt={photo.alt} style={{ objectPosition: photo.position }} loading="lazy" />
      <button className="save" type="button" onClick={() => toggle(product.id)} aria-pressed={saved} aria-label={`Save ${product.title} to passport`}>
        <Bookmark size={20} fill={saved ? 'currentColor' : 'none'} />
      </button>
    </div>
    <div className="product-copy">
      <p className="kicker">{product.region} · {categories[product.category]}</p>
      <h3>{product.title}</h3>
      <p className="maker">{product.maker}</p>
      <p>{product.description}</p>
    </div>
  </article>
}

function App() {
  const [menu, setMenu] = useState(false)
  const [draft, setDraft] = useState('')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState(null)
  const [saved, setSaved] = useStoredList('mahalli-passport')
  const [wishes, setWishes] = useStoredList('mahalli-wishes')
  const [wishStatus, setWishStatus] = useState('')
  const results = searchProducts(query, category)

  function discover(value) {
    setDraft(value)
    setQuery(value.trim())
    setCategory(null)
    window.location.hash = 'explore'
    document.getElementById('explore').focus()
  }

  function toggle(id) {
    setSaved(previous => previous.includes(id) ? previous.filter(item => item !== id) : [...previous, id])
  }

  function submitWish(event) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = new FormData(form)
    const request = String(fields.get('request')).trim()
    if (!request) {
      setWishStatus('Enter a product or craft before submitting.')
      return
    }
    setWishes(previous => [...previous, {
      id: crypto.randomUUID(), request, emirate: fields.get('emirate'), category: Number(fields.get('category')),
    }])
    form.reset()
    setWishStatus('Wish added to this browser’s demo dashboard.')
  }

  function renderProduct(product) {
    return <ProductCard key={product.id} product={product} saved={saved.includes(product.id)} toggle={toggle} />
  }

  return <>
    <a className="skip" href="#main">Skip to content</a>
    <div className="announcement">From the heart of Al Dhafra <span>✦</span> Discover local, all year round</div>
    <header className="shell header">
      <a className="brand" href="#main" aria-label="Mahalli home">mahalli<span>.</span><small lang="ar" dir="rtl">محلي</small></a>
      <button className="menu" onClick={() => setMenu(!menu)} aria-expanded={menu} aria-controls="navigation" aria-label={menu ? 'Close menu' : 'Open menu'}>{menu ? <X /> : <Menu />}</button>
      <nav id="navigation" className={menu ? 'nav open' : 'nav'} aria-label="Main navigation">
        {links.map(([id, label]) => <a key={id} href={`#${id}`} onClick={() => setMenu(false)}>{label}{id === 'passport' && saved.length > 0 ? ` (${saved.length})` : ''}</a>)}
      </nav>
    </header>
    <main id="main">
      <section className="hero shell" aria-labelledby="hero-title">
        <div className="hero-copy">
          <p className="kicker">The UAE, beyond the familiar</p>
          <h1 id="hero-title">Every local treasure has <em>a story.</em></h1>
          <p className="intro">Discover the makers, flavours and traditions that make our Emirates extraordinary.</p>
          <a href="#explore" className="button solid">Explore the souq <ArrowDown size={17} /></a>
        </div>
        <img className="hero-art" src="/al-dhafra.jpg" alt="Black-and-white portrait of a smiling man beside a camel" width={1200} height={800} />
      </section>
      <div className="weave" aria-hidden="true" />
      <section className="search-band">
        <div className="shell search-layout">
          <div><p className="kicker">Discovery demo</p><h2>What are you looking for?</h2></div>
          <div>
            <form className="search-form" role="search" onSubmit={event => { event.preventDefault(); discover(draft) }}>
              <Search size={20} aria-hidden="true" />
              <input aria-label="Describe what you’re looking for" placeholder="Describe what you’re looking for…" value={draft} onChange={event => setDraft(event.target.value)} />
              <button type="submit">Search <ArrowRight size={16} /></button>
            </form>
            <button className="example" onClick={() => discover(example)}>Try “{example}”</button>
          </div>
        </div>
      </section>
      <section className="shell section" id="explore" tabIndex={-1}>
        <p className="kicker">The local edit</p><h2>Explore our local treasures</h2>
        <div className="filters" role="group" aria-label="Product category">
          {['All products', ...categories].map((label, index) => {
            const value = index === 0 ? null : index - 1
            return <button key={label} aria-pressed={category === value} onClick={() => setCategory(value)}>{label}</button>
          })}
        </div>
        <div className="results" aria-live="polite">{results.length} {results.length === 1 ? 'product' : 'products'}{query && ` for “${query}”`}. Sample catalogue with illustrative photos.
          {query && <button className="example" onClick={() => { setQuery(''); setDraft('') }}>Clear search</button>}
        </div>
        {results.length ? <div className="grid">{results.map(renderProduct)}</div> : <p>Try a different search or <a href="#wishes">add a wish</a>.</p>}
      </section>
      <section className="heritage section" id="stories">
        <div className="shell">
          <p className="kicker">Our heritage</p><h2>Traditions we carry forward</h2>
          <div className="grid">{stories.map(story => <article className="story" key={story.title}><p className="kicker">{categories[story.category]}</p><h3>{story.title}</h3><p>{story.text}</p></article>)}</div>
        </div>
      </section>
      <section className="shell section" id="passport">
        <p className="kicker">Your digital passport</p><h2>Saved treasures</h2>
        <p>Your bookmarks are saved in this browser.</p>
        {saved.length ? <div className="grid">{products.filter(product => saved.includes(product.id)).map(renderProduct)}</div> : <p>Use the bookmark on any <a href="#explore">product</a> to start your collection.</p>}
      </section>
      <section className="heritage section" id="wishes">
        <div className="shell split">
          <div><p className="kicker">Mahalli Wishes</p><h2>Wish it were closer?</h2><p>Tell us what you’d like to find in your emirate. Your wish stays in this browser and appears in the demo dashboard below.</p></div>
          <form className="wish-form" onSubmit={submitWish}>
            <label>What are you looking for?<input name="request" maxLength={120} required placeholder="e.g. Handwoven palm baskets" /></label>
            <label>Your emirate<select name="emirate" required defaultValue=""><option value="" disabled>Choose an emirate</option>{emirates.map(name => <option key={name}>{name}</option>)}</select></label>
            <label>Category<select name="category" required defaultValue=""><option value="" disabled>Choose a category</option>{categories.map((name, index) => <option value={index} key={name}>{name}</option>)}</select></label>
            <button className="button solid">Add a wish <ArrowRight size={16} /></button>
            <p role="status" className="status">{wishStatus}</p>
          </form>
        </div>
      </section>
      <section className="shell section" id="dashboard">
        <p className="kicker">Producer dashboard · Demo</p><h2>Where people are looking</h2>
        <p>Example demand by emirate and category.</p>
        <div className="table-wrap"><table><caption>Sample demand</caption><thead><tr><th scope="col">Emirate</th><th scope="col">Category</th><th scope="col">Wishes</th></tr></thead><tbody>
          {sampleDemand.map(row => <tr key={row.emirate}><td>{row.emirate}</td><td>{categories[row.category]}</td><td>{row.total}</td></tr>)}
        </tbody></table></div>
        <h3>Wishes from this browser ({wishes.length})</h3>
        {wishes.length ? <ul className="wish-list">{wishes.map(wish => <li key={wish.id}><strong>{wish.request}</strong><span>{wish.emirate} · {categories[wish.category]}</span></li>)}</ul> : <p>Submitted wishes will appear here.</p>}
      </section>
    </main>
    <footer><div className="shell footer"><a className="brand" href="#main">mahalli<span>.</span></a><p>Discover local. Beyond the festival.</p><small>Hackathon demo</small></div></footer>
  </>
}

createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>)
