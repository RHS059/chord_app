import test from 'node:test';
import assert from 'node:assert/strict';
import {formatChordTitle,isImeKey,scrollBehavior} from '../src/ax-support.js';

test('one recognizable title across workspace, onboarding, and Settings',()=>{
 assert.equal(formatChordTitle({channel:'product'}),'#product | Chord');
 assert.equal(formatChordTitle({settings:'Privacy & data',channel:'product'}),'Settings: Privacy & data | Chord');
 assert.equal(formatChordTitle({setup:true,settings:'Appearance'}),'Setup | Chord');
 assert.equal(formatChordTitle(),'Workspace | Chord');
});
test('Enter and Escape are reserved to the IME while committing candidates',()=>{
 for(const event of [{key:'Enter',isComposing:true},{key:'Enter',keyCode:229},{key:'Process'},{key:'Escape',isComposing:true}])assert.equal(isImeKey(event),true);
 assert.equal(isImeKey({key:'Enter'},true),true);
 assert.equal(isImeKey({key:'Enter',isComposing:false,keyCode:13}),false);
 assert.equal(isImeKey({key:'Escape',isComposing:false,keyCode:27}),false);
});
test('reduced motion avoids animated scroll while preserving navigation',()=>{
 assert.equal(scrollBehavior(true),'instant');
 assert.equal(scrollBehavior(false),'smooth');
});
