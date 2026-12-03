// main.js — boot, game loop, input wiring for Leviathan's Wake.
import {freshState, BUILDINGS} from './state.js';
import {tick, tryBuild, demolish, assignStaff, setJob, steerTo, log, foodTotal, tryUpgrade, applyLaw} from './sim.js';
import {draw, plotAt} from './render.js';
import {buildMenu, refreshBuildMenu, refreshHud, refreshSide, showModal, steerModal, lawModal} from './ui.js';
import {saveGame, loadGame, hasSave} from './save.js';
import {blip, chord, alarm, setMuted, isMuted} from './audio.js';
import {runSelfTests} from './selftest.js';
import {staged, warmup} from './shots.js';

const cv=document.getElementById('cv'), ctx=cv.getContext('2d');
let W=1024,H=640;
function resize(){ W=cv.width=innerWidth; H=cv.height=innerHeight; }
addEventListener('resize',resize); resize();

const params=new URLSearchParams(location.search);
const shotN=+params.get('shot')||0;
let S=null, selPlot=-1, selType=null, t=0, lastSave=0, started=false;

function startGame(seed, daily){
  S=freshState(seed); S.daily=!!daily;
  if(daily){ S.biomeIdx=seed%7; log(S,'📅 Daily Migration — same sea for every captain today.'); }
  document.getElementById('title').style.display='none';
  started=true; chord();
  log(S,'Welcome aboard the Leviathan. Feed your crew — and the beast.');
}
function dailySeed(){ const d=new Date(); return +(d.getFullYear()+''+(d.getMonth()+1)+''+d.getDate()); }

document.getElementById('btnNew').onclick=()=>startGame((Math.random()*1e9)|0,false);
document.getElementById('btnDaily').onclick=()=>startGame(dailySeed(),true);
document.getElementById('btnContinue').onclick=()=>{ const s=loadGame(); if(s){ S=s; document.getElementById('title').style.display='none'; started=true; } };
if(!hasSave()) document.getElementById('btnContinue').disabled=true;

buildMenu(type=>{ selType=type; blip(700); if(selPlot>=0) doBuild(); });
function doBuild(){
  if(selPlot<0||!selType) return;
  if(tryBuild(S,selPlot,selType)){ blip(880,.12); chord(); S.stats.builds=(S.stats.builds||0)+1; if((S.tut||0)===0) S.tut=1; } else { blip(180,.15,'square'); }
}

cv.addEventListener('click',e=>{
  if(!started) return;
  const r=cv.getBoundingClientRect();
  const x=(e.clientX-r.left)*(W/r.width), y=(e.clientY-r.top)*(H/r.height);
  const idx=plotAt(W,H,x,y,S.plots);
  if(idx>=0){ selPlot=idx; blip(600,.05); if(selType && !S.plots[idx].building) doBuild(); }
  else selPlot=-1;
});
document.querySelectorAll('#speed button').forEach(b=>b.onclick=()=>{ const sp=+b.dataset.sp; if(sp===0) S.paused=!S.paused; else {S.speed=sp; S.paused=false;} blip(500,.05); });
addEventListener('keydown',e=>{
  if(!started) return;
  if(e.code==='Space'){ S.paused=!S.paused; e.preventDefault(); }
  if(e.key==='1'){S.speed=1;S.paused=false;} if(e.key==='2'){S.speed=2;S.paused=false;} if(e.key==='4'){S.speed=4;S.paused=false;}
  if(e.key==='m'||e.key==='M') setMuted(!isMuted());
  if(e.key==='Escape') selPlot=-1;
});

const cb={
  staff:d=>{ assignStaff(S,selPlot,d); blip(650,.05); if(d>0&&(S.tut||0)===1) S.tut=2; if(d>0&&(S.tut||0)===2&&S.plots[selPlot]&&S.plots[selPlot].building==='trough') S.tut=3; },
  upgrade:()=>{ if(tryUpgrade(S,selPlot)){ chord(); S.stats.builds=(S.stats.builds||0)+1; } else blip(180,.15,'square'); },
  demolish:()=>{ demolish(S,selPlot); blip(300,.1); },
  harvest:(k,d)=>{ S.harvestAssign[k]=Math.max(0,Math.min(6,(S.harvestAssign[k]||0)+d)); blip(650,.05); },
  job:(id,job)=>{ setJob(S,id,job); blip(650,.05); },
  hook:kind=>{
    // Monetization hook (simulated rewarded ad — real SDK ad goes here at registration).
    if(kind==='depth'){ S.res.krill+=40; log(S,'💥 Depth Charge! +40 krill surfaced.'); }
    else { S.host.health=Math.min(100,S.host.health+10); S.colonists.forEach(c=>c.mood=Math.min(100,c.mood+10)); log(S,'🎵 Leviathan Song soothes host and crew.'); }
    chord();
  },
};

function colonistMotion(dt){
  for(const c of S.colonists){
    if(c.task==='work' && c.plot!=null){
      const p=S.plots[c.plot]; c.tx=0.04+(p.c+0.5)*0.068;
    } else if(c.task==='harvest'||c.job==='Harvester'){
      c.tx=0.1+((c.id*37)%10)/10*0.8;
    } else c.tx=0.2+((c.id*53)%10)/10*0.6;
    const dx=c.tx-c.x; c.x+=Math.max(-dt*0.12,Math.min(dt*0.12,dx));
  }
}

let last=performance.now(), uiT=0;
function frame(now){
  requestAnimationFrame(frame);
  const dt=Math.min(0.1,(now-last)/1000); last=now; t+=dt;
  if(started && S){
    if(!shotN) tick(S,dt);
    colonistMotion(dt);
    draw(ctx,W,H,S,t,selPlot);
    uiT+=dt;
    if(uiT>0.25){ uiT=0; refreshHud(S); refreshBuildMenu(S,selType); refreshSide(S,selPlot,cb); }
    if(S.event && S.event.type==='steer' && !S._steerShown){ S._steerShown=true; steerModal(S,(idx,pay)=>{ S._steerShown=false; steerTo(S,idx,pay); }); }
    if(S.lawChoice && !S._lawShown){ S._lawShown=true; S.paused=true; lawModal(S,law=>{ S._lawShown=false; applyLaw(S,law); }); }
    if(S.over && !S._overShown){ S._overShown=true; alarm();
      showModal('🌊 THE WAKE ENDS', `<div class="big">The colony lasted ${S.day} days across ${S.stats.biomes+1} biomes.</div><p>Harvested ${Math.floor(S.stats.harvested)} · Produced ${Math.floor(S.stats.produced)} · Storms ${S.stats.storms} · Dives ${S.stats.dives||0}</p>`,
        [['NEW MIGRATION',()=>location.reload()]]); }
    if(!shotN && now-lastSave>8000){ lastSave=now; saveGame(S); }
  } else {
    // title backdrop: idle leviathan scene
    if(!S) S=freshState(42);
    draw(ctx,W,H,S,t,-1);
  }
}
requestAnimationFrame(frame);

if(shotN){
  const st=staged(shotN); S=st.s; selPlot=st.sel; started=true;
  document.getElementById('title').style.display='none';
  warmup(S,3); S.paused=!!st.freeze;
  if(shotN===2) S.parasite={t:37};
  if(st.steer){ S._steerShown=true; steerModal(S,()=>{}); }
  refreshHud(S); refreshSide(S,selPlot,cb);
  window.__shotReady=true;
}
window.runSelfTests=runSelfTests;
window.__lw={get state(){return S;}, startGame};
if(params.get('test')==='1'){ setTimeout(()=>{ window.__testResult=runSelfTests(); },300); }
