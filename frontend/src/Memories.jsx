import { useLanguage, t, localized } from './Locale'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Feather } from 'lucide-react'
import { Form, Resource, useResource } from './App'
import { api, apiRequest } from './services/api'

export function ShareMemory() {
  useLanguage()
  const [open, setOpen] = useState(false)
  const [sent, setSent] = useState(false)
  const mine = useResource('/api/memories/mine')
  return <section className="memory-panel mah-panel">
    <div className="memory-heading">
      <div><h2>{t("What do you remember?")}</h2>
        <p>{t("A family recipe, a festival in Liwa, the first craft you learned.")}</p>
      </div>
      <button className="mah-button" aria-expanded={open} aria-controls="memory-form" onClick={()=>{
        setOpen(!open)
        setSent(false)
      }}><Feather size={18}/>{t(open ? 'Close form' : 'Share a memory')}</button>
    </div>
    <div hidden={!open} id="memory-form">
      <Form className="business-form" label="Submit for review" action={async (fields,form)=>{
        const {file, ...memory} = Object.fromEntries(fields)
        if(file?.size > 4*1024*1024) throw new Error('Choose a photo up to 4 MB.')
        if(file?.size) await apiRequest('/api/memories/with-cover',{method:'POST',body:fields})
        else await api.post('/api/memories',{...memory,consent:fields.has('consent')})
        form.reset()
        setOpen(false)
        setSent(true)
        mine.reload()
        return ''
      }}>
        <label>{t("Title")}<input name="title" required minLength={3} maxLength={150} placeholder={t("Fridays in my grandmother’s kitchen")}/></label>
        <label>{t("Public name (optional)")}<input name="credit" autoComplete="off" maxLength={60} placeholder={t("Anonymous")}/></label>
        <label className="wide">{t("Your memory")}<textarea name="content" required rows={6} minLength={30} placeholder={t("Start with a place, a sound or a smell. Write at least 30 characters.")}/></label>
        <label className="wide">{t("Memory photo (optional, up to 4 MB)")}<input type="file" name="file" accept="image/jpeg,image/png,image/webp"/></label>
        <p className="wide">{t("An admin will review your memory before publication. Leave out private details and get permission before naming others.")}</p>
        <label className="wide mah-check"><input type="checkbox" name="consent" required/>{t("I have permission to share this memory and its photo and agree to publish it with my chosen credit.")}</label>
      </Form>
    </div>
    {sent && <p role="status">{t("Thank you. Your memory is waiting for review.")}</p>}
    {mine.error && <p role="alert">{t("Couldn’t load your submissions. ")}<button onClick={mine.reload}>{t("Retry")}</button></p>}
    {!!mine.data?.memories.length && <details><summary>{t("My submissions")}</summary>
      {mine.data.memories.map(item=><p key={item.id}>
        {item.status==='published' ? <Link to={'/customer/stories/memory-'+item.id}>{localized(item, 'title')}</Link> : item.title}
        {' '}<span className="badge">{t(item.status)}</span>
      </p>)}
    </details>}
  </section>
}

export function MemoryReview() {
  useLanguage()
  const queue = useResource('/api/memories/pending')
  const [notice, setNotice] = useState('')
  return <section><h2>{t("Memories and product stories")}</h2>
    {notice && <p role="status">{t(notice)}</p>}
    <Resource resource={queue}>{({memories})=>memories.length ? memories.map(item=>
      <article className="mah-panel review-card" key={item.id}>
        <small>{new Date(item.created).toLocaleDateString('en-GB')}</small>
        <h3>{localized(item, 'title')}</h3><p>{t("Public credit · ")}{item.credit}</p>
        {item.cover_image_url && <img className="listing-photo" src={item.cover_image_url} alt={item.title}/>}<div className="mah-prose">{localized(item, 'content')}</div>
        <Form label="Confirm decision" action={async fields=>{
          const result = await api.patch('/api/memories/'+item.id,{decision:fields.get('decision')})
          setNotice(item.title+' · '+result.status)
          queue.reload()
          return ''
        }}>
          <label>{t("Decision")}<select name="decision" required defaultValue="">
            <option disabled value="">{t("Choose a decision")}</option>
            <option value="publish">{t("Publish in Our heritage")}</option>
            <option value="decline">{t("Decline")}</option>
          </select></label>
        </Form>
      </article>) : <p className="empty-page">{t("No memories are waiting for review.")}</p>}</Resource>
  </section>
}
