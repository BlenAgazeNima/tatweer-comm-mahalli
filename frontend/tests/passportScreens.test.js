import { createServer } from 'vite'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import assert from 'node:assert/strict'

globalThis.document={documentElement:{lang:'en'}}
globalThis.entries=[]
const server=await createServer({
  optimizeDeps:{noDiscovery:true,include:[]},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom',
  plugins:[{name:'passport-fixtures',enforce:'pre',transform(source,id){
    if(id.endsWith("/Locale.jsx"))return source.replace("useSyncExternalStore(subscribe, isArabic)", "useSyncExternalStore(subscribe, isArabic, isArabic)")
    if(id.endsWith('/context/AuthContext.jsx'))return 'export const useAuth=()=>({user:{id:"test"}})'
    if(id.endsWith('/App.jsx'))return `
      export const Form=()=>null,Resource=({children})=>children({display_name:"Visitor",saved_products:globalThis.entries}),
        useResource=()=>({}),priceLabel=()=>"AED 15",safeUrl=url=>url
    `
    if(id.endsWith('/services/api.js'))return 'export const api={},apiRequest=()=>null'
  }}]
})
try {
  const {Passport}=await server.ssrLoadModule('/src/Passport.jsx')
  const render=()=>renderToStaticMarkup(React.createElement(MemoryRouter,{},React.createElement(Passport)))
  assert.match(render(),/Find something to save/)
  globalThis.entries=[{id:'1',product_id:'p',personal_note:'Gift',saved_at:'2026-01-01T00:00:00Z',products:{
    name:'Dates',name_ar:'تمور',producers:{id:'m',business_name:'Farm',emirate:'Abu Dhabi'},
    categories:{id:'dates',slug:'dates',name:'Food'},purchase_channels:[{label:'Shop',url:'https://example.org/'}]
  }}]
  const en=render()
  for(const phrase of ['Visitor','Gift','Heritage stamps','/producers/m','https://example.org/','Saved on'])assert.ok(en.includes(phrase))
  assert.doesNotMatch(en,/Purchased It|Tried It/)
  document.documentElement.lang='ar'
  const ar=render()
  assert.match(ar,/أختام التراث/)
  assert.match(ar,/تمور/)
  assert.doesNotMatch(ar,/Discovery timeline/)
}finally{await server.close()}
