import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createApp} from '../server.mjs';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
test('production nominations, video validation, private moderation and filtered public wall',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'zero-launch-'));
 const token='test-only-token-at-least-32-characters';
 const app=createApp({dbPath:join(dir,'test.sqlite'),publicURL:'https://projectzero.example.com/',adminToken:token});
 await new Promise(r=>app.server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+app.server.address().port;
 const get=(p,auth=false)=>fetch(base+p,{headers:auth?{Authorization:'Bearer '+token}:{}});
 const post=(p,body,auth=false)=>fetch(base+p,{method:'POST',headers:{'Content-Type':'application/json',...(auth?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});
 const entry={name:'Test business',city:'Miami',country:'United States',website:'https://example.com',story:'Test fixture only.',video:'https://www.youtube.com/shorts/example',consent:true};
 try{
  assert.equal((await(await get('/api/readiness')).json()).publicURL,'https://projectzero.example.com/');
  assert.equal((await get('/api/admin/entries')).status,401);
  assert.equal((await get('/admin')).status,200);assert.match((await get('/admin')).headers.get('x-robots-tag'),/noindex/);
  assert.equal((await post('/api/event?kind=share_intent&source=participant',{})).status,200);
  assert.equal((await post('/api/event?kind=untrusted&source=participant',{})).status,400);
  const metrics=await(await get('/api/admin/entries',true)).json();assert.ok(metrics.events.some(e=>e.kind==='share_intent'&&e.n===1));
  assert.equal((await post('/api/nominate',{...entry,video:'javascript:alert(1)'})).status,400);
  const response=await post('/api/nominate',entry);assert.equal(response.status,201);const {id,status}=await response.json();assert.equal(status,'pending');assert.equal((await(await get('/api/stats')).json()).approved,0);assert.equal((await get('/api/spotlight/'+id)).status,404);
  assert.equal((await(await get('/api/stats')).json()).approved,1);
  assert.equal((await post('/api/admin/moderate',{id,status:'approved'})).status,401);
  assert.equal((await post('/api/admin/moderate',{id,status:'approved'},true)).status,200);
  const wall=await(await get('/api/entries?city=Miami')).json();assert.equal(wall.entries[0].video,entry.video);
  assert.equal((await(await get('/api/entries?city=Chicago')).json()).entries.length,0);
  assert.equal((await(await get('/api/stats')).json()).approved,1);
  assert.equal((await post('/api/admin/moderate',{id,status:'rejected'},true)).status,200);assert.equal((await get('/api/spotlight/'+id)).status,404);
  assert.equal((await(await get('/api/stats')).json()).approved,0);
 }finally{await new Promise(r=>app.server.close(r));app.db.close();rmSync(dir,{recursive:true,force:true})}
});
