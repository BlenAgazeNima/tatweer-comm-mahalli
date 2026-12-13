import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Feather } from 'lucide-react'
import { Form, Resource, useResource } from './App'
import { api } from './services/api'

export function ShareMemory() {
  const [open, setOpen] = useState(false)
  const [sent, setSent] = useState(false)
  const mine = useResource('/api/memories/mine')
  return <section className="memory-panel mah-panel">
    <div className="memory-heading">
      <div><h2>What do you remember?</h2>
        <p>A family recipe, a festival in Liwa, the first craft you learned.</p>
      </div>
      <button className="mah-button" aria-expanded={open} aria-controls="memory-form" onClick={()=>{
        setOpen(!open)
        setSent(false)
      }}><Feather size={18}/>{open ? 'Close form' : 'Share a memory'}</button>
    </div>
    <div hidden={!open} id="memory-form">
      <Form className="business-form" label="Submit for review" action={async (fields,form)=>{
        await api.post('/api/memories', {...Object.fromEntries(fields), consent:fields.has('consent')})
        form.reset()
        setOpen(false)
        setSent(true)
        mine.reload()
        return ''
      }}>
        <label>Title<input name="title" required minLength={3} maxLength={150} placeholder="Fridays in my grandmother’s kitchen"/></label>
        <label>Public name (optional)<input name="credit" autoComplete="off" maxLength={60} placeholder="Anonymous"/></label>
        <label className="wide">Your memory<textarea name="content" required rows={6} minLength={30} maxLength={6000} placeholder="Start with a place, a sound or a smell. Write at least 30 characters."/></label>
        <p className="wide">An admin will review your memory before publication. Leave out private details and get permission before naming others.</p>
        <label className="wide mah-check"><input type="checkbox" name="consent" required/>I have permission to share this memory and agree to publish it with my chosen credit.</label>
      </Form>
    </div>
    {sent && <p role="status">Thank you. Your memory is waiting for review.</p>}
    {mine.error && <p role="alert">Couldn’t load your submissions. <button onClick={mine.reload}>Retry</button></p>}
    {!!mine.data?.memories.length && <details><summary>My submissions</summary>
      {mine.data.memories.map(item=><p key={item.id}>
        {item.status==='published' ? <Link to={'/customer/stories/memory-'+item.id}>{item.title}</Link> : item.title}
        {' '}<span className="badge">{item.status}</span>
      </p>)}
    </details>}
  </section>
}

export function MemoryReview() {
  const queue = useResource('/api/memories/pending')
  const [notice, setNotice] = useState('')
  return <section><h2>Community memories</h2>
    {notice && <p role="status">{notice}</p>}
    <Resource resource={queue}>{({memories})=>memories.length ? memories.map(item=>
      <article className="mah-panel review-card" key={item.id}>
        <small>{new Date(item.created).toLocaleDateString('en-GB')}</small>
        <h3>{item.title}</h3><p>Public credit · {item.credit}</p>
        <div className="mah-prose">{item.content}</div>
        <Form label="Confirm decision" action={async fields=>{
          const result = await api.patch('/api/memories/'+item.id,{decision:fields.get('decision')})
          setNotice(item.title+' · '+result.status)
          queue.reload()
          return ''
        }}>
          <label>Decision<select name="decision" required defaultValue="">
            <option disabled value="">Choose a decision</option>
            <option value="publish">Publish in Our heritage</option>
            <option value="decline">Decline</option>
          </select></label>
        </Form>
      </article>) : <p className="empty-page">No memories are waiting for review.</p>}</Resource>
  </section>
}
