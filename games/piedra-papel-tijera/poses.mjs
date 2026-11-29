import {onsets} from './audio/cues.mjs?v=capitan1';

export const gestures=['rock','paper','scissors'];

// The lift uses the same tucked fingers for every move until the hand opens on its beat.
// The same two drawings, in reverse order, close the hand and return it to the hip.
const step=.065;
export function poseAt(time,cue,reducedMotion) {
  const untilNext=onsets[cue+1]-time;
  if(cue!==2 && untilNext<=2*step && !reducedMotion) {
    return untilNext>step?'low':'mid';
  }
  if(cue<0 || cue===3) return 'rest';
  const age=time-onsets[cue];
  const hold=cue===2?.39:.22;
  if(age<hold) return gestures[cue] || 'rock';
  if(!reducedMotion && age<hold+2*step) return age<hold+step?'mid':'low';
  return 'rest';
}
