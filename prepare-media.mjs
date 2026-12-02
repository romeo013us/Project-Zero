import {createHash,randomUUID} from 'node:crypto';
import {readFileSync,existsSync,statSync,writeFileSync,renameSync,rmSync} from 'node:fs';
import {join,dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {inflateRawSync} from 'node:zlib';
const hash=b=>createHash('sha256').update(b).digest('hex');
const releaseHash='030f0f64e08264bca93e06b79338e2d419ffdf6e7b30164dd5c5dc62f01158db';
// Exact offsets, compressed lengths, output sizes and digests for the pinned V2 release only.
const assets=[
['barber.webp',0,98445,98410,'4196b584f9401301e864ef485202dabac81ddd58a80dc07ce7a55ced470ce58c'],
['bakery.webp',98486,103163,103128,'609b80e39effecf31a5024eb2609d00bfe0b785b2f3fa67d3cc53e1f2ac7262d'],
['mechanic.webp',201690,91110,91080,'5e0a503583777cd1c5a4409cf0e8cc42fe1b3c684d6aa46b4a1c9616a75262c8'],
['campaign-film.mp4',292843,16205865,16332857,'c40c5cdf863283b434a50dcfa0ca78c76acfa4f25f5f1aa1737c7b4434dfb6f1'],
['campaign-soundtrack.mp3',16498755,692431,745473,'417ddc30a8552b81cc8181890dc645bc37e12333d46b1fa053953d832e60a881'],
['film-poster.jpg',17191239,93037,99302,'e07329646034e9fd27c7809c26ae35e009d8cf3638d2ecdfca55c1b0acde159d'],
['social-launch.jpg',17284321,330788,332124,'3abd35e11f587b8a221cdf6984c4aa7acafda181a46aee96dd4b5086db4696af'],
['launch-poster.png',17615156,122558,127106,'bc52bb10a0efe93d69b644f6aaebc61be7ba60a7aaa7a6532bc50068bcc34012'],
['sbc-logo-wide.webp',17737761,15649,15792,'0254cbf95c32fa9fa7b16729f7e58478994b6f3440e7e7f06b0421396bbfcc97'],
['sbc-logo-square.webp',17753458,6411,6562,'263cf4ff03e35c7839d5d3de03bacfc2efa5da423f1b54971d6cd58da5fd4313']];
export function prepareMedia(dir=join(dirname(fileURLToPath(import.meta.url)),'public')){
 const needed=assets.filter(([name,,,size,digest])=>{const p=join(dir,name);return !existsSync(p)||statSync(p).size!==size||hash(readFileSync(p))!==digest;});
 if(!needed.length)return 0;
 const archive=['Project-Zero-GitHub-Media-Only (1).zip','Project-Zero-GitHub-Media-Only.zip'].map(n=>join(dir,n)).find(existsSync);
 if(!archive)throw Error('Project Zero media archive missing; upload the verified V2 media ZIP.');
 if(statSync(archive).size>25*1024*1024)throw Error('Project Zero media archive exceeds size limit.');
 const b=readFileSync(archive);if(hash(b)!==releaseHash)throw Error('Project Zero media archive checksum mismatch.');
 const verified=needed.map(([name,offset,compressed,size,digest])=>{if(b.readUInt32LE(offset)!==0x04034b50)throw Error('Invalid pinned ZIP header');const start=offset+30+b.readUInt16LE(offset+26)+b.readUInt16LE(offset+28);const data=inflateRawSync(b.subarray(start,start+compressed),{maxOutputLength:size});if(data.length!==size||hash(data)!==digest)throw Error('Media checksum mismatch: '+name);return [name,data]});
 for(const [name,data] of verified){const dest=join(dir,name),tmp=dest+'.'+randomUUID()+'.tmp';try{writeFileSync(tmp,data,{flag:'wx'});renameSync(tmp,dest)}finally{rmSync(tmp,{force:true})}}
 return verified.length;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){console.log('[Project Zero] Verified media; extracted/repaired '+prepareMedia()+' asset(s).');}
