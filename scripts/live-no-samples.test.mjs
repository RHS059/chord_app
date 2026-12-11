import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {nonSampleWorkspace} from '../src/live-workspace.js';
test('live workspaces never activate fixtures or replace existing nonsample data',()=>{
 const clean={sample:false,channels:[{m:[]}]},existing={sample:false,channels:[{m:[{id:'owner-content'}]}]};
 assert.equal(nonSampleWorkspace({sample:true,channels:[{m:['fixture']}]},clean),clean);
 assert.equal(nonSampleWorkspace(existing,clean),existing);
 const js=readdirSync('dist/assets').filter(f=>f.endsWith('.js')).map(f=>readFileSync('dist/assets/'+f,'utf8')).join('\n');
 for(const pattern of [/Mira Chen/,/Studio North/,/Review Lab/,/Run demo/,/Explore sample workspace/,/Use sample data only/,/Create sample (?:token|credential)/])
  assert.doesNotMatch(js,pattern);
});
