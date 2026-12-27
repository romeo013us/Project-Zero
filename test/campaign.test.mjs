import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createApp} from '../server.mjs';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

test('preview boot, readiness gate, manual nomination review, approved-only counter and public asset boundaries',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'zero-'));
 const app=createApp({dbPath:join(dir,'test.sqlite'),adminToken:'test-only-owner-token-32-characters',publicURL:'https://example.com/'});
 await new Promise(r=>app.server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+app.server.address().port;
 const post=body=>fetch(base+'/api/nominate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const entry={name:'Example Barber',city:'Miami',country:'United States',website:'https://example.com',story:'A local shop that deserves recognition.',consent:true};
 try{
  for(const path of ['/','/style.css','/app.js','/campaign-film.vtt'])assert.equal((await fetch(base+path)).status,200,path);
  const html=await(await fetch(base+'/')).text();
  assert.match(html,/share-center/);
  assert.ok(html.includes('campaign-film.mp4'));
  assert.equal((await fetch(base+'/package.json')).status,404);
  const ready=await(await fetch(base+'/api/readiness')).json();
  assert.equal(ready.ready,ready.missing.length===0);
  assert.equal((await(await fetch(base+'/api/stats')).json()).approved,0);
  if(!ready.ready){assert.equal(ready.publicURL,null);assert.equal((await post(entry)).status,503);return}
  assert.equal((await post({...entry,city:''})).status,400);
  assert.equal((await post({...entry,website:'javascript:alert(1)'})).status,400);
  const response=await post(entry);
  assert.equal(response.status,201);
  const {id,status}=await response.json();
  assert.equal(status,'pending');
  assert.equal((await fetch(base+'/spotlight/'+id)).status,404);
  assert.equal((await(await fetch(base+'/api/entries')).json()).entries.length,0);
  assert.equal((await(await fetch(base+'/api/stats')).json()).approved,0);
  await app.moderate(id,'approved');
  assert.equal((await(await fetch(base+'/api/stats')).json()).approved,1);
  assert.equal((await fetch(base+'/spotlight/'+id)).status,200);
  assert.equal((await(await fetch(base+'/api/entries')).json()).entries[0].name,entry.name);
  await app.moderate(id,'rejected');
  assert.equal((await(await fetch(base+'/api/stats')).json()).approved,0);
  const range=await fetch(base+'/campaign-film.mp4',{headers:{Range:'bytes=0-99'}});
  assert.equal(range.status,206);
  assert.equal((await range.arrayBuffer()).byteLength,100);
 }finally{
  await new Promise(r=>app.server.close(r));
  app.db.close();
  rmSync(dir,{recursive:true,force:true});
 }
});
