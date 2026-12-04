import {randomUUID} from 'node:crypto';
export const CURATED_PREFIX='SBC-curated spotlight:';
const LEGACY_SUFFIX=' Selected from public business information; not an owner submission or customer review.';
// Keep internal origin markers for editorial records; expose only the business description.
export function publicSpotlight(entry){
 if(!entry||typeof entry.story!=='string'||!entry.story.startsWith(CURATED_PREFIX+' '))return entry;
 let story=entry.story.slice(CURATED_PREFIX.length+1);
 if(story.endsWith(LEGACY_SUFFIX))story=story.slice(0,-LEGACY_SUFFIX.length);
 return {...entry,story};
}
export function normalizeBatch(p){
 if(!p||!['preview','publish'].includes(p.mode)||!Array.isArray(p.rows)||p.rows.length<1||p.rows.length>100)throw Error('Provide 1–100 listings and choose preview or publish.');
 const field=(v,max,required=true)=>{
  if(v===undefined&&!required)return '';
  if(typeof v!=='string'||v.trim().length>max||(required&&!v.trim())||/[\x00-\x1f\x7f<>]/.test(v))throw Error('Invalid or missing text field.');
  return v.trim();
 };
 return p.rows.map((row,index)=>{
  try{
   if(!row||typeof row!=='object'||Array.isArray(row))throw Error('Expected a listing object.');
   const name=field(row.name,100),city=field(row.city,80),country=field(row.country,80),category=field(row.category,60),address=field(row.address,180,false),region=field(row.region,100,false),website=field(row.website,240);
   const url=new URL(website);
   if(!['http:','https:'].includes(url.protocol)||url.username||url.password||url.hostname==='localhost'||!url.hostname.includes('.'))throw Error('Provide a valid public business website.');
   if([name,city,country,category,address,region].some(v=>/https?:\/\/|\bwww\.|\b[^\s@]+@[^\s@]+\.[^\s@]+/i.test(v)))throw Error('Keep contact links out of text fields.');
   const dedupe=[name,city,country].map(v=>v.normalize('NFKC').toLowerCase().replace(/\s+/g,' ')).join('|');
   if(dedupe.length>270)throw Error('Normalized listing name or location is too long.');
   const story=CURATED_PREFIX+' '+category+' in '+city+', '+country+'.';
   if(story.length>400)throw Error('Generated description is too long.');
   return {index:index+1,name,city,country,category,address,region,website,story,dedupe};
  }catch(err){throw Error('Row '+(index+1)+': '+err.message);}
 });
}
export async function importBatch(db,rows,publish){
 const seen=new Set(),results=[];
 const lookup=db.prepare('SELECT id,status FROM entries WHERE dedupe=?');
 const insert=db.prepare('INSERT INTO entries(id,name,city,country,website,story,dedupe,created,video,referrer,status,address,region,placeId,photo) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
 for(const e of rows){
  if(seen.has(e.dedupe)){results.push({row:e.index,name:e.name,status:'duplicate'});continue;}
  seen.add(e.dedupe);
  const existing=await lookup.get(e.dedupe);
  if(existing){results.push({row:e.index,name:e.name,status:'duplicate',id:existing.id});continue;}
  if(!publish){results.push({row:e.index,name:e.name,status:'ready'});continue;}
  const id=randomUUID();
  try{await insert.run(id,e.name,e.city,e.country,e.website,e.story,e.dedupe,new Date().toISOString(),'','','approved',e.address,e.region,'',null);}
  catch(err){if(err.code==='ER_DUP_ENTRY'||err.code==='SQLITE_CONSTRAINT_UNIQUE'||String(err.message).includes('UNIQUE constraint failed')){results.push({row:e.index,name:e.name,status:'duplicate'});continue;}throw err;}
  results.push({row:e.index,name:e.name,status:'published',id});
 }
 return {ready:results.filter(x=>x.status==='ready').length,inserted:results.filter(x=>x.status==='published').length,duplicates:results.filter(x=>x.status==='duplicate').length,results};
}
