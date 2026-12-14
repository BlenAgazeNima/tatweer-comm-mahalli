import { createServer } from 'vite'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import assert from 'node:assert/strict'
const server=await createServer({optimizeDeps:{noDiscovery:true,include:[]},server:{middlewareMode:true,hmr:false},appType:'custom',plugins:[{name:'mock-session',enforce:'pre',transform(_,id){
if(id.endsWith('/context/AuthContext.jsx'))return 'export const useAuth=()=>globalThis.testAuth; export const AuthProvider=()=>null'
if(id.endsWith('/Locale.jsx'))return 'export const useLanguage=()=>false,t=x=>x,localized=(o,k)=>o[k],Language=()=>null'
if(id.endsWith('/App.jsx'))return 'export const Form=({children,label})=><form>{children}<button>{label}</button></form>,Resource=({children})=>children({business:globalThis.testBusiness}),useResource=()=>null,amount=Number,optional=x=>x,emirates=[]'
if(id.endsWith('/services/api.js'))return 'export const api={},apiRequest=()=>null'
}}]})
try {
 const {ApplicationForm,StoryComposer}=await server.ssrLoadModule('/src/Management.jsx')
 const render=c=>renderToStaticMarkup(React.createElement(MemoryRouter,{},React.createElement(c)))
 globalThis.testAuth={user:null}
 assert.equal(render(ApplicationForm).match(/<input /g).length,1)
 assert.match(render(ApplicationForm),/type="email"/)
 globalThis.testAuth={user:{email:'test@example.com',user_metadata:{producer_setup:true}}}
 assert.doesNotMatch(render(ApplicationForm),/business_name/)
 globalThis.testAuth.user.email_confirmed_at='verified'
 assert.match(render(ApplicationForm),/business_name/)
 assert.match(render(ApplicationForm),/new-password/)
 globalThis.testAuth.user.user_metadata={}
 assert.doesNotMatch(render(ApplicationForm),/new-password/)
 globalThis.testBusiness={listing_type:'registered',status:'pending'}
 assert.doesNotMatch(render(StoryComposer),/Publish story/)
 globalThis.testBusiness.status='approved'
 assert.match(render(StoryComposer),/Publish story/)
 globalThis.testBusiness.listing_type='demo'
 assert.doesNotMatch(render(StoryComposer),/Publish story/)
 console.log('Email only, unverified, new verified, existing verified, pending, approved and demo screens passed')
}finally{await server.close()}
