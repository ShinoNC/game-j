// main.js — boot, game loop, input wiring for Leviathan's Wake.
import {freshState, BUILDINGS, HOOKS_AFTER, scoreOf, yieldMul} from './state.js';
import {tick, tryBuild, demolish, assignStaff, setJob, steerTo, log, foodTotal, tryUpgrade, applyLaw, feedLeviathan, claimChest, reviveColonist, toggleCrate, scareSkiff, doubleSavedCrates} from './sim.js';
import {draw, plotAt} from './render.js';
import {buildMenu, refreshBuildMenu, refreshHud, refreshSide, refreshBottomBar, showModal, steerModal, lawModal, scoreCardHtml, awayModal, initRail, setRailTab} from './ui.js';
import {saveGame, loadGame, hasSave} from './save.js';
import {blip, chord, alarm, crescendo, roar, fanfare, setMuted, isMuted} from './audio.js';
import {runSelfTests} from './selftest.js';
import {icon} from './icons.js';
import {staged, warmup} from './shots.js';

const cv=document.getElementById('cv'), ctx=cv.getContext('2d');
let W=1024,H=640;
function resize(){ W=cv.width=innerWidth; H=cv.height=innerHeight; }
addEventListener('resize',resize); resize();

const params=new URLSearchParams(location.search);
const shotN=+params.get('shot')||0;
let S=null, selPlot=-1, selType=null, t=0, lastSave=0, started=false;

// §E7 Ad lifecycle (simulated SDK): gameplayStart/Stop logged at real boundaries —
// session start, biome transition (midgame), win/game-over. Real CrazyGames SDK at registration.
const AdLog=[]; window.__adLog=AdLog;
let _playing=false;
function adEvent(type){ AdLog.push({type, t:Date.now()}); console.log('[ad]', type); }
function gameplayStart(){ if(_playing) return; _playing=true; adEvent('gameplayStart'); }
function gameplayStop(){ if(!_playing) return; _playing=false; adEvent('gameplayStop'); }

function startGame(seed, daily, ng=0){
  S=freshState(seed, ng); S.daily=!!daily;
  if(daily){ S.biomeIdx=seed%7; log(S,'📅 Daily Migration — same sea for every captain today.'); }
  if(ng) log(S,`🔁 New Game+${ng}: host max ${100+30*ng}, armor ${60+15*ng}, yields +${Math.round((yieldMul(S)-1)*100)}%, threat +${20*ng}%.`);
  document.getElementById('title').style.display='none';
  started=true; chord();
  gameplayStart();
  log(S,'Welcome aboard the Leviathan. Feed your crew — and the beast.');
  if(ng>0) showCeremony(ng);
}
// MiMo r3: NG+ ceremony — 4s "the Leviathan grows" with counting stats, then fades into play.
function showCeremony(ng){
  const el=document.getElementById('ceremony'); if(!el) return;
  document.getElementById('ceSub').textContent='NEW GAME+'+ng+' — A BIGGER BEAST, A HARDER SEA';
  const statsEl=document.getElementById('ceStats');
  const targets=[['HOST MAX',100+30*ng],['ARMOR',60+15*ng],['YIELDS %',Math.round((yieldMul(S)-1)*100)],['THREAT %',20*ng]];
  el.style.display='flex'; fanfare();
  const t0=performance.now();
  const iv=setInterval(()=>{
    const k=Math.min(1,(performance.now()-t0)/2600);
    statsEl.innerHTML=targets.map(([label,v])=>`${label} <b>${Math.round(v*k)}</b>`).join(' &nbsp;·&nbsp; ');
    if(k>=1) clearInterval(iv);
  },50);
  setTimeout(()=>{ el.style.display='none'; },4200);
}
function dailySeed(){ const d=new Date(); return +(d.getFullYear()+''+(d.getMonth()+1)+''+d.getDate()); }
function bestScore(seed){ try{ return +localStorage.getItem('lw-best-'+seed)||null; }catch(e){ return null; } }
function saveBest(seed,sc){ try{ const b=bestScore(seed); if(b==null||sc>b) localStorage.setItem('lw-best-'+seed, sc); }catch(e){} }
function fakeAd(done){ // simulated midgame placement (real SDK ad at registration)
  gameplayStop();
  S.hooks.midgame=(S.hooks.midgame||0)+1;
  let finished=false;
  const finish=()=>{ if(finished) return; finished=true;
    document.getElementById('adfake').style.display='none'; gameplayStart(); done&&done(); };
  try{ document.getElementById('adfake').style.display='flex'; setTimeout(finish, 1200); }
  catch(e){ adEvent('adblockFallback'); finish(); } // adblock fallback: never block gameplay
}

document.getElementById('btnNew').onclick=()=>startGame((Math.random()*1e9)|0,false);
document.getElementById('btnDaily').onclick=()=>startGame(dailySeed(),true);
document.getElementById('btnContinue').onclick=()=>{ const s=loadGame(); if(s){ S=s; document.getElementById('title').style.display='none'; started=true;
  gameplayStart();
  // "While you were away": capped offline progress, 3 events (§C modal offline ×2 rewarded)
  const awayH=Math.min(4, Math.max(0,(Date.now()-(S._savedAt||Date.now()))/3600000));
  if(awayH>0.05){
    const krill=Math.floor(awayH*30), kelp=Math.floor(awayH*18);
    S.res.krill+=krill; S.res.kelp+=kelp;
    const events=[`Harvest crews gathered +${krill} krill and +${kelp} kelp.`,
      `The Leviathan rested: host health steady at ${Math.round(S.host.health)}.`,
      S.storm?`A storm Lv${S.storm.level} is still approaching — ${Math.ceil(S.storm.t)}s!`:'The sea stayed calm. No storms while you slept.'];
    awayModal(events, ()=>{}, ()=>{ S.res.krill+=krill; S.res.kelp+=kelp; S.hooks.doubleAway=(S.hooks.doubleAway||0)+1;
      log(S,`⏰ Offline gains doubled: +${krill} krill, +${kelp} kelp.`); chord(); });
  }
} };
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
  // onboarding taps: barnacle node (right) scrapes; host body feeds
  const nodeY=H*0.62;
  if(Math.abs(x-W*0.86)<44 && Math.abs(y-nodeY)<44){
    S.res.barnacle+=2; S.host.armor=Math.max(12,S.host.armor-1); blip(520,.08);
    if((S.tut||0)===0) S.tut=1;
    log(S,'🐚 Scraped +2 barnacle (armor −1).'); return;
  }
  if(y>H*0.5 && y<H*0.95 && x>W*0.1 && x<W*0.9 && plotAt(W,H,x,y,S.plots)<0){
    if(feedLeviathan(S)){ chord(); if((S.tut||0)===1) S.tut=2; } else blip(180,.15,'square');
    return;
  }
  const idx=plotAt(W,H,x,y,S.plots);
  if(idx>=0){ selPlot=idx; blip(600,.05); if(selType && !S.plots[idx].building) doBuild(); }
  else selPlot=-1;
});
// §A speed segment in the action bar; ×4 unlocks at NG+1 (prestige 1)
function setSpeed(sp){
  if(sp===4 && (S.ng||0)<1){ log(S,'×4 speed unlocks at NG+1.'); blip(180,.12,'square'); return; }
  if(sp===0) S.paused=!S.paused; else { S.speed=sp; S.paused=false; }
  blip(500,.05);
}
document.querySelectorAll('#speedseg button').forEach(b=>b.onclick=()=>setSpeed(+b.dataset.sp));
// CG checklist: do NOT bind Escape / Ctrl+W (browser-reserved). Space/1/2/4/M only.
addEventListener('keydown',e=>{
  if(!started) return;
  if(e.code==='Space'){ S.paused=!S.paused; e.preventDefault(); }
  if(e.key==='1'){S.speed=1;S.paused=false;} if(e.key==='2'){S.speed=2;S.paused=false;} if(e.key==='4'){setSpeed(4);}
  if(e.key==='m'||e.key==='M'){ setMuted(!isMuted()); syncMuteBtn(); }
});
function syncMuteBtn(){ const b=document.getElementById('btnMute'); if(b) b.innerHTML=icon(isMuted()?'mute':'sound',20); }
const muteBtn=document.getElementById('btnMute');
if(muteBtn) muteBtn.onclick=()=>{ setMuted(!isMuted()); syncMuteBtn(); };
syncMuteBtn();
// MiMo Spec v3.0 Zone A meta: gear toggles the Zone D rail (scene dims 20% while open)
const gearBtn=document.getElementById('btnGear');
if(gearBtn){ gearBtn.innerHTML=icon('gear',20); gearBtn.onclick=()=>{ document.body.classList.toggle('rail-open'); blip(500,.05); }; }

const cb={
  staff:d=>{ assignStaff(S,selPlot,d); blip(650,.05); if(d>0&&(S.tut||0)===1) S.tut=2; if(d>0&&(S.tut||0)===2&&S.plots[selPlot]&&S.plots[selPlot].building==='trough') S.tut=3; },
  upgrade:()=>{ if(tryUpgrade(S,selPlot)){ chord(); S.stats.builds=(S.stats.builds||0)+1; } else blip(180,.15,'square'); },
  demolish:()=>{ demolish(S,selPlot); blip(300,.1); },
  harvest:(k,d)=>{ S.harvestAssign[k]=Math.max(0,Math.min(6,(S.harvestAssign[k]||0)+d)); blip(650,.05); if(k==='barnacle'&&d>0&&(S.tut||0)===0) S.tut=1; }, // onboarding step 1 also via side panel (node can sit under panels)
  crate:idx=>{ if(toggleCrate(S,idx)) blip(700,.06); else blip(180,.12,'square'); },
  scare:()=>{ if(scareSkiff(S)) chord(); else blip(180,.12,'square'); },
  job:(id,job)=>{ setJob(S,id,job); blip(650,.05); },
  hook:kind=>{
    // Monetization hooks (simulated rewarded ads — real SDK ads at registration). None in the first 180s.
    if((S.playT||0)<HOOKS_AFTER){ log(S,'Hooks unlock after 3:00 of play.'); return; }
    S.hooks[kind]=(S.hooks[kind]||0)+1;
    if(kind==='depth'){ if(S.skiff){ doubleSavedCrates(S); } else { S.res.krill+=40; log(S,'💥 Depth Charge! +40 krill surfaced.'); } }
    else if(kind==='foodCrate'){ S.res.driedKrill+=25; S.res.ration+=8; log(S,'📦 Food Crate: +25 dried krill, +8 rations.'); }
    else if(kind==='warmFront'){ S.host.armor=Math.min(100,S.host.armor+15); log(S,'🌡️ Warm Front: armor +15.'); }
    else if(kind==='revive'){ if(reviveColonist(S)) log(S,'💚 Revive used (1/day).'); else log(S,'Revive already used today.'); }
    else { S.host.health=Math.min(100+30*(S.ng||0),S.host.health+10); S.colonists.forEach(c=>c.mood=Math.min(100,c.mood+10)); log(S,'🎵 Leviathan Song soothes host and crew.'); }
    chord();
  },
  feed:()=>{ if(feedLeviathan(S)){ chord(); if((S.tut||0)===1) S.tut=2; } else blip(180,.15,'square'); },
  pause:()=>{ S.paused=!S.paused; blip(500,.05); },
  focusBuild:()=>{ document.body.classList.add('rail-open'); setRailTab('build'); blip(600,.05); },
  focusContracts:()=>{ document.body.classList.add('rail-open'); setRailTab('contracts'); blip(600,.05); },
};
initRail();
if(innerWidth<=900) document.body.classList.remove('rail-open'); // 821×462: rail is an overlay, starts closed
const epReviveBtn=document.getElementById('epRevive');
if(epReviveBtn) epReviveBtn.onclick=()=>cb.hook('revive');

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

// Session safety: blur / tab-hide auto-pauses and saves.
addEventListener('blur',()=>{ if(started&&S&&!S.over){ S.paused=true; saveGame(S); } });
document.addEventListener('visibilitychange',()=>{ if(document.hidden && started&&S){ S.paused=true; saveGame(S); } });

let last=performance.now(), uiT=0, prevStorm=false, prevSurvived=false;
function frame(now){
  requestAnimationFrame(frame);
  const dt=Math.min(0.1,(now-last)/1000); last=now; t+=dt;
  if(started && S){
    if(!shotN) tick(S,dt);
    colonistMotion(dt);
    draw(ctx,W,H,S,t,selPlot);
    // storm feel: crescendo at telegraph start, roar + fanfare at impact
    if(S.storm && !prevStorm) crescendo();
    if(!S.storm && prevStorm && S.survivedT>0){ roar(); fanfare(); }
    prevStorm=!!S.storm;
    uiT+=dt;
    if(uiT>0.25){ uiT=0; refreshHud(S,cb); refreshBuildMenu(S,selType); refreshSide(S,selPlot,cb); refreshBottomBar(S,selPlot,cb); }
    if(S.event && S.event.type==='steer' && !S._steerShown){ S._steerShown=true;
      const openSteer=()=>steerModal(S,(idx,pay)=>{ S._steerShown=false; steerTo(S,idx,pay); saveGame(S); /* biome checkpoint */ },
        (doubled)=>{ claimChest(S,doubled); if(doubled) S.hooks.doubleChest=(S.hooks.doubleChest||0)+1; chord(); openSteer(); });
      if((S.playT||0)>=HOOKS_AFTER) fakeAd(openSteer); else openSteer(); }
    if(S.lawChoice && !S._lawShown){ S._lawShown=true; S.paused=true; lawModal(S,law=>{ S._lawShown=false; applyLaw(S,law); }); }
    if(S.won && !S._winShown){ S._winShown=true; fanfare(); gameplayStop();
      const sc=scoreOf(S); saveBest(S.seed,sc);
      showModal('🏆 THE CALM BEYOND', scoreCardHtml(S,bestScore(S.seed)),
        [['SAIL ON (endless)',()=>gameplayStart()],['NEW GAME+'+((S.ng||0)+1),()=>startGame(S.seed,S.daily,(S.ng||0)+1)],['NEW MIGRATION',()=>location.reload()]]); }
    if(S.over && !S._overShown){ S._overShown=true; alarm(); gameplayStop();
      const sc=scoreOf(S); saveBest(S.seed,sc);
      const showEnd=()=>showModal('🌊 THE WAKE ENDS', scoreCardHtml(S,bestScore(S.seed)),
        [['NEW MIGRATION',()=>location.reload()],['NEW GAME+'+((S.ng||0)+1),()=>startGame(S.seed,S.daily,(S.ng||0)+1)]]);
      if((S.playT||0)>=HOOKS_AFTER) fakeAd(showEnd); else showEnd(); }
    if(!shotN && now-lastSave>30000){ lastSave=now; saveGame(S); } // auto-save 30s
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
  refreshHud(S,cb); refreshSide(S,selPlot,cb); refreshBottomBar(S,selPlot,cb);
  window.__shotReady=true;
}
window.runSelfTests=runSelfTests;
window.__lw={get state(){return S;}, startGame};
if(params.get('test')==='1'){ setTimeout(()=>{ window.__testResult=runSelfTests(); },300); }
