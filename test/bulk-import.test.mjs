import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createApp} from '../server.mjs';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
test('owner-only bulk import previews, validates, publishes curated listings once, and preserves existing entries',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'pz-bulk-'));const token='test-only-owner-token-32-characters';
 const app=createApp({dbPath:join(dir,'test.sqlite'),adminToken:token,publicURL:'https://example.com/'});
 await new Promise(r=>app.server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+app.server.address().port;
 const post=(body,auth=true,headers={})=>fetch(base+'/api/admin/import',{method:'POST',headers:{'Content-Type':'application/json',...(auth?{Authorization:'Bearer '+token}:{}),...headers},body:JSON.stringify(body)});
 const count=async()=> (await(await fetch(base+'/api/stats')).json()).approved;
 const row={name:'Fixture Barber',city:'Test City',country:'Test Country',category:'Barbershop',website:'https://example.com/barber'};
 try{
  assert.equal((await post({rows:[row],mode:'publish'},false)).status,401);
  assert.equal((await post({rows:[row],mode:'publish'},true,{Origin:'https://evil.example'})).status,403);
  assert.equal((await post({rows:Array(101).fill(row),mode:'preview'})).status,400);
  assert.equal((await post({rows:[{...row,website:'javascript:alert(1)'}],mode:'publish'})).status,400);
  assert.equal(await count(),0);
  const preview=await post({rows:[row,row],mode:'preview'});assert.equal(preview.status,200);assert.equal((await preview.json()).ready,1);assert.equal(await count(),0);
  const res=await post({rows:[row,row],mode:'publish'});assert.equal(res.status,200,await res.clone().text());
  const result=await res.json();assert.equal(result.inserted,1);assert.equal(result.duplicates,1);assert.equal(await count(),1);
  const publicEntry=(await(await fetch(base+'/api/entries')).json()).entries[0];assert.equal(publicEntry.story,'Barbershop in Test City, Test Country.');
  const id=publicEntry.id;
  // Legacy imported records keep their identity, but public pages omit editorial boilerplate.
  app.db.prepare('UPDATE entries SET story=? WHERE id=?').run('SBC-curated spotlight: Barbershop in Test City, Test Country. Selected from public business information; not an owner submission or customer review.',id);
  assert.equal((await(await fetch(base+'/api/spotlight/'+id)).json()).entry.story,'Barbershop in Test City, Test Country.');
  assert.equal((await(await fetch(base+'/api/entries')).json()).entries[0].story,'Barbershop in Test City, Test Country.');
  const page=await(await fetch(base+'/spotlight/'+id)).text();assert.match(page,/Barbershop in Test City, Test Country\./);assert.doesNotMatch(page,/SBC-curated spotlight:|Selected from public business information; not an owner submission or customer review/);
  const retry=await post({rows:[row],mode:'publish'});assert.equal((await retry.json()).inserted,0);assert.equal(await count(),1);
  const html=await(await fetch(base+'/')).text();assert.match(html,/Barbershop in Test City, Test Country\./);assert.doesNotMatch(html,/SBC-curated spotlight:|Selected from public business information; not an owner submission or customer review/);
  const admin=await(await fetch(base+'/admin')).text();assert.match(admin,/bulk-import/);
 }finally{await new Promise(r=>app.server.close(r));app.db.close();rmSync(dir,{recursive:true,force:true});}
});
