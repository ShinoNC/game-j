// audio.js — tiny WebAudio synth (no assets).
let ctx=null, muted=false;
export function setMuted(m){ muted=m; }
export function isMuted(){ return muted; }
function ac(){ if(!ctx) ctx=new (window.AudioContext||window.webkitAudioContext)(); if(ctx.state==='suspended') ctx.resume(); return ctx; }
export function blip(f=660,d=0.08,type='sine',g=0.05){
  if(muted) return;
  try{ const a=ac(),o=a.createOscillator(),gn=a.createGain();
    o.type=type; o.frequency.value=f; gn.gain.setValueAtTime(g,a.currentTime);
    gn.gain.exponentialRampToValueAtTime(0.0001,a.currentTime+d);
    o.connect(gn).connect(a.destination); o.start(); o.stop(a.currentTime+d);
  }catch(e){}
}
export function chord(){ blip(523,.15); setTimeout(()=>blip(659,.15),90); setTimeout(()=>blip(784,.2),180); }
export function alarm(){ blip(220,.25,'square',.06); setTimeout(()=>blip(220,.25,'square',.06),300); }
