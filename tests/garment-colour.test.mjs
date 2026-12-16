import test from 'node:test';
import assert from 'node:assert/strict';
import {garmentColour,dominant,matchesColour} from '../lib/garment-colour.ts';

function fabric(rgb) {
  const pixels=new Uint8Array(224*224*3);
  for(let i=0;i<pixels.length;i+=3)pixels.set(rgb,i);
  return garmentColour(pixels,'jacket');
}

test('muted olive, army green and forest green are green',()=>{
  for(const sample of [[78,77,60],[78,74,57],[116,111,75],[38,53,42]]){
    const c=fabric(sample);
    assert.equal(dominant(c),'green');
    assert.ok(matchesColour('green',c,'Olive Green Jacket',''));
    assert.ok(!matchesColour('brown',c,'Jacket',''));
  }
});
test('olive filter remains narrower than green',()=>{
  assert.ok(matchesColour('olive',fabric([78,77,60]),'Green Jacket',''));
  assert.ok(!matchesColour('olive',fabric([38,100,42]),'Green Jacket',''));
});
test('warm brown, navy and black stay distinct',()=>{
  for(const [rgb,expected] of [[[77,55,45],'brown'],[[49,30,24],'brown'],[[17,17,27],'navy'],[[26,26,26],'black']]){
    const c=fabric(rgb);
    assert.equal(dominant(c),expected);
    assert.ok(!matchesColour('green',c,'Jacket',''));
  }
});
