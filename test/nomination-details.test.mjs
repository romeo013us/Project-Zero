import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createApp} from '../server.mjs';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
test('business details, optional JPEG, private moderation and bounded place lookup',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'pz-details-'));const token='test-only-owner-token-32-characters';let requests=0;
 const app=createApp({dbPath:join(dir,'db.sqlite'),adminToken:token,publicURL:'https://example.com/',placesEnabled:true,placesKey:'fixture-key',placesDailyLimit:1,placesFetch:async(url,opts)=>{requests++;assert.equal(url,'https://places.googleapis.com/v1/places:searchText');assert.equal(opts.headers['X-Goog-Api-Key'],'fixture-key');return {ok:true,json:async()=>({places:[{id:'fixture-place',displayName:{text:'Example shop'},formattedAddress:'Example address'}]})}}});
 await new Promise(r=>app.server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+app.server.address().port;
 const get=(path,auth=false)=>fetch(base+path,{headers:auth?{Authorization:'Bearer '+token}:{}});
 const post=(path,body,auth=false)=>fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json',...(auth?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});
 const entry={name:'Example shop',address:'123 Public Main St',city:'Miami',region:'Florida',country:'USA',story:'A great neighborhood business.',consent:true,placeId:'fixture-place',photo:'/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAoHBwgHBgoICAgLCgoLDhgQDg0NDh0VFhEYIx8lJCIfIiEmKzcvJik0KSEiMEExNDk7Pj4+JS5ESUM8SDc9Pjv/2wBDAQoLCw4NDhwQEBw7KCIoOzs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozv/wAARCAAIAAgDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAT/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFAEBAAAAAAAAAAAAAAAAAAAABf/EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/AKgDQh//2Q=='};
 try{
  const mapsScript=await get('/maps-check-v1.js');assert.equal(mapsScript.status,200);assert.match(mapsScript.headers.get('content-type'),/javascript/);const html=await(await get('/')).text();for(const field of ['address','region','photo'])assert.match(html,new RegExp('name="'+field+'"'));assert.doesNotMatch(html,/name="website"|name="video"/);
  const lookup=await post('/api/places/search',{query:'Example shop Miami'});assert.equal(lookup.status,200);assert.equal((await lookup.json()).places[0].id,'fixture-place');assert.equal((await post('/api/places/search',{query:'Another shop Miami'})).status,429);assert.equal(requests,1);
  const r=await post('/api/nominate',entry);assert.equal(r.status,201);const a=await r.json();assert.equal(a.status,'pending');assert.equal((await get('/api/spotlight/'+a.id)).status,404);assert.equal((await get('/photo/'+a.id)).status,404);assert.equal((await post('/api/admin/moderate',{id:a.id,status:'approved'},true)).status,200);
  const profile=(await(await get('/api/spotlight/'+a.id)).json()).entry;assert.equal(profile.address,entry.address);assert.equal(profile.region,entry.region);assert.equal(profile.hasPhoto,1);assert.equal(profile.placeId,entry.placeId);assert.ok(!('photo' in profile));
  const photo=await get('/photo/'+a.id);assert.equal(photo.status,200);assert.equal(photo.headers.get('content-type'),'image/jpeg');assert.ok((await photo.arrayBuffer()).byteLength>0);
  assert.match(await(await get('/spotlight/'+a.id)).text(),new RegExp('/photo/'+a.id));
  assert.equal((await post('/api/nominate',{...entry,name:'Bad photo',photo:'PHN2Zz4='})).status,400);
  const plain=await post('/api/nominate',{name:'No photo',city:'Miami',country:'USA',story:'An independent shop.',consent:true});assert.equal(plain.status,201);assert.equal((await plain.json()).status,'pending');
  assert.equal((await post('/api/admin/moderate',{id:a.id,status:'rejected'},true)).status,200);assert.equal((await get('/photo/'+a.id)).status,404);assert.equal((await get('/api/admin/photo/'+a.id)).status,401);assert.equal((await get('/api/admin/photo/'+a.id,true)).status,200);
  assert.equal((await post('/api/admin/moderate',{id:a.id,status:'delete'},true)).status,200);assert.equal((await get('/api/admin/photo/'+a.id,true)).status,404);
 }finally{await new Promise(r=>app.server.close(r));app.db.close();rmSync(dir,{recursive:true,force:true})}
});
