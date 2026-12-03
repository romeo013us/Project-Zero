// Standalone native-link enhancement: still opens Google Maps if JS fails.
(()=>{
 const form=document.getElementById('nominate'),link=document.getElementById('open-maps'),status=document.getElementById('place-status');
 if(!form||!link)return;
 const field=k=>String(form.elements.namedItem(k)?.value||'').trim();
 const update=()=>{
  if(!field('name')){link.href='https://www.google.com/maps/';return;}
  const query=['name','address','city','region','country'].map(field).filter(Boolean).join(' ').slice(0,500);
  const url=new URL('https://www.google.com/maps/search/');url.searchParams.set('api','1');url.searchParams.set('query',query);link.href=url.href;
 };
 form.addEventListener('input',update);form.addEventListener('change',update);
 link.addEventListener('click',()=>{update();if(status)status.textContent=field('name')?'Google Maps opens in a new tab. Return here to confirm the business details.':'Google Maps opens in a new tab. Search for the business there, then return here.';});
 update();
})();
