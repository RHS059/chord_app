import {test} from 'node:test';
import assert from 'node:assert/strict';
import {holdOwnContent,holdOwnDraft,visibleChannels,textExportWorkspace} from '../src/private-safety.js';
const make=()=>({channels:[{id:'c',m:[{id:'t',by:'reid',text:'Private fixture opening',replies:[{id:'r1',by:'reid',text:'Private fixture reply'},{id:'r2',by:'other',text:'Allowed fixture reply'}]}]}]});
const evidence={channelId:'c',threadId:'t',postId:'r1',category:'Other',at:1,id:'report-1',actor:'reid'};
test('author-only, not every member or bypass via preview role',()=>{
 const w=make();
 assert.equal(holdOwnContent(w,{...evidence,actor:'other',category:'Child safety'}),false);
 assert.equal(holdOwnContent(w,{...evidence,postId:'r2',category:'Child safety'}),false);
 assert.equal(w.safetyReceipts,undefined);
});
test('held post withheld from shared projections and export; receipt has no content',()=>{
 const w=make(),input={...evidence,category:'Child safety'};
 assert(holdOwnContent(w,input));assert.equal(holdOwnContent(w,input),false);
 assert.deepEqual(visibleChannels(w)[0].m[0].replies.map(x=>x.id),['r2']);
 assert(!JSON.stringify(textExportWorkspace(w)).includes('Private fixture reply'));
 assert(!JSON.stringify(w.safetyReceipts).includes('Private fixture'));
 assert(holdOwnContent(w,{...input,postId:'t',id:'report-2'}));assert.equal(visibleChannels(w)[0].m.length,0);
});
test('unsent draft saves only a receipt',()=>{
 const w=make();
 assert(holdOwnDraft(w,{...evidence,category:'Privacy exposure',body:'Unposted fixture secret'}));
 assert(!JSON.stringify(w).includes('Unposted fixture secret'));
 assert.equal(w.safetyReceipts[0].draft,true);
});
