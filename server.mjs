import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {randomUUID} from 'node:crypto';
import {readFileSync,mkdirSync,statSync,createReadStream,existsSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=dirname(fileURLToPath(import.meta.url));
export function createApp({dbPath=process.env.ZERO_DB||join(root,'data','zero.sqlite')}={}){
 mkdirSync(dirname(dbPath),{recursive:true});const db=new DatabaseSync(dbPath);db.exec("PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS entries(id TEXT PRIMARY KEY,name TEXT NOT NULL,city TEXT NOT NULL,country TEXT NOT NULL,website TEXT NOT NULL,story TEXT NOT NULL,dedupe TEXT UNIQUE NOT NULL,status TEXT NOT NULL DEFAULT 'pending',created TEXT NOT NULL); CREATE INDEX IF NOT EXISTS status_idx ON entries(status,created);");
 const files={'/':['index.html','text/html; charset=utf-8'],'/style.css':['style.css','text/css; charset=utf-8'],'/app.js':['app.js','text/javascript; charset=utf-8'],'/sbc-logo-wide.webp':['sbc-logo-wide.webp','image/webp'],'/sbc-logo-square.webp':['sbc-logo-square.webp','image/webp'],'/launch-poster.png':['launch-poster.png','image/png'],'/campaign-film.mp4':['campaign-film.mp4','video/mp4'],'/campaign-soundtrack.mp3':['campaign-soundtrack.mp3','audio/mpeg'],'/campaign-film.vtt':['campaign-film.vtt','text/vtt; charset=utf-8'],'/film-poster.jpg':['film-poster.jpg','image/jpeg'],'/social-launch.jpg':['social-launch.jpg','image/jpeg'],'/barber.webp':['barber.webp','image/webp'],'/bakery.webp':['bakery.webp','image/webp'],'/mechanic.webp':['mechanic.webp','image/webp']};
 const missing=()=>Object.values(files).map(([f])=>f).filter(f=>!existsSync(join(root,'public',f)));
 const limits=new Map();
 const moderate=(id,status)=>{if(!['approved','rejected','pending'].includes(status))throw Error('Invalid status');return db.prepare('UPDATE entries SET status=? WHERE id=?').run(status,id).changes;};
 const server=createServer(async(req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Frame-Options','DENY');res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data: blob:; media-src 'self'; style-src 'self'; script-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
 const json=(code,data)=>{res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
 try{const path=new URL(req.url,'http://localhost').pathname;
 if(req.method==='GET'&&path==='/api/readiness'){const m=missing();return json(200,{ready:m.length===0,missing:m});}
 if(['GET','HEAD'].includes(req.method)&&Object.hasOwn(files,path)){const [f,type]=files[path];const filename=join(root,'public',f);if(!existsSync(filename))return json(404,{error:'Release asset not uploaded'});
 const size=statSync(filename).size;const headers={'Content-Type':type,'Content-Length':size};let start=0,end=size-1;
 if(type.startsWith('video/')||type.startsWith('audio/')){headers['Accept-Ranges']='bytes';headers['Cache-Control']='public, max-age=3600';if(req.headers.range){const m=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range);if(!m||(!m[1]&&!m[2])){res.writeHead(416,{'Content-Range':'bytes */'+size});return res.end();}if(!m[1])start=Math.max(0,size-Number(m[2]));else{start=Number(m[1]);if(m[2])end=Math.min(end,Number(m[2]));}if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>end||start>=size){res.writeHead(416,{'Content-Range':'bytes */'+size});return res.end();}headers['Content-Range']='bytes '+start+'-'+end+'/'+size;headers['Content-Length']=end-start+1;res.writeHead(206,headers);}else res.writeHead(200,headers);}else res.writeHead(200,headers);
 if(req.method==='HEAD')return res.end();const stream=createReadStream(filename,{start,end});res.on('close',()=>stream.destroy());stream.on('error',()=>res.destroy());return stream.pipe(res);}
 if(req.method==='GET'&&path==='/api/stats')return json(200,{approved:db.prepare("SELECT count(*) AS n FROM entries WHERE status='approved'").get().n,goal:1000000,countries:db.prepare("SELECT count(DISTINCT lower(country)) AS n FROM entries WHERE status='approved'").get().n});
 if(req.method==='GET'&&path==='/api/entries')return json(200,{entries:db.prepare("SELECT id,name,city,country,website,story FROM entries WHERE status='approved' ORDER BY created DESC LIMIT 60").all()});
 if(req.method==='POST'&&path==='/api/nominate'){
 if(missing().length)return json(503,{error:'Campaign preview: release media not yet uploaded.'});
 if(!String(req.headers['content-type']).startsWith('application/json'))return json(415,{error:'JSON required'});const now=Date.now();for(const [k,v] of limits)if(v.until<now)limits.delete(k);const ip=req.socket.remoteAddress||'unknown';const rate=limits.get(ip)||{n:0,until:now+60000};if(rate.n>=8)return json(429,{error:'Please try again in a minute.'});rate.n++;limits.set(ip,rate);
 let body='';for await(const chunk of req){body+=chunk;if(Buffer.byteLength(body)>8192)return json(413,{error:'Submission too large'});}let p;try{p=JSON.parse(body)}catch{return json(400,{error:'Invalid submission'})}if(!p||p.consent!==true)return json(400,{error:'Permission is required.'});
 const clean=(v,max)=>typeof v==='string'&&v.trim().length<=max?v.trim():'';const name=clean(p.name,100),city=clean(p.city,80),country=clean(p.country,80),story=clean(p.story,400),website=clean(p.website,240);if(!name||!city||!country||!story)return json(400,{error:'Complete the required fields.'});if(p.website&&!website)return json(400,{error:'Invalid website'});if(website){try{const u=new URL(website);if(!['http:','https:'].includes(u.protocol)||u.username||u.password)throw Error();}catch{return json(400,{error:'Use a valid http or https website.'});}}
 const dedupe=[name,city,country].map(s=>s.normalize('NFKC').toLowerCase().replace(/\s+/g,' ')).join('|');const id=randomUUID();try{db.prepare('INSERT INTO entries(id,name,city,country,website,story,dedupe,created) VALUES(?,?,?,?,?,?,?,?)').run(id,name,city,country,website,story,dedupe,new Date().toISOString());}catch(e){if(String(e.message).includes('UNIQUE'))return json(409,{error:'This business has already been nominated.'});throw e;}return json(201,{id,status:'pending'});}
 return json(404,{error:'Not found'});}catch(e){console.error(e.message);if(!res.headersSent)json(500,{error:'Service unavailable. Please retry.'});else res.end();}});
 return {server,db,moderate};
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){const {server}=createApp();server.listen(Number(process.env.PORT||3000),'0.0.0.0',()=>console.log('Project Zero listening'));}
