import test from 'node:test';
import assert from 'node:assert/strict';
import {mayLoadClarity,consentPayload,startClarity,saveConsent,readConsent,CONSENT_KEY} from '../src/analytics-consent.js';
import {readFileSync} from 'node:fs';
const origin='https://example.test';
const policy={id:'fictionalProject',publicLanding:true,consent:'allow',gpc:false,url:new URL(origin+'/welcome')};
test('require both explicit opt-in and exact anonymous landing route',()=>{
 assert.equal(mayLoadClarity(policy),true);
 for(const path of ['/','/welcome?analytics=off','/welcome#identity','/privacy','/auth','/welcome/','/api/chord'])assert.equal(mayLoadClarity({...policy,url:new URL(origin+path)}),false);
 for(const x of [{id:''},{publicLanding:false},{consent:'unset'},{consent:'decline'},{gpc:true}])assert.equal(mayLoadClarity({...policy,...x}),false);
 assert.equal(mayLoadClarity({...policy,url:new URL('http://example.test/welcome')}),false);
});
test('no script before consent; ad storage always denied',()=>{
 const appends=[];
 const doc={createElement(tag){assert.equal(tag,'script');return {}},head:{appendChild(s){appends.push(s)}}};
 const win={navigator:{},location:{href:origin+'/welcome'}};
 assert.equal(startClarity(win,doc,{...policy,consent:'decline'}),false);
 assert.equal(appends.length,0);
 assert.equal(startClarity(win,doc,policy),true);
 assert.deepEqual(win.clarity.q,[['consentv2',{ad_Storage:'denied',analytics_Storage:'granted'}]]);
 assert.equal(appends[0].src,'https://www.clarity.ms/tag/fictionalProject');
 assert.equal(startClarity(win,doc,policy),false);
 assert.deepEqual(consentPayload(false),{ad_Storage:'denied',analytics_Storage:'denied'});
});
test('storage failure cannot persist authorization',()=>{
 const entries=new Map(),storage={getItem:k=>entries.get(k),setItem:(k,v)=>entries.set(k,v)};
 assert.equal(readConsent(storage),'unset');
 assert.equal(saveConsent(storage,true),true);assert.equal(entries.get(CONSENT_KEY),'allow');
 assert.equal(saveConsent(storage,false),true);assert.equal(readConsent(storage),'decline');
 assert.equal(saveConsent({setItem(){throw Error()}},true),false);
});
test('opening editor handles paste/drop without importing an image extension; cleanup cannot create or read files',()=>{
 const editor=readFileSync('src/components/rich-thread.jsx','utf8'),images=readFileSync('src/thread-images.js','utf8'),renderer=readFileSync('src/components/opening-body.jsx','utf8');
 assert(!/@tiptap\/extension-image|type="file"|saveThreadImage/.test(editor));
 assert(/handlePaste:[^\n]+blockFiles/.test(editor));assert(/handleDrop:[^\n]+blockFiles/.test(editor));
 assert(!/\.put\(|\.add\(|\.get\(/.test(images));
 assert(!/<img|loadThreadImage/.test(renderer));
});
