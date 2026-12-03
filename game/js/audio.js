// audio.js — tiny WebAudio synth (no assets). CG: one master gain → uniform level, mute via M/button.
let ctx=null, master=null, muted=false;
export function setMuted(m){ muted=m; if(master) master.gain.value=m?0:0.9; }
export function isMuted(){ return muted; }
function ac(){ if(!ctx){ ctx=new (window.AudioContext||window.webkitAudioContext)(); master=ctx.createGain(); master.gain.value=muted?0:0.9; master.connect(ctx.destination); } if(ctx.state==='suspended') ctx.resume(); return ctx; }
export function blip(f=660,d=0.08,type='sine',g=0.05){
  if(muted) return;
  try{ const a=ac(),o=a.createOscillator(),gn=a.createGain();
    o.type=type; o.frequency.value=f; gn.gain.setValueAtTime(Math.min(g,0.08),a.currentTime);
    gn.gain.exponentialRampToValueAtTime(0.0001,a.currentTime+d);
    o.connect(gn).connect(master); o.start(); o.stop(a.currentTime+d);
  }catch(e){}
}
export function chord(){ blip(523,.15); setTimeout(()=>blip(659,.15),90); setTimeout(()=>blip(784,.2),180); }
export function alarm(){ blip(220,.25,'square',.06); setTimeout(()=>blip(220,.25,'square',.06),300); }
// Storm telegraph crescendo: rising tones over the warning window.
export function crescendo(){ [196,233,277,330,392].forEach((f,i)=>setTimeout(()=>blip(f,.22,'triangle',.05),i*260)); }
// Leviathan roar on storm impact: low sawtooth swell.
export function roar(){
  if(muted) return;
  try{ const a=ac(),o=a.createOscillator(),gn=a.createGain();
    o.type='sawtooth'; o.frequency.setValueAtTime(70,a.currentTime);
    o.frequency.exponentialRampToValueAtTime(45,a.currentTime+0.7);
    gn.gain.setValueAtTime(0.0001,a.currentTime);
    gn.gain.exponentialRampToValueAtTime(0.12,a.currentTime+0.15);
    gn.gain.exponentialRampToValueAtTime(0.0001,a.currentTime+0.8);
    o.connect(gn).connect(master); o.start(); o.stop(a.currentTime+0.85);
  }catch(e){}
}
// SURVIVED fanfare.
export function fanfare(){ [523,659,784,1046].forEach((f,i)=>setTimeout(()=>blip(f,.22,'triangle',.07),i*110)); }
