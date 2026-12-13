import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowLeft, MailCheck, KeyRound } from 'lucide-react'
import { supabase, recoveryLink, requestAuthEmail } from './services/supabase'
import { Form } from './App'

export function Recovery({ reset = false }) {
  const [params] = useSearchParams()
  const role = params.get('as')
  const back = role === 'admin' ? '/admin/login' : role === 'producer' ? '/signin?as=producer' : '/signin'
  const [step, setStep] = useState(reset ? 'checking' : 'request')
  useEffect(() => {
    if (!reset) return
    let active = true
    async function checkLink() {
      try {
        const result = recoveryLink && supabase && await supabase.auth.getSession()
        if (active) setStep(result?.data?.session && !result.error ? 'change' : 'expired')
      } catch {
        if (active) setStep('expired')
      } finally {
        window.history.replaceState(window.history.state, '', '/reset-password')
      }
    }
    checkLink()
    return () => { active = false }
  }, [reset])

  async function request(fields) {
    if (!supabase) throw new Error('Password recovery is unavailable right now.')
    await requestAuthEmail(() => supabase.auth.resetPasswordForEmail(fields.get('email').trim(), {
      redirectTo: window.location.origin + '/reset-password'
    }))
    setStep('sent')
    return ''
  }

  async function change(fields, form) {
    const password = fields.get('password')
    if (password !== fields.get('confirm')) throw new Error('The passwords do not match.')
    const { error } = await supabase.auth.updateUser({ password })
    if (error) {
      if (error.status === 401 || error.code === 'session_not_found') {
        setStep('expired')
        return ''
      }
      throw error
    }
    form.reset()
    setStep('done')
    await supabase.auth.signOut({scope:'global'})
    return ''
  }

  return <main className="entrance customer-login">
    <div className="landscape"><div className="brand">Mahalli <span lang="ar">محلي</span></div></div>
    <section className="entry-content"><div aria-live="polite">
      <small>Mahalli · Account recovery</small>
      {step === 'checking' && <p role="status">Checking your link…</p>}
      {step === 'request' && <>
        <h1>Forgot your password?</h1>
        <p>Enter the email you use for Mahalli. We’ll send a private reset link through Supabase.</p>
        <Form className="login" label="Send reset link" action={request}>
          <label>Email<input name="email" type="email" autoComplete="email" required/></label>
        </Form>
      </>}
      {step === 'sent' && <>
        <h1><MailCheck/> Check your email</h1>
        <p>If that address belongs to a Mahalli account, look for a password reset email from Supabase. Check your spam folder too.</p>
        <button className="toggle" onClick={()=>setStep('request')}>Use another email</button>
      </>}
      {step === 'expired' && <>
        <h1>Link unavailable</h1>
        <p>This reset link is missing, expired or already used. Request a new one and open the most recent email.</p>
        <a className="mah-button" href="/forgot-password">Request a new link</a>
      </>}
      {step === 'change' && <>
        <h1>Choose a new password</h1>
        <p>Use at least eight characters and a password you don’t use elsewhere.</p>
        <Form className="login" label="Update password" action={change}>
          <label>New password<input required type="password" name="password" autoComplete="new-password" minLength={8}/></label>
          <label>Confirm new password<input required type="password" name="confirm" autoComplete="new-password" minLength={8}/></label>
        </Form>
      </>}
      {step === 'done' && <>
        <h1><KeyRound/> Password updated</h1>
        <p>Sign in to Mahalli with your new password.</p>
        <a className="mah-button" href="/signin">Sign in</a>
        <a className="guest" href="/signin?as=producer">Producer sign in</a>
        <a className="guest" href="/admin/login">Admin sign in</a>
      </>}
      {!reset && <a className="guest" href={back}><ArrowLeft size={17}/> Back to sign in</a>}
    </div></section>
  </main>
}
