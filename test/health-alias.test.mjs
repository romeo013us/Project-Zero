import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createApp} from '../server.mjs';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

test('health alias reports the same live readiness state as the readiness endpoint',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'pz-health-'));
 const app=createApp({dbPath:join(dir,'test.sqlite'),adminToken:'test-only-owner-token-at-least-32-characters',publicURL:'https://projectzero.example.com/'});
 await new Promise(r=>app.server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+app.server.address().port;
 try{
  const readiness=await fetch(base+'/api/readiness');
  const health=await fetch(base+'/api/health');
  assert.equal(readiness.status,200);
  assert.equal(health.status,200);
  assert.deepEqual(await health.json(),await readiness.json());
 }finally{
  await new Promise(r=>app.server.close(r));
  app.db.close();
  rmSync(dir,{recursive:true,force:true});
 }
});
