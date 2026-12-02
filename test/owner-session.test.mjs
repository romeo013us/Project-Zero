import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createApp} from '../server.mjs';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
test('owner can sign in once, reopen dashboard, and revoke session on sign out',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'zero-session-'));const token='test-only-owner-secret-32-characters';const app=createApp({dbPath:join(dir,'db.sqlite'),publicURL:'https://projectzero.example.com/',adminToken:token});
 await new Promise(r=>app.server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+app.server.address().port;
 const post=(path,body,headers={})=>fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body)});
 const get=(cookie='')=>fetch(base+'/api/admin/entries',{headers:{Cookie:cookie}});
 try{
 assert.equal((await get()).status,401);
 assert.equal((await post('/api/admin/login',{token:'wrong'})).status,401);
 assert.equal((await post('/api/admin/login',{token,remember:true},{Origin:'https://evil.example'})).status,403);
 const login=await post('/api/admin/login',{token,remember:true});assert.equal(login.status,200);const set=login.headers.get('set-cookie');assert.match(set,/HttpOnly/i);assert.match(set,/Secure/i);assert.match(set,/SameSite=Strict/i);assert.match(set,/Max-Age=2592000/i);assert.ok(!set.includes(token));const cookie=set.split(';')[0];
 assert.equal((await get(cookie)).status,200);
 assert.equal((await fetch(base+'/api/admin/entries',{headers:{Authorization:'Bearer '+token}})).status,200);
 assert.equal((await get(cookie.slice(0,-1)+(cookie.endsWith('a')?'b':'a'))).status,401);
 assert.equal((await post('/api/admin/moderate',{id:'none',status:'approved'},{Cookie:cookie,Origin:'https://evil.example'})).status,403);
 assert.equal((await post('/api/admin/logout',{}, {Cookie:cookie})).status,200);
 assert.equal((await get(cookie)).status,401);
 const temporary=await post('/api/admin/login',{token,remember:false});assert.equal(temporary.status,200);assert.doesNotMatch(temporary.headers.get('set-cookie'),/Max-Age/i);const tempCookie=temporary.headers.get('set-cookie').split(';')[0];app.db.prepare('UPDATE owner_sessions SET expires=0').run();assert.equal((await get(tempCookie)).status,401);
 for(let i=0;i<8;i++)assert.equal((await post('/api/admin/login',{token:'wrong'})).status,401);assert.equal((await post('/api/admin/login',{token:'wrong'})).status,429);
 }finally{await new Promise(r=>app.server.close(r));app.db.close();rmSync(dir,{recursive:true,force:true})}
});