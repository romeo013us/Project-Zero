import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createApp} from '../server.mjs';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';
test('moderation HTML selects a new script URL and login works without legacy form named properties',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'zero-admin-ui-'));const app=createApp({dbPath:join(dir,'test.sqlite'),adminToken:'test-only-owner-code-32-characters'});
 await new Promise(r=>app.server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+app.server.address().port;
 try{
 const h=await(await fetch(base+'/admin')).text();assert.ok(h.includes('<select id="queue"><option value="pending">Needs review</option>'),'Pending nominations should be the default moderation queue');const src=h.match(/<script defer src="([^"]+)"/)[1];assert.notEqual(src,'/admin.js','New form must not load a cached legacy script');
 const script=await fetch(base+src);assert.equal(script.status,200);assert.match(script.headers.get('cache-control'),/no-store/);
 const elements={};function element(){return {hidden:false,disabled:false,value:'',checked:false,textContent:'',listeners:{},addEventListener(n,f){this.listeners[n]=f},replaceChildren(){},append(){},querySelector(){return elements['#signin']}}}
 for(const id of ['#access','#owner-code','#remember-device','#signin','#queue-controls','#queue','#refresh','#logout','#message','#entries','#counts','#events'])elements[id]=element();
 elements['#owner-code'].value='test-only-owner-code-32-characters';elements['#remember-device'].checked=true;elements['#queue'].value='pending';
 let logged=false;const calls=[];const mockFetch=async(path,options={})=>{calls.push({path,options});if(path==='/api/admin/login'){logged=true;return {ok:true,json:async()=>({ok:true})}}return {ok:logged,status:logged?200:401,json:async()=>logged?{entries:[],counts:[],events:[]}:{error:'Authorization required.'}}};
 runInNewContext(await script.text(),{document:{querySelector:id=>elements[id],createElement:element},fetch:mockFetch,AbortSignal,AbortController,setTimeout,clearTimeout,encodeURIComponent,JSON,Error,Promise,confirm:()=>true});
 await new Promise(r=>setImmediate(r));await elements['#access'].listeners.submit({preventDefault(){}});assert.deepEqual(JSON.parse(calls.find(c=>c.path==='/api/admin/login').options.body),{token:'test-only-owner-code-32-characters',remember:true});assert.equal(elements['#message'].textContent,'Queue loaded.');assert.equal(elements['#access'].hidden,true);assert.equal(elements['#owner-code'].value,'');
 }finally{await new Promise(r=>app.server.close(r));app.db.close();rmSync(dir,{recursive:true,force:true})}
});