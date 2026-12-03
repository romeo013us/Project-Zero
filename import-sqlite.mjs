import {DatabaseSync} from 'node:sqlite';
import {existsSync,statSync} from 'node:fs';
import {resolve} from 'node:path';
import {openManagedDatabase} from './mysql-storage.mjs';

const input=process.argv[2];if(!input||process.argv[3]!=='--confirm-recovered-backup')throw Error('Usage: npm run import:sqlite -- /private/recovered.sqlite --confirm-recovered-backup');
const path=resolve(input);if(!existsSync(path)||!statSync(path).isFile()||statSync(path).size===0)throw Error('Recovered SQLite backup is missing or empty');
const source=new DatabaseSync(path,{readOnly:true});
let target;
const specs=[
 {table:'entries',keys:['id'],fields:['id','name','city','country','website','story','dedupe','status','created','video','referrer','address','region','placeId','photo'],defaults:{video:'',referrer:'',address:'',region:'',placeId:'',photo:null}},
 {table:'spotlight_support',keys:['entry_id','voter_hash'],fields:['entry_id','voter_hash','created']},
 {table:'places_usage',keys:['day'],fields:['day','n']},
 {table:'events',keys:['day','kind','source'],fields:['day','kind','source','n']}
];
const equal=(a,b)=>a instanceof Uint8Array||b instanceof Uint8Array?(a instanceof Uint8Array&&b instanceof Uint8Array&&Buffer.from(a).equals(Buffer.from(b))):a===b;
try{
 const integrity=source.prepare('PRAGMA integrity_check').all();if(integrity.length!==1||Object.values(integrity[0])[0]!=='ok')throw Error('Recovered SQLite integrity check failed');
 if(!source.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='entries'").get())throw Error('No entries table in recovered backup');
 target=await openManagedDatabase();
 const counts=await target.transaction(async()=>{
  const results={};
  for(const spec of specs){
   if(!source.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(spec.table))continue;
   const rows=source.prepare('SELECT * FROM '+spec.table).iterate();let inserted=0,existing=0;
   for(const raw of rows){
    const values=spec.fields.map(k=>Object.hasOwn(raw,k)?raw[k]:spec.defaults?.[k]);if(values.some(x=>x===undefined))throw Error('Missing required field in recovered '+spec.table);
    const keyValues=spec.keys.map(k=>raw[k]);const existingRows=await target.query('SELECT '+spec.fields.join(',')+' FROM pz_'+spec.table+' WHERE '+spec.keys.map(k=>k+'=?').join(' AND ')+' FOR UPDATE',keyValues);
    if(existingRows.length){if(!spec.fields.every((k,i)=>equal(existingRows[0][k],values[i])))throw Error('Conflict in '+spec.table+'; transaction rolled back, manual reconciliation required');existing++;continue;}
    await target.query('INSERT INTO pz_'+spec.table+'('+spec.fields.join(',')+') VALUES('+spec.fields.map(()=>'?').join(',')+')',values.map(v=>v instanceof Uint8Array?Buffer.from(v):v));inserted++;
   }
   results[spec.table]={inserted,existing};
  }
  return results;
 });
 console.log('Recovered rows imported without overwriting existing records:',JSON.stringify(counts));
 console.log('Current counts:',await target.query('SELECT status,count(*) AS n FROM pz_entries GROUP BY status'));
 // Owner sessions are intentionally not imported; sign in again.
}finally{source.close();if(target)await target.close();}
