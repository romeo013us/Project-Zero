import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {randomUUID} from 'node:crypto';
import {createApp} from './server.mjs';

test('production refuses missing managed database credentials',async()=>{
 const {openManagedDatabase}=await import('./mysql-storage.mjs');
 await assert.rejects(openManagedDatabase({}),/DB_HOST/);
});

test('managed MySQL retains nominations, votes, moderation and counters across app replacement', {skip:process.env.PZ_MYSQL_TEST!=='1'},async()=>{
 const {openManagedDatabase}=await import('./mysql-storage.mjs');
 const token='project-zero-ci-owner-token-only-1234567890';
 const suffix=randomUUID();
 const name='CI fixture '+suffix;
 let app,db,base,id;
 const start=async()=>{db=await openManagedDatabase(process.env);app=createApp({database:db,adminToken:token,publicURL:'https://example.com'});app.server.listen(0,'127.0.0.1');await once(app.server,'listening');base='http://127.0.0.1:'+app.server.address().port;};
 const stop=async()=>{if(app){await new Promise((resolve,reject)=>app.server.close(err=>err?reject(err):resolve()));app=null;}if(db){await db.close();db=null;}};
 const get=async(path,headers={})=>{const r=await fetch(base+path,{headers});assert.equal(r.status,200,path);return r.json();};
 const post=async(path,p,headers={})=>fetch(base+path,{method:'POST',headers:{'content-type':'application/json',...headers},body:JSON.stringify(p)});
 try{
  await start();
  const before=(await get('/api/stats')).approved;
  const nomination={name,city:'Test City',country:'Test Country',story:'Integration fixture, not a real public nomination.',consent:true};
  const r=await post('/api/nominate',nomination);assert.equal(r.status,201,await r.clone().text());const created=await r.json();id=created.id;assert.equal(created.status,'approved');
  assert.equal((await get('/api/stats')).approved,before+1);
  const dupe=await post('/api/nominate',nomination);assert.equal(dupe.status,409);
  const voter=randomUUID();const first=await post('/api/support/'+id,{voter});assert.equal(first.status,200);assert.deepEqual(await first.json(),{supportCount:1,added:true});
  const second=await post('/api/support/'+id,{voter});assert.deepEqual(await second.json(),{supportCount:1,added:false});
  await stop();await start();
  assert.equal((await get('/api/stats')).approved,before+1);
  assert.equal((await get('/api/spotlight/'+id)).entry.name,name);
  assert.equal((await get('/api/spotlight/'+id)).entry.supportCount,1);
  assert.ok((await get('/api/entries?city=Test%20City')).entries.some(e=>e.id===id));
  assert.ok((await get('/api/recognition')).global.some(e=>e.id===id));
  assert.equal((await post('/api/admin/moderate',{id,status:'pending'},{authorization:'Bearer '+token})).status,200);
  await stop();await start();
  assert.equal((await get('/api/stats')).approved,before);
  assert.ok((await get('/api/admin/entries?status=pending',{authorization:'Bearer '+token})).entries.some(e=>e.id===id));
  assert.equal((await post('/api/admin/moderate',{id,status:'approved'},{authorization:'Bearer '+token})).status,200);
  assert.equal((await get('/api/spotlight/'+id)).entry.supportCount,1);
 }finally{if(app&&id)await post('/api/admin/moderate',{id,status:'delete'},{authorization:'Bearer '+token}).catch(()=>{});await stop();}
});
