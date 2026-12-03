import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
test('Maps is a native link with a no-JavaScript fallback and updates from business fields',()=>{
 const html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
 assert.match(html,/<a id="open-maps"[^>]*href="https:\/\/www\.google\.com\/maps\/"[^>]*target="_blank"[^>]*rel="noopener noreferrer"/);
 assert.match(html,/<script defer src="\/maps-check-v1\.js"><\/script>/);
 const fields={name:{value:'Smith & Sons'},city:{value:'Miami'},region:{value:'FL'},country:{value:'United States'},address:{value:'123 Main St'}};
 const form={elements:{namedItem:k=>fields[k]},addEventListener:(kind,fn)=>listeners[kind]=fn};
 const listeners={},linkListeners={};const link={href:'https://www.google.com/maps/',addEventListener:(kind,fn)=>linkListeners[kind]=fn};
 const status={textContent:''};
 runInNewContext(readFileSync(new URL('../public/maps-check.js',import.meta.url),'utf8'),{document:{getElementById:id=>({'nominate':form,'open-maps':link,'place-status':status}[id])},URL,URLSearchParams});
 assert.equal(new URL(link.href).searchParams.get('query'),'Smith & Sons 123 Main St Miami FL United States');
 fields.name.value='New shop';listeners.input();assert.match(new URL(link.href).searchParams.get('query'),/^New shop/);
 fields.name.value='';linkListeners.click();assert.equal(link.href,'https://www.google.com/maps/');
 assert.doesNotMatch(readFileSync(new URL('../public/app.js',import.meta.url),'utf8'),/window\.open\('https:\/\/www\.google\.com\/maps/);
});
