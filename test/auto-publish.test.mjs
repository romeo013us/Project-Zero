import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createApp} from '../server.mjs';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
test('routine nominations publish instantly; flagged text stays private; only owner can hide or restore',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'pz-auto-'));const token='test-only-owner-token-32-characters';const app=createApp({dbPath:join(dir,'test.sqlite'),adminToken:token,publicURL:'https://example.com/'});
 await new Promise(r=>app.server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+app.server.address().port;
 const post=(path,body,auth=false)=>fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json',...(auth?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});
 const get=path=>fetch(base+path);const entry={name:'Example business',city:'Miami',country:'USA',story:'A great neighborhood business.',consent:true};
 try{
  assert.equal((await post('/api/nominate',{...entry,name:'Missing required city',city:''})).status,400);
  const r=await post('/api/nominate',entry);assert.equal(r.status,201);const a=await r.json();assert.equal(a.status,'approved');assert.equal((await get('/spotlight/'+a.id)).status,200);
  assert.equal((await post('/api/nominate',entry)).status,409);
  const b=await(await post('/api/nominate',{...entry,name:'Flagged',story:'Visit https://example.com or mail test@example.com'})).json();assert.equal(b.status,'pending');assert.equal((await get('/api/spotlight/'+b.id)).status,404);
  const c=await(await post('/api/nominate',{...entry,name:'Script fixture',story:'<script>alert(1)</script>'})).json();assert.equal(c.status,'pending');assert.equal((await get('/api/spotlight/'+c.id)).status,404);
  assert.equal((await(await get('/api/stats')).json()).approved,1);
  assert.equal((await get('/api/admin/entries')).status,401);
  assert.equal((await post('/api/admin/moderate',{id:a.id,status:'rejected'})).status,401);
  assert.equal((await post('/api/admin/moderate',{id:a.id,status:'rejected'},true)).status,200);
  assert.equal((await get('/spotlight/'+a.id)).status,404);
  assert.equal((await(await get('/api/stats')).json()).approved,0);
  assert.equal((await post('/api/admin/moderate',{id:a.id,status:'approved'},true)).status,200);
  assert.equal((await get('/spotlight/'+a.id)).status,200);
 }finally{await new Promise(r=>app.server.close(r));app.db.close();rmSync(dir,{recursive:true,force:true})}
});
test('clean nominations publish automatically even when owner moderation is not configured; flagged stay private',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'pz-auto-nomod-'));const app=createApp({dbPath:join(dir,'test.sqlite'),publicURL:'https://example.com/'});
 await new Promise(r=>app.server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+app.server.address().port;
 const post=body=>fetch(base+'/api/nominate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const entry={name:'Clean business',city:'Miami',country:'USA',story:'A great neighborhood business.',consent:true};
 try{
  const r=await post(entry);assert.equal(r.status,201);const a=await r.json();
  assert.equal(a.status,'approved','clean nomination must not wait for owner approval');
  assert.equal((await fetch(base+'/spotlight/'+a.id)).status,200);
  assert.equal((await(await fetch(base+'/api/stats')).json()).approved,1);
  const b=await(await post({...entry,name:'Flagged business',story:'Visit https://example.com'})).json();
  assert.equal(b.status,'pending','flagged nomination must stay private for review');
  assert.equal((await fetch(base+'/api/spotlight/'+b.id)).status,404);
  assert.equal((await(await fetch(base+'/api/stats')).json()).approved,1);
 }finally{await new Promise(r=>app.server.close(r));app.db.close();rmSync(dir,{recursive:true,force:true})}
});
