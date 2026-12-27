import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createApp} from '../server.mjs';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
test('recognition uses saved support, weekly dates, ties and approved-only city leaders',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'pz-recognition-'));
 const app=createApp({dbPath:join(dir,'test.sqlite'),adminToken:'test-only-owner-token-32-characters',publicURL:'https://example.com/'});
 await new Promise(r=>app.server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+app.server.address().port;
 const get=async path=>{const r=await fetch(base+path);assert.equal(r.status,200);return r.json();};
 const post=async(path,body)=>{const r=await fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});assert.ok(r.ok,await r.clone().text());return r.json();};
 const nominate=async(name,city,region)=> (await post('/api/nominate',{name,city,region,country:'United States',story:'Fixture only',consent:true})).id;
 const support=async(id,n)=>{for(let i=0;i<n;i++)await post('/api/support/'+id,{voter:randomUUID()});};
 try{
  const empty=await get('/api/recognition');assert.deepEqual(empty.global,[]);assert.deepEqual(empty.weekly,[]);assert.deepEqual(empty.cities,[]);
  const a=await nominate('A fixture','Springfield','IL'),b=await nominate('B fixture','Springfield','IL'),c=await nominate('C fixture','Springfield','MA'),d=await nominate('Hidden fixture','Miami','FL'),e=await nominate('Zero fixture','Miami','FL');
  for(const id of [a,b,c,d,e])await app.moderate(id,'approved');
  await support(a,3);await support(b,2);await support(c,2);await support(d,4);
  app.db.prepare('UPDATE spotlight_support SET created=? WHERE entry_id=?').run('2000-01-01T00:00:00.000Z',a);
  app.moderate(d,'rejected');
  const x=await get('/api/recognition');
  assert.deepEqual(x.global.map(r=>[r.id,r.supportCount,r.rank]),[[a,3,1],[b,2,2],[c,2,2]]);
  assert.deepEqual(x.weekly.map(r=>[r.id,r.supportCount,r.rank]),[[b,2,1],[c,2,1]]);
  assert.deepEqual(x.cities.map(r=>r.id).sort(),[a,c].sort());
  assert.equal(x.totalSupport,7);
  assert.equal((await get('/api/stats')).approved,4);
  const html=await(await fetch(base+'/')).text();
  assert.match(html,/Business of the Week/);assert.match(html,/Global Spotlight Leaders/);assert.match(html,/City Champions/);
  assert.match(html,/id="recognition-global"[^>]*>[\s\S]*A fixture/);
  assert.doesNotMatch(JSON.stringify(x),/Hidden fixture|Zero fixture|voter_hash/);
 }finally{await new Promise(r=>app.server.close(r));app.db.close();rmSync(dir,{recursive:true,force:true});}
});
