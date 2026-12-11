import assert from 'node:assert/strict';
import {test} from 'node:test';
import stage from '../dist/server/index.js';
const fixture={version:1,ownerEmail:'owner@example.test',destinations:[{id:'valid',name:'Test Discord',token:'never-return'}],agents:[{handle:'test-agent',provider:'Dot',destination:'valid',connected:true,secret:'never-return'}]};
const req=(id,email,method='GET',cfg=fixture)=>{
 const headers={};if(id)headers['oai-authenticated-user-id']=id;if(email)headers['oai-authenticated-user-email']=email;
 return stage.fetch(new Request('https://synthetic.test/api/staging/dotcord-import',{headers,method}),{CHORD_DOTCORD_IMPORT:JSON.stringify(cfg)});
};
test('only the authenticated intended owner gets portable server-side data',async()=>{
 assert.equal((await req(null,fixture.ownerEmail)).status,401);
 assert.equal((await req('unrelated','other@example.test')).status,404);
 assert.equal((await req('owner',null)).status,404);
 assert.equal((await req('owner',fixture.ownerEmail,'POST')).status,405);
 const result=await req('owner','OWNER@example.test');assert.equal(result.status,200);
 assert.equal(result.headers.get('cache-control'),'private, no-store');
 assert.deepEqual(await result.json(),{source:'Dotcord',destinations:[{id:'valid',name:'Test Discord',connected:false}],agents:[{handle:'test-agent',provider:'Dot',destination:'valid',connected:false}]});
});
test('rejects incorrect destination and duplicate agents instead of guessing',async()=>{
 const bad={...fixture,agents:[...fixture.agents,{...fixture.agents[0]}]};
 assert.equal((await req('owner',fixture.ownerEmail,'GET',bad)).status,503);
});
