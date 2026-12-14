import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

// A recovery link must never reuse a browser's existing signed-in account.
export const resetting = window.location.pathname.replace(/\/$/, '') === '/reset-password'
// Capture the return type before the auth client clears the fragment.
export const producerEmailReturn = new URLSearchParams(window.location.hash.slice(1)).get('type') === 'magiclink'
export const recoveryLink = resetting && new URLSearchParams(window.location.hash.slice(1)).get('type') === 'recovery'
export const supabase = url && key ? createClient(url, key, resetting ? {
  auth: { persistSession: false, autoRefreshToken: false, storageKey: 'mahalli-recovery' }
} : {}) : null

// In-memory only. Do not retain addresses or passwords between requests.
let retryAt = 0
let pending = false
export async function requestAuthEmail(send) {
  const wait = Math.ceil((retryAt - Date.now()) / 1000)
  if (pending) throw new Error('An email request is already in progress.')
  if (wait > 0) throw new Error(`Check your inbox and spam folder. Please wait ${wait} seconds before trying again.`)
  pending = true
  try {
    const {data, error} = await send()
    if (error?.status === 429 || error?.code === 'over_email_send_rate_limit') {
      retryAt = Date.now() + 60000
      throw new Error('Mahalli has reached its email limit. Check your inbox and spam folder for an earlier message. If none arrived, try again in an hour.')
    }
    if (error && error.code !== 'user_not_found') throw error
    retryAt = Date.now() + 60000
    return data
  } finally {
    pending = false
  }
}
