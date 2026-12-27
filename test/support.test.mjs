import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createApp} from '../server.mjs';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
test('community support persists without inflating unique spotlight count or leaking pending nominations',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'pz-support-'));
 const token='test-only-owner-token-32-characters';
 const config={dbPath:join(dir,'test.sqlite'),adminToken:token,publicURL:'https://example.com/'};
 let app,base;
 async function start(){app=createApp(config);await new Promise(r=>app.server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+app.server.address().port;}
 async function stop(){if(app){await new Promise(r=>app.server.close(r));app.db.close();app=null;}}
 const get=path=>fetch(base+path);
 const post=(path,body,headers={})=>fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body)});
 const entry={name:'Support fixture',city:'Miami',country:'United States',story:'Test fixture only',consent:true};
 const voter=randomUUID(),voter2=randomUUID();
 try{
  await start();
  const submitted=await post('/api/nominate',entry);assert.equal(submitted.status,201);
  const {id,status}=await submitted.json();assert.equal(status,'pending');const path='/api/support/'+id;assert.equal((await post(path,{voter})).status,404);await app.moderate(id,'approved');
  const duplicate=await post('/api/nominate',entry);assert.equal(duplicate.status,409);assert.equal((await duplicate.json()).existingId,id);
  assert.equal((await post(path,{voter:'invalid'})).status,400);
  assert.equal((await post(path,{voter},{Origin:'https://unrelated.example'})).status,403);
  const first=await post(path,{voter});assert.equal(first.status,200);assert.deepEqual(await first.json(),{supportCount:1,added:true});
  const repeat=await post(path,{voter});assert.deepEqual(await repeat.json(),{supportCount:1,added:false});
  const another=await post(path,{voter:voter2});assert.deepEqual(await another.json(),{supportCount:2,added:true});
  assert.equal((await(await get('/api/stats')).json()).approved,1);
  assert.equal((await(await get('/api/entries')).json()).entries[0].supportCount,2);
  assert.match(await(await get('/')).text(),/data-pz-support=/);
  assert.match(await(await get('/spotlight/'+id)).text(),/Support this business/);
  assert.equal((await get('/support-v1.js')).status,200);
  await stop();await start();
  assert.equal((await(await get('/api/spotlight/'+id)).json()).entry.supportCount,2);
  assert.deepEqual(await(await post(path,{voter})).json(),{supportCount:2,added:false});
  app.moderate(id,'pending');
  assert.equal((await post(path,{voter:randomUUID()})).status,404);
  const privateDuplicate=await post('/api/nominate',entry);assert.equal(privateDuplicate.status,409);assert.equal((await privateDuplicate.json()).existingId,undefined);
  app.moderate(id,'approved');
  assert.equal((await(await get('/api/spotlight/'+id)).json()).entry.supportCount,2);
  const deleted=await post('/api/admin/moderate',{id,status:'delete'},{Authorization:'Bearer '+token});assert.equal(deleted.status,200);
  assert.equal(app.db.prepare('SELECT count(*) AS n FROM spotlight_support WHERE entry_id=?').get(id).n,0);
 }finally{await stop();rmSync(dir,{recursive:true,force:true})}
});
