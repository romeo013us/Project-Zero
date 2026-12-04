(()=>{
const form=document.querySelector('#bulk-import'),input=document.querySelector('#bulk-json'),file=document.querySelector('#bulk-file'),out=document.querySelector('#bulk-result'),preview=document.querySelector('#bulk-preview'),publish=document.querySelector('#bulk-publish');
let reviewed=null,busy=false;
const invalidate=()=>{reviewed=null;publish.disabled=true;};
input.addEventListener('input',invalidate);
file.addEventListener('change',async()=>{invalidate();try{const f=file.files[0];if(!f)return;if(f.size>200000)throw Error('File exceeds 200 KB.');input.value=await f.text();out.textContent='File loaded. Preview before publishing.';}catch(e){out.textContent=e.message;}});
async function run(mode){
 if(busy)return;busy=true;preview.disabled=true;publish.disabled=true;
 try{
  const raw=input.value;if(mode==='publish'&&raw!==reviewed)throw Error('Preview this exact batch first.');
  if(mode==='publish'&&!confirm('Publish the verified SBC-curated listings in this batch?'))return;
  const rows=JSON.parse(raw);
  const r=await fetch('/api/admin/import',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({mode,rows}),signal:AbortSignal.timeout(60000)});
  const result=await r.json();if(!r.ok)throw Error(result.error||'Import failed.');
  out.textContent=(mode==='preview'?'Ready: '+result.ready:'Published: '+result.inserted)+' · Duplicates skipped: '+result.duplicates+'\n'+result.results.map(x=>x.row+'. '+x.name+' — '+x.status+(x.id?' · '+x.id:'')).join('\n');
  reviewed=mode==='preview'&&result.ready>0?raw:null;
  if(mode==='publish')document.querySelector('#refresh').click();
 }catch(e){reviewed=null;out.textContent=e.message+' Check the wall before retrying. Repeated imports skip existing records.';}
 finally{busy=false;preview.disabled=false;publish.disabled=reviewed===null||input.value!==reviewed;}
}
preview.addEventListener('click',()=>run('preview'));publish.addEventListener('click',()=>run('publish'));
document.querySelector('#logout').addEventListener('click',()=>{invalidate();input.value='';file.value='';out.textContent='';});

})();
