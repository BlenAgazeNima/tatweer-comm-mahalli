import { useSyncExternalStore } from 'react'
import translations from './ar.json'

const listeners = new Set()
function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
function applyLanguage(arabic) {
  document.documentElement.lang = arabic ? 'ar' : 'en'
  document.documentElement.dir = arabic ? 'rtl' : 'ltr'
  listeners.forEach(listener => listener())
}
try { applyLanguage(sessionStorage.getItem('mahalli-language') === 'ar') } catch { applyLanguage(false) }
const isArabic = () => document.documentElement.lang === 'ar'
export function useLanguage() {
  return useSyncExternalStore(subscribe, isArabic)
}
export function t(value) {
  if (!isArabic() || typeof value !== 'string') return value
  const key = value.trim().replace(/\s+/g, ' ')
  return Object.hasOwn(translations,key) ? value.replace(value.trim(), translations[key]) : value
}
export function localized(row, field) {
  if (!row) return undefined
  return (isArabic() && row[field + '_ar']) || row[field]
}
export function Language() {
  const arabic = useLanguage()
  return <button type="button" className="language-switch" lang={arabic?'en':'ar'} onClick={()=>{
    applyLanguage(!arabic)
    try { sessionStorage.setItem('mahalli-language', arabic?'en':'ar') } catch { /* private mode */ }
  }}>{arabic?'English':'العربية'}</button>
}
