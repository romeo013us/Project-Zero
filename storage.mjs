import {existsSync,realpathSync,statSync,lstatSync} from 'node:fs';
import {dirname,isAbsolute,join,relative,resolve,sep} from 'node:path';
const inside=(base,path)=>{const r=relative(base,path);return r!==''&&r!=='..'&&!r.startsWith('..'+sep)&&!isAbsolute(r);};
export function resolveDatabasePath({root,privateRoot='/private',env=process.env}={}){
 const production=env.NODE_ENV==='production'||Boolean(env.ZERO_PUBLIC_URL);
 if(!production)return env.ZERO_DB||join(root,'data','zero.sqlite');
 if(!env.ZERO_DB||!isAbsolute(env.ZERO_DB))throw Error('Production requires an explicit absolute ZERO_DB on verified private persistent storage');
 const db=resolve(env.ZERO_DB);
 if(!existsSync(privateRoot)||!statSync(privateRoot).isDirectory()||!inside(resolve(privateRoot),db)||inside(resolve(root),db))throw Error('ZERO_DB must be inside private persistent storage, outside application files');
 if(!existsSync(dirname(db))||!inside(realpathSync(privateRoot),join(realpathSync(dirname(db)), 'database-check')))throw Error('ZERO_DB parent must already exist inside private storage');
 if(existsSync(db)){if(lstatSync(db).isSymbolicLink()||!statSync(db).isFile()||statSync(db).size===0)throw Error('ZERO_DB is not an existing nonempty regular database file');}
 else if(env.ZERO_DB_INITIALIZE!=='1')throw Error('Production database missing; recover it or explicitly authorize first initialization');
 return db;
}
