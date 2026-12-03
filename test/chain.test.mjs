import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createApp} from '../server.mjs';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
test('only approved spotlights are public and can refer new approved participants',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'pz-chain-'));const app=createApp({dbPath:join(dir,'test.sqlite'),publicURL:'https://projectzero.example.com/',adminToken:'test-only-secret-longer-than-32-characters'});
 await new Promise(r=>app.server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+app.server.address().port;
 const get=p=>fetch(base+p);const nominate=async(name,ref='')=>{const r=await fetch(base+'/api/nominate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,city:'Miami',country:'United States',story:'Test fixture only',consent:true,ref})});assert.equal(r.status,201);return (await r.json()).id;};
 try{
 const parent=await nominate('Parent fixture');assert.equal((await get('/api/spotlight/'+parent)).status,200);app.moderate(parent,'pending');
 assert.equal((await get('/api/spotlight/'+parent)).status,404);
 const ignored=await nominate('Pending parent fixture',parent);
 app.moderate(parent,'approved');
 const profile=await get('/api/spotlight/'+parent);assert.equal(profile.status,200);assert.equal((await profile.json()).entry.name,'Parent fixture');
 assert.equal((await get('/spotlight/'+parent)).status,200);
 const child=await nominate('Referred fixture',parent);
 const stats=async()=>await(await get('/api/growth')).json();
 assert.equal((await stats()).referredApproved,1);
 app.moderate(child,'approved');app.moderate(ignored,'approved');
 const growth=await stats();assert.equal(growth.referredApproved,1);assert.equal(growth.approved,3);assert.equal(growth.countries[0].approved,3);
 assert.equal((await(await get('/api/spotlight/'+parent)).json()).referredApproved,1);
 app.moderate(parent,'rejected');assert.equal((await get('/api/spotlight/'+parent)).status,404);assert.equal((await stats()).referredApproved,0);
 }finally{await new Promise(r=>app.server.close(r));app.db.close();rmSync(dir,{recursive:true,force:true})}
});
