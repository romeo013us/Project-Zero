import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createApp} from '../server.mjs';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

test('spotlights, photos, pending entries and dedupe survive closing and reopening SQLite',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'pz-persistence-'));
 const config={dbPath:join(dir,'durable.sqlite'),adminToken:'test-only-owner-token-32-characters',publicURL:'https://example.com/'};
 let app,base;
 async function start(){app=createApp(config);await new Promise(r=>app.server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+app.server.address().port;}
 async function stop(){if(app){await new Promise(r=>app.server.close(r));app.db.close();app=null;}}
 const get=path=>fetch(base+path);
 const nominate=body=>fetch(base+'/api/nominate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const entry={name:'Persistence fixture shop',city:'Miami',region:'FL',country:'United States',address:'123 Example Street',story:'Fixture nomination for isolated test only.',consent:true,photo:'/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAoHBwgHBgoICAgLCgoLDhgQDg0NDh0VFhEYIx8lJCIfIiEmKzcvJik0KSEiMEExNDk7Pj4+JS5ESUM8SDc9Pjv/2wBDAQoLCw4NDhwQEBw7KCIoOzs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozv/wAARCAAIAAgDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAT/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFAEBAAAAAAAAAAAAAAAAAAAABf/EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/AKgDQh//2Q=='};
 try{
  await start();
  const response=await nominate(entry);assert.equal(response.status,201);
  const saved=await response.json();assert.equal(saved.status,'pending');await app.moderate(saved.id,'approved');
  const pendingResponse=await nominate({...entry,name:'Private fixture',story:'https://example.com'});
  assert.equal(pendingResponse.status,201);const pending=await pendingResponse.json();assert.equal(pending.status,'pending');
  const originalPhoto=Buffer.from(await (await get('/photo/'+saved.id)).arrayBuffer());
  assert.ok(originalPhoto.length>0);
  await stop();await start();
  const details=await get('/api/spotlight/'+saved.id);assert.equal(details.status,200);
  const record=(await details.json()).entry;
  assert.equal(record.name,entry.name);assert.equal(record.address,entry.address);assert.equal(record.region,entry.region);assert.equal(record.story,entry.story);assert.equal(record.hasPhoto,1);
  assert.deepEqual(Buffer.from(await (await get('/photo/'+saved.id)).arrayBuffer()),originalPhoto);
  assert.equal((await (await get('/api/stats')).json()).approved,1);
  assert.equal((await get('/spotlight/'+saved.id)).status,200);
  assert.equal((await get('/api/spotlight/'+pending.id)).status,404);
  assert.equal((await nominate(entry)).status,409);
  assert.equal((await nominate({...entry,name:'Private fixture',story:'https://example.com'})).status,409);
 }finally{await stop();rmSync(dir,{recursive:true,force:true});}
});
