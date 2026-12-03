(()=>{'use strict';
 const key='pz-support-browser-v1';
 const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
 function voter(){let id=localStorage.getItem(key);if(!uuid.test(id||'')){id=crypto.randomUUID();localStorage.setItem(key,id);}return id;}
 const supported=new Set();
 document.addEventListener('click',async event=>{
  const button=event.target.closest?.('button[data-pz-support]');if(!button||button.disabled)return;
  const id=button.getAttribute('data-pz-support');if(!uuid.test(id))return;
  const matching=()=>[...document.querySelectorAll('button[data-pz-support]')].filter(b=>b.getAttribute('data-pz-support')===id);
  matching().forEach(b=>{b.disabled=true;});
  button.textContent='Saving your support…';
  try{
   const r=await fetch('/api/support/'+encodeURIComponent(id),{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({voter:voter()}),signal:AbortSignal.timeout(10000)});
   const data=await r.json();if(!r.ok)throw Error(data.error||'Support unavailable.');
   if(!Number.isSafeInteger(data.supportCount)||data.supportCount<1)throw Error('Support count unavailable.');
   supported.add(id);
   document.dispatchEvent(new Event('pz-support-saved'));
   matching().forEach(b=>{b.setAttribute('data-count',String(data.supportCount));b.textContent='♥ Supported · '+data.supportCount;b.disabled=true;});
  }catch(e){matching().forEach(b=>{b.disabled=supported.has(id);b.textContent='Support not confirmed · retry ('+(b.getAttribute('data-count')||'0')+')';});}
 });
})();
