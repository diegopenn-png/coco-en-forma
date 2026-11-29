import {test} from 'node:test';
import assert from 'node:assert/strict';
import {onsets} from '../games/piedra-papel-tijera/audio/cues.mjs';
import {gestures,poseAt} from '../games/piedra-papel-tijera/poses.mjs';

function at(time,reducedMotion=false) {
  const cue=onsets.findLastIndex(onset=>time>=onset);
  return poseAt(time,cue,reducedMotion);
}

test('Coco raises a relaxed hand from the hip before showing each demonstration',()=>{
  assert.equal(at(0),'rest');
  for(const [i,gesture] of gestures.entries()) {
    const beat=onsets[i];
    assert.deepEqual([-.105,-.045,.01].map(dt=>at(beat+dt)),['low','mid',gesture]);
    const hold=i===2?.39:.22;
    assert.deepEqual([.02,.08,.14].map(dt=>at(beat+hold+dt)),['mid','low','rest']);
  }
});

test('the invitation rests after scissors and the count never previews the final move',()=>{
  for(let time=onsets[3];time<onsets[4]-.13;time+=.03) assert.equal(at(time),'rest');
  assert.equal(at(onsets[4]),'rock');
  assert.equal(at(onsets[5]),'rock');
  assert.equal(at(onsets[6]-.09),'low');
  assert.equal(at(onsets[6]-.01),'mid');
});

test('reduced motion keeps the hand at rest between each distinct sign',()=>{
  for(let time=0;time<onsets[6];time+=.02) {
    assert.ok(['rest',...gestures].includes(at(time,true)));
  }
  assert.equal(at(onsets[3]+.5,true),'rest');
});
