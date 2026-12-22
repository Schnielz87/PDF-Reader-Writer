import test from 'node:test';
import assert from 'node:assert/strict';
import {hexToRgb,normalizeRotation,offsetDown,pageMove} from '../src/core.js';
test('hex colors',()=>{assert.deepEqual(hexToRgb('#ff0080'),[1,0,128/255]);assert.throws(()=>hexToRgb('red'));});
test('rotation normalizes',()=>{assert.equal(normalizeRotation(-90),270);assert.equal(normalizeRotation(450),90);});
test('offset follows rotated page',()=>{assert.deepEqual(offsetDown(10,20,0,5),[10,15]);const [x,y]=offsetDown(10,20,90,5);assert.ok(Math.abs(x-15)<1e-8&&Math.abs(y-20)<1e-8);});
test('page reorder preserves input',()=>{const p=['a','b','c'];assert.deepEqual(pageMove(p,0,2),['b','c','a']);assert.deepEqual(p,['a','b','c']);assert.deepEqual(pageMove(p,-1,1),p);});
