import {AsyncLocalStorage} from 'node:async_hooks';

const schema=[
"CREATE TABLE IF NOT EXISTS pz_entries (id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY, name VARCHAR(100) NOT NULL, city VARCHAR(80) NOT NULL, country VARCHAR(80) NOT NULL, website VARCHAR(240) NOT NULL, story VARCHAR(400) NOT NULL, dedupe VARCHAR(270) COLLATE utf8mb4_bin NOT NULL UNIQUE, status VARCHAR(16) NOT NULL DEFAULT 'pending', created VARCHAR(32) NOT NULL, video VARCHAR(240) NOT NULL DEFAULT '', referrer CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT '', address VARCHAR(180) NOT NULL DEFAULT '', region VARCHAR(100) NOT NULL DEFAULT '', placeId VARCHAR(250) NOT NULL DEFAULT '', photo MEDIUMBLOB NULL, INDEX pz_status_idx(status,created), INDEX pz_referral_idx(referrer,status), INDEX pz_location_idx(status,country,city,created)) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci",
"CREATE TABLE IF NOT EXISTS pz_spotlight_support (entry_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL, voter_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL, created VARCHAR(32) NOT NULL, PRIMARY KEY(entry_id,voter_hash), CONSTRAINT pz_support_entry_fk FOREIGN KEY(entry_id) REFERENCES pz_entries(id) ON DELETE CASCADE) ENGINE=InnoDB",
"CREATE TABLE IF NOT EXISTS pz_places_usage (day CHAR(10) CHARACTER SET ascii PRIMARY KEY,n BIGINT UNSIGNED NOT NULL) ENGINE=InnoDB",
"CREATE TABLE IF NOT EXISTS pz_events (day CHAR(10) CHARACTER SET ascii NOT NULL,kind VARCHAR(32) NOT NULL,source VARCHAR(32) NOT NULL,n BIGINT UNSIGNED NOT NULL,PRIMARY KEY(day,kind,source)) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin",
"CREATE TABLE IF NOT EXISTS pz_owner_sessions (hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,expires BIGINT NOT NULL,created BIGINT NOT NULL,INDEX pz_session_expiry(expires)) ENGINE=InnoDB"
];

// Only the application's fixed, parameterized SQL is translated. No user text is SQL.
export function mysqlSQL(sql){
 let s=sql.replace(/\b(entries|spotlight_support|places_usage|events|owner_sessions)\b/g,'pz_$1').replace(/ COLLATE NOCASE\b/g,'');
 s=s.replace(/\bON CONFLICT\(day,kind,source\) DO UPDATE SET n=n\+1\b/,'ON DUPLICATE KEY UPDATE n=n+1');
 s=s.replace(/INSERT OR IGNORE INTO pz_spotlight_support(.+)$/,'INSERT INTO pz_spotlight_support$1 ON DUPLICATE KEY UPDATE voter_hash=voter_hash');
 s=s.replace(/GROUP BY e\.id\)/g,'GROUP BY e.id,e.name,e.city,e.region,e.country)');
 s=s.replace(/\bAS rank\b/g,'AS `rank`').replace(/\bWHERE rank=1\b/g,'WHERE `rank`=1').replace(/\bORDER BY rank,/g,'ORDER BY `rank`,');
 if(s==='DELETE FROM pz_owner_sessions WHERE hash IN (SELECT hash FROM pz_owner_sessions ORDER BY created DESC,hash DESC LIMIT -1 OFFSET 20)')s='DELETE FROM pz_owner_sessions WHERE hash IN (SELECT hash FROM (SELECT hash FROM pz_owner_sessions ORDER BY created DESC,hash DESC LIMIT 18446744073709551615 OFFSET 20) AS old_sessions)';
 return s;
}

export async function openManagedDatabase(env=process.env){
 for(const key of ['DB_HOST','DB_NAME','DB_USER','DB_PASSWORD'])if(typeof env[key]!=='string'||!env[key])throw Error('Missing managed MySQL environment variable: '+key);
 const port=Number(env.DB_PORT||3306);if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid DB_PORT');
 const {createPool}=await import('mysql2/promise');
 const pool=createPool({host:env.DB_HOST,port,user:env.DB_USER,password:env.DB_PASSWORD,database:env.DB_NAME,charset:'utf8mb4',connectionLimit:8,connectTimeout:10000,waitForConnections:true,queueLimit:50,flags:'-FOUND_ROWS',supportBigNumbers:true,bigNumberStrings:false});
 const context=new AsyncLocalStorage();
 const connection=()=>context.getStore()||pool;
 const transaction=async(fn)=>{
  if(context.getStore())return fn();
  const conn=await pool.getConnection();
  try{await conn.beginTransaction();const result=await context.run(conn,fn);await conn.commit();return result;}
  catch(err){try{await conn.rollback();}catch{}throw err;}
  finally{conn.release();}
 };
 const query=async(sql,args=[])=>{
  // mysql2 binds JS numbers as DOUBLE; MySQL prepared LIMIT/OFFSET requires integers.
  // Only the fixed terminal OFFSET placeholder is substituted, after strict validation.
  if(/ LIMIT 60 OFFSET \?$/.test(sql)){
   const offset=args.at(-1);
   if(!Number.isSafeInteger(offset)||offset<0||offset>1000000)throw Error('Invalid wall offset');
   sql=sql.slice(0,-1)+String(offset);args=args.slice(0,-1);
  }
  const [rows]=await connection().execute(sql,args);return rows;
 };
 const quota=async(day,limit)=>transaction(async()=>{
  await query('INSERT INTO pz_places_usage(day,n) VALUES(?,0) ON DUPLICATE KEY UPDATE n=n',[day]);
  const [row]=await query('SELECT n FROM pz_places_usage WHERE day=? FOR UPDATE',[day]);
  if(Number(row.n)>=limit)return undefined;
  await query('UPDATE pz_places_usage SET n=n+1 WHERE day=?',[day]);return {n:Number(row.n)+1};
 });
 const prepare=(sql)=>({
  get:async(...args)=>{
   if(sql==='INSERT INTO places_usage(day,n) VALUES(?,1) ON CONFLICT(day) DO UPDATE SET n=n+1 WHERE n<? RETURNING n')return quota(...args);
   // Lock the parent during a support transaction to serialize deletion and moderation.
   const lock=context.getStore()&&sql.startsWith('SELECT id,name,city,country,website,story,video,address,region,placeId,CASE WHEN photo IS NULL');
   if(lock){const rows=await query('SELECT id FROM pz_entries WHERE id=? FOR UPDATE',[args[0]]);if(!rows.length)return undefined;}
   const rows=await query(mysqlSQL(sql),args);return rows[0];
  },
  all:async(...args)=>query(mysqlSQL(sql),args),
  run:async(...args)=>{const result=await query(mysqlSQL(sql),args);return {changes:result.affectedRows};}
 });
 try{await pool.query('SELECT 1');for(const sql of schema)await pool.query(sql);
  // Ensure an incompatible preexisting table cannot masquerade as an empty valid campaign.
  await pool.query('SELECT id,name,city,country,website,story,dedupe,status,created,video,referrer,address,region,placeId,photo FROM pz_entries LIMIT 0');
  await pool.query('SELECT entry_id,voter_hash,created FROM pz_spotlight_support LIMIT 0');
 }catch(err){await pool.end();throw err;}
 return {prepare,transaction,query,close:()=>pool.end(),kind:'mysql'};
}
