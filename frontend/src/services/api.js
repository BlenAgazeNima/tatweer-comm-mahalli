import { supabase } from './supabase'

const API_URL = (
  import.meta.env.VITE_API_URL ||
  'http://127.0.0.1:8000'
).replace(/\/+$/, '')

// Only anonymous catalogue reads can be shared across routes and sessions.
const publicReads = new Map()
const publicPath = /^\/api\/(?:categories|products(?:\/[^/?]+)?|producers\/[^/?]+|stories(?:\/[^/?]+)?|search\/standard)(?:\?|$)/

function get(endpoint, refresh = false) {
  // Keep search terms out of URLs, access logs and the shared catalogue cache.
  if (endpoint.startsWith('/api/search/standard?')) {
    const fields = Object.fromEntries(new URLSearchParams(endpoint.split('?')[1]))
    return apiRequest('/api/search/standard', {method:'POST', body:JSON.stringify(fields)})
  }
  if (!publicPath.test(endpoint)) return apiRequest(endpoint)
  const cached = publicReads.get(endpoint)
  if (!refresh && cached?.expires > Date.now()) return cached.request
  const request = apiRequest(endpoint)
  const ttl = endpoint === '/api/categories' ? 300000 : 30000
  if (publicReads.size >= 32) publicReads.delete(publicReads.keys().next().value)
  publicReads.set(endpoint, {request, expires: Date.now()+ttl})
  request.catch(()=>{
    if (publicReads.get(endpoint)?.request === request) publicReads.delete(endpoint)
  })
  return request
}

export async function apiRequest(
  endpoint,
  options = {}
) {
  const {
    data: { session },
    error: sessionError
  } = supabase && !endpoint.startsWith('/api/search/') && (options.method || !publicPath.test(endpoint)) ? await supabase.auth.getSession() : { data: { session: null } }

  if (sessionError) {
    throw new Error(sessionError.message)
  }

  const headers = new Headers(options.headers || {})

  if (
    options.body &&
    !(options.body instanceof FormData)
  ) {
    headers.set('Content-Type', 'application/json')
  }

  if (session?.access_token) {
    headers.set(
      'Authorization',
      `Bearer ${session.access_token}`
    )
  }

  let response

  try {
    response = await fetch(
      `${API_URL}${endpoint}`,
      {
        ...options,
        headers
      }
    )
  } catch {
    throw new Error(
      'Unable to connect to Mahalli. Please try again.'
    )
  }

  const text = await response.text()

  let data

  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = text
  }

  if (!response.ok) {
    const detail = data?.detail

    const message = Array.isArray(detail)
      ? detail.map(item => item.msg).join(', ')
      : typeof detail === 'string'
        ? detail
        : 'Something went wrong.'

    throw new Error(message)
  }

  if (options.method && /^\/api\/(producer|admin|stories|memories|dashboard)(\/|$)/.test(endpoint)) publicReads.clear()
  return data
}

export const api = {
  get,

  post: (endpoint, body) =>
    apiRequest(endpoint, {
      method: 'POST',
      body: JSON.stringify(body)
    }),

  patch: (endpoint, body) =>
    apiRequest(endpoint, {
      method: 'PATCH',
      body: JSON.stringify(body)
    }),

  delete: (endpoint) =>
    apiRequest(endpoint, {
      method: 'DELETE'
    }),

  upload: (endpoint, file) => {
    const formData = new FormData()
    formData.append('file', file)

    return apiRequest(endpoint, {
      method: 'POST',
      body: formData
    })
  }
}
