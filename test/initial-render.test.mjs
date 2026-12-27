import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createApp} from '../server.mjs';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
test('initial HTML shows real approved counts, approved-only wall and usable share links without JavaScript',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'zero-render-'));const app=createApp({dbPath:join(dir,'test.sqlite'),publicURL:'https://projectzero.example.com/',adminToken:'test-only-owner-token-32-characters'});
 await new Promise(r=>app.server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+app.server.address().port;
 const html=async()=>await(await fetch(base+'/')).text();
 const nominate=async(name)=>{const r=await fetch(base+'/api/nominate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,city:'Miami',country:'United States',story:'Fixture & <script>alert(1)</script>',consent:true})});assert.equal(r.status,201);return (await r.json()).id;};
 try{
 let h=await html();assert.match(h,/<strong id="count">0<\/strong>/);assert.match(h,/Be part of the first wave/);assert.match(h,/href="https:\/\/wa\.me\/\?text=/);assert.doesNotMatch(h,/live count loading|Loading published spotlights|Loading published participation totals/);
 const id=await nominate('Test & <business>');await nominate('Private pending fixture');app.moderate(id,'approved');
 h=await html();assert.match(h,/<strong id="count">1<\/strong>/);assert.ok(h.includes('/spotlight/'+id));assert.ok(h.includes('Test &amp; &lt;business&gt;'));assert.ok(!h.includes('Private pending fixture'));assert.ok(!h.includes('<script>alert(1)</script>'));assert.match(h,/United States — 1/);
 app.moderate(id,'rejected');h=await html();assert.match(h,/<strong id="count">0<\/strong>/);assert.ok(!h.includes('/spotlight/'+id));
 }finally{await new Promise(r=>app.server.close(r));app.db.close();rmSync(dir,{recursive:true,force:true})}
});