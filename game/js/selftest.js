// selftest.js — runSelfTests(): invariant checks over sim + save round-trip.
import {freshState, DAY_SECONDS, ARMOR_FLOOR, HOST_REGEN, hostMax, scoreOf, unlocked, threatMul, yieldMul} from './state.js';
import {tick, tryBuild, assignStaff, foodTotal, tryUpgrade, goalProgress, nextHint, applyLaw, steerTo, claimChest, reviveColonist, stormDamage, rollStormLevel, feedLeviathan, makeSkiff, toggleCrate, scareSkiff, doubleSavedCrates, killColonist} from './sim.js';
import {LAWS} from './state.js';
import {saveGame, loadGame, clearSave} from './save.js';

export function runSelfTests(){
  const out=[];
  const ok=(name,cond)=>out.push({name,pass:!!cond});
  try{
    const s=freshState(12345);
    ok('fresh: 6 colonists', s.colonists.length===6);
    ok('fresh: 8 unlocked plots', s.plots.filter(p=>p.unlocked).length===8);
    // run 10 game days at high speed
    s.speed=4;
    for(let i=0;i<2400;i++) tick(s,0.1);
    ok('resources never negative', Object.values(s.res).every(v=>v>=-0.001));
    ok('host health in [0,100]', s.host.health>=0&&s.host.health<=100);
    ok('armor in [0,100]', s.host.armor>=0&&s.host.armor<=100);
    ok('harvest produced krill', s.stats.harvested>0);
    // build a rack and staff it
    const s2=freshState(999);
    ok('build rack', tryBuild(s2,0,'rack')===true);
    assignStaff(s2,0,1);
    ok('staff assigned', s2.plots[0].staff.length===1);
    s2.speed=4; for(let i=0;i<600;i++) tick(s2,0.1);
    ok('production ran', s2.stats.produced>0 || s2.res.driedKrill>6);
    ok('food total sane', foodTotal(s2)>=0);
    // save round-trip
    saveGame(s2); const back=loadGame();
    ok('save round-trip', back && back.day===s2.day && back.colonists.length===s2.colonists.length);
    clearSave();
    // upgrade to Lv2
    const s3=freshState(555); tryBuild(s3,0,'rack');
    ok('upgrade Lv2', tryUpgrade(s3,0)===true && s3.plots[0].level===2);
    ok('upgrade capped', tryUpgrade(s3,0)===false);
    // traits + laws + goal + hint
    ok('colonists have traits', s3.colonists.every(c=>c.trait!=null && c.skill>=1));
    applyLaw(s3, LAWS[0]); ok('law applied', s3.laws.includes(LAWS[0].id));
    ok('next hint string', typeof nextHint(s3)==='string' && nextHint(s3).startsWith('NEXT:'));
    s3.speed=4; for(let i=0;i<700;i++) tick(s3,0.1);
    ok('daily goal exists', goalProgress(s3)!==null || s3.goal!==null);
    ok('fx array bounded', (s3.fx||[]).length<=24);
    // determinism of fresh state shape
    const a=freshState(7), b2=freshState(7);
    ok('fresh deterministic shape', JSON.stringify(a.res)===JSON.stringify(b2.res));
    // --- MiMo round 1 ---
    ok('DAY_SECONDS=105', DAY_SECONDS===105);
    // --- MiMo round 2 threat model: dmg = mult × max(6, 40+8ng−armor), Lv1 floored 7, cap ≤3d surplus ---
    const s4=freshState(31337); s4.host.armor=60; s4.host.health=90; s4.storm={t:0.05,level:1};
    tick(s4,0.1);
    ok('r3 storm Lv1 dmg=8 at armor 60 (floor 8)', Math.round(s4.host.health)===82);
    const s5=freshState(31338); s5.host.armor=ARMOR_FLOOR; s5.host.health=90; s5.storm={t:0.05,level:1};
    tick(s5,0.1);
    ok('r4 storm capped at 3d post-DR surplus (10 HP)', Math.round(s5.host.health)===90-10);
    ok('armor never below floor', s5.host.armor>=ARMOR_FLOOR);
    // NG scaling: base 40+8ng, threat +20%/ng, yields +30%/ng
    const ngS=freshState(5,2); ngS.host.armor=60;
    ok('r4 NG2 storm base uses 40+16, cap from NG-scaled surplus seed (post-DR)', stormDamage(ngS,2)===Math.min(Math.round(1.5*Math.max(6,56-60)), Math.floor(3*12.8*Math.pow(1.34,2)/3.75)));
    ok('r2 threatMul NG2 = 1.4', Math.abs(threatMul(ngS)-1.4)<1e-9);
    ok('r4 yieldMul NG2 = 1.34^2 (compounding)', Math.abs(yieldMul(ngS)-Math.pow(1.34,2))<1e-9);
    // Lv1 8 dmg at seed surplus 12.8, priced at post-DR heal cost 3.75 food/HP
    const sD=freshState(6); sD.host.armor=60;
    const d1=stormDamage(sD,1);
    ok('r3 Lv1 dmg 8', d1===8);
    ok('r4 Lv1 ≈2.34 post-DR days at seed surplus', Math.abs(d1*3.75/12.8-2.34)<0.2);
    // first storm not before day 4: maybeEvent gate (day 1-3 storm biome, many rolls → no storm)
    const sE=freshState(7); sE.biomeIdx=4; sE.day=2; sE.dayT=DAY_SECONDS-0.05;
    for(let i=0;i<40;i++){ sE.dayT=DAY_SECONDS-0.05; tick(sE,0.1); sE.day=2; sE.biomeDay=0; sE.event=null; sE.paused=false; }
    ok('r2 no storm before day 4', !sE.storm && !sE.bigStormWarn);
    // barnacle regrow +2 armor/day
    const sF=freshState(8); sF.host.armor=40; sF.dayT=DAY_SECONDS-0.05; tick(sF,0.1);
    ok('r2 barnacle +2 armor/day', Math.round(sF.host.armor)===42);
    // feed diminishing: 3 full (+15) then +8; growth locked <50%
    const sG=freshState(9); sG.res.ration=100; sG.host.health=90; sG.host.growth=0; sG.host.armor=50; // ≤55: no overgrowth penalty
    feedLeviathan(sG); feedLeviathan(sG); feedLeviathan(sG);
    const gAfter3=sG.host.growth; feedLeviathan(sG);
    ok('r2 feed diminishing 15,15,15,8', gAfter3===45 && sG.host.growth===53);
    const sH=freshState(10); sH.res.ration=100; sH.host.health=40; sH.host.growth=100; // 40% <50%
    feedLeviathan(sH);
    ok('r2 growth locked <50% HP', sH.host.growth===100 && Math.round(sH.host.health)===55);
    // skiff cargo choice: save 2/5, rewarded doubles to 4, loss ≤25% stock
    const sI=freshState(11); sI.res.krill=1000; sI.res.kelp=0; sI.res.driedKrill=0; sI.res.ration=0;
    sI.skiff=makeSkiff(sI);
    toggleCrate(sI,0); toggleCrate(sI,1);
    ok('r2 crate save limit 2', toggleCrate(sI,2)===false && sI.skiff.saved.length===2);
    doubleSavedCrates(sI); toggleCrate(sI,2); toggleCrate(sI,3);
    ok('r2 rewarded doubles saved crates', sI.skiff.saved.length===4);
    const sJ=freshState(12); sJ.res.krill=1000; sJ.res.kelp=0; sJ.res.driedKrill=0; sJ.res.ration=0;
    sJ.skiff=makeSkiff(sJ); sJ.skiff.t=0.05; tick(sJ,0.1);
    ok('r2 skiff loss capped ≤25% stock', sJ.res.krill>=750);
    // scare off: 25 food, 60% (seeded rng)
    const sK=freshState(13); sK.res.ration=20; sK.skiff=makeSkiff(sK);
    ok('r2 scare success at rng<0.6', scareSkiff(sK,()=>0.5)===true && sK.skiff===null);
    const sL=freshState(14); sL.res.ration=20; sL.skiff=makeSkiff(sL);
    scareSkiff(sL,()=>0.9);
    ok('r2 scare fail keeps skiff', !!sL.skiff && sL.skiff.scared===true);
    // epitaph + grief ripple
    const sM=freshState(15); const victim=sM.colonists[0]; const mate=sM.colonists.find(c=>c.job===victim.job&&c.id!==victim.id);
    killColonist(sM, victim, 'test');
    ok('r2 epitaph card set', !!sM.epitaph && sM.epitaph.name===victim.name && sM.epitaph.t===1.5);
    ok('r2 grief ripple −15% 1 day', !mate || mate.griefDay===sM.day+1);
    // regen +2/day
    const s6=freshState(4242); s6.host.health=50; s6.dayT=DAY_SECONDS-0.05; tick(s6,0.1);
    ok('host regen +2/day', Math.round(s6.host.health)===50+HOST_REGEN);
    // NG+ scaling
    const ng1=freshState(1,1);
    ok('NG+ hostMax 130', hostMax(ng1)===130 && ng1.host.armor===75);
    // score formula
    const s7=freshState(77); s7.visited=[0,1,2]; s7.host.health=50; s7.day=10;
    ok('score = biomes*1000+HP*10+day', scoreOf(s7)===3*1000+500+10);
    // unlock gating: only first 3 at start
    const s8=freshState(88);
    ok('first 3 buildings unlocked', unlocked(s8,'tent')&&unlocked(s8,'rack')&&unlocked(s8,'trough'));
    ok('galley locked day 1', !unlocked(s8,'galley') && tryBuild(s8,0,'galley')===false);
    // skiff steal flat 150 + 15%, capped ≤25% stock (MiMo r2)
    const s9=freshState(99); s9.res.krill=1000; s9.res.kelp=0; s9.res.driedKrill=0; s9.res.ration=0; s9.skiff=makeSkiff(s9); s9.skiff.t=0.05;
    tick(s9,0.1);
    ok('skiff steals 150+15% capped at 25%', Math.abs(s9.res.krill-(1000-250))<2);
    // parasite fail kills lowest-skill colonist
    const s10=freshState(111); s10.colonists[0].skill=3; s10.colonists[1].skill=1; s10.parasite={t:0.05};
    const before=s10.colonists.length; tick(s10,0.1);
    ok('parasite fail kills lowest skill', s10.colonists.length===before-1 && !s10.colonists.find(c=>c.id===1));
    // chest claim + double
    const s11=freshState(121); s11.chest={krill:10,kelp:5,doubled:false}; const k0=s11.res.krill;
    claimChest(s11,true);
    ok('chest double claim', s11.res.krill===k0+20 && s11.chest===null);
    // revive once per day
    const s12=freshState(131); s12.lastDead={name:'Test',job:'Cook',trait:0,skill:2};
    ok('revive works once', reviveColonist(s12)===true && reviveColonist(s12)===false);
    // paid steering lands on a previewed biome
    const s13=freshState(141); s13.nextBiomes=[1,2]; s13.res.ration=20;
    const landed=steerTo(s13,1,true);
    ok('steer lands on previewed biome', landed===1||landed===2);
    // --- MiMo round 3 ---
    // cap = 3 × current surplus ÷ 3.75 (post-DR heal cost, MiMo final): NG2 surplus 24.9 → cap 19
    const sR3=freshState(2026,2); sR3.host.armor=45; sR3.surplusPerDay=24.9;
    ok('r4 cap post-DR scales with surplus (NG2 Lv3 capped 19)', stormDamage(sR3,3)===19);
    const sR3b=freshState(2027,2); sR3b.host.armor=12; sR3b.surplusPerDay=24.9;
    ok('r4 cap binds at armor floor (19)', stormDamage(sR3b,3)===19);
    // MiMo final: worst-case storm (armor floor + Lv3) ≤ 3 post-DR days at any surplus/NG
    let worstOk=true;
    for(const ng of [0,1,2]) for(const surplus of [8,12.8,17,25,30,45]){
      const sW=freshState(1,ng); sW.host.armor=ARMOR_FLOOR; sW.surplusPerDay=surplus;
      if(stormDamage(sW,3)*3.75/surplus>3.001) worstOk=false;
    }
    ok('r4 worst-case storm ≤3 post-DR days', worstOk);
    // MiMo final: barnacle harvest scrapes −2% armor (proportional) — armor falls while harvesting
    const sSc=freshState(55); sSc.host.armor=60;
    for(let i=0;i<100;i++) tick(sSc,0.1);
    ok('r4 barnacle scrape −2% armor', sSc.host.armor<60 && sSc.host.armor>59);
    // level distribution NG2 = 30/45/25 (seeded rng, 4000 rolls, ±4%)
    let sd=987654321; const rng=()=>{ sd=(sd*1103515245+12345)%2147483648; return sd/2147483648; };
    const counts=[0,0,0]; for(let i=0;i<4000;i++) counts[rollStormLevel(sR3,rng)-1]++;
    ok('r3 NG2 level dist ≈30/45/25', Math.abs(counts[0]/40-30)<4 && Math.abs(counts[1]/40-45)<4 && Math.abs(counts[2]/40-25)<4);
    // overgrowth penalty: armor >55 → growth ×0.9
    const sOv=freshState(31); sOv.res.ration=100; sOv.host.health=90; sOv.host.armor=60; sOv.host.growth=0;
    feedLeviathan(sOv);
    ok('r3 overgrowth penalty (armor 60 → growth 13.5)', Math.abs(sOv.host.growth-13.5)<1e-9);
    const sOv2=freshState(32); sOv2.res.ration=100; sOv2.host.health=90; sOv2.host.armor=50; sOv2.host.growth=0;
    feedLeviathan(sOv2);
    ok('r3 no penalty at armor 50 (growth 15)', sOv2.host.growth===15);
    // economy instrumentation counters
    ok('r3 feedFood tracked', (sOv.stats.feedFood||0)===30);
    ok('r3 stats counters exist', sOv.stats.growthLockDays===0 && sOv.stats.skiffFood===0);
    // NG+ ceremony overlay present in DOM
    ok('r3 ceremony overlay exists', typeof document!=='undefined' && !!document.getElementById('ceremony'));
  }catch(e){ out.push({name:'exception: '+e.message, pass:false}); }
  const pass=out.filter(x=>x.pass).length;
  console.log(`[selftest] ${pass}/${out.length} pass`, out);
  return {pass, total:out.length, out};
}
