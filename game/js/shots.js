// shots.js — deterministic staged states for ?shot=1..4 screenshots.
import {freshState} from './state.js';
import {tryBuild, assignStaff, tick, log, tryUpgrade, fx} from './sim.js';

function base(seed){
  const s=freshState(seed);
  s.day=9; // past day-based unlocks so staged builds succeed
  Object.assign(s.res,{krill:64,kelp:48,barnacle:22,thatch:20,rope:12,shellPlate:10,kelpPaste:6,driedKrill:24,ration:14,water:60,tools:1});
  tryBuild(s,0,'tent'); tryBuild(s,1,'rack'); tryBuild(s,2,'loom'); tryBuild(s,3,'galley');
  tryBuild(s,4,'shell'); tryBuild(s,5,'trough'); tryBuild(s,6,'brazier'); tryBuild(s,7,'cistern');
  assignStaff(s,1,1); assignStaff(s,2,1); assignStaff(s,3,1); assignStaff(s,4,1); assignStaff(s,5,1);
  tryUpgrade(s,1); tryUpgrade(s,3);
  s.tut=2; s.playT=600; s.laws=['openNets']; s.visited=[0,1,2,3]; s.goal={id:'prod5',text:'Produce 5 goods today',need:5,base:0,reward:'+20 krill'}; s.goalDay=s.day;
  fx(s,'prod','+2 driedKrill',1); fx(s,'prod','+1 ration',3); fx(s,'feed','🐋 +15 health');
  s.colonists[5].job='Tender'; s.colonists[4].job='Guard';
  s.day=9; s.host.health=82; s.host.growth=340; s.host.armor=55;
  s.speed=1;
  return s;
}
export function staged(n){
  // MiMo r2 / CG thumbnail: action frame — cross-section colony + storm telegraph (shot 1 = store thumbnail)
  if(n===1){ const s=base(101); s.biomeIdx=4; s.storm={t:12,level:2}; s.schoolT=0; log(s,'⛈️ Storm Lv2 approaching — 20s! Armor up!'); log(s,'Storm Reach — full colony on the beast, storm closing in.'); return {s, sel:3, freeze:true}; }
  if(n===2){ const s=base(202); s.biomeIdx=4; s.host.health=41; s.storm={t:14,level:2}; log(s,'⛈️ Storm Lv2 approaching — 20s!');
    s.res.ration=3; s.res.driedKrill=4; log(s,'⛈️ Storm! Host takes 8 damage (armor floor holds).'); log(s,'🪱 Parasite latched on!'); return {s, sel:-1, freeze:true}; }
  if(n===3){ const s=base(303); s.biomeIdx=2; s.visited=[0,1,2,3,4,6];
    s.plots.forEach((p,i)=>{ if(i<14) p.unlocked=true; });
    tryBuild(s,8,'vat'); tryBuild(s,9,'anchor'); tryBuild(s,10,'tower'); tryBuild(s,11,'tent');
    assignStaff(s,8,1); assignStaff(s,9,1); assignStaff(s,10,1);
    s.day=17; return {s, sel:-1, freeze:true, buildMenu:true}; }
  const s=base(404); s.biomeIdx=0; s.day=13; s.summary={from:'Krill Bloom',health:88,pop:8,day:13};
  s.nextBiomes=[3,5]; s.event={type:'steer'}; s.paused=true;
  return {s, sel:-1, freeze:true, steer:true};
}
export function warmup(s,seconds){ s.speed=1; for(let i=0;i<seconds*10;i++) tick(s,0.1); }
