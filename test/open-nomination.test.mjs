import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createApp} from '../server.mjs';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
test('public nomination requires no permission checkbox or owner configuration',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'pz-open-nomination-'));
 const app=createApp({dbPath:join(dir,'test.sqlite'),adminToken:''});
 try{
  await new Promise(r=>app.server.listen(0,'127.0.0.1',r));
  const base='http://127.0.0.1:'+app.server.address().port;
  const html=await(await fetch(base+'/')).text();
  assert.doesNotMatch(html,/name="consent"/);
  const js=await(await fetch(base+'/app.js')).text();
  assert.doesNotMatch(js,/form\.elements\.consent/);
  const entry={name:'Isolated test fixture',city:'Miami',country:'United States',story:'Test fixture only.'};
  const r=await fetch(base+'/api/nominate',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(entry)});
  assert.equal(r.status,201);const {id,status}=await r.json();assert.equal(status,'approved');
  assert.equal((await(await fetch(base+'/api/stats')).json()).approved,1);
  assert.equal((await fetch(base+'/api/spotlight/'+id)).status,200);
 }finally{await new Promise(r=>app.server.close(r));app.db.close();rmSync(dir,{recursive:true,force:true});}
});
