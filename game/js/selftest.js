// selftest.js — runSelfTests(): invariant checks over sim + save round-trip.
import {freshState, DAY_SECONDS, ARMOR_FLOOR, HOST_REGEN, hostMax, scoreOf, unlocked} from './state.js';
import {tick, tryBuild, assignStaff, foodTotal, tryUpgrade, goalProgress, nextHint, applyLaw, steerTo, claimChest, reviveColonist} from './sim.js';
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
    // storm formula: dmg=max(6,40-armor), armor floor 12
    const s4=freshState(31337); s4.host.armor=60; s4.host.health=90; s4.storm={t:0.05,level:1};
    tick(s4,0.1);
    ok('storm Lv1 dmg=6 at armor 60', Math.round(s4.host.health)===84);
    const s5=freshState(31338); s5.host.armor=ARMOR_FLOOR; s5.host.health=90; s5.storm={t:0.05,level:1};
    tick(s5,0.1);
    ok('storm Lv1 dmg=28 at armor floor 12', Math.round(s5.host.health)===62);
    ok('armor never below floor', s5.host.armor>=ARMOR_FLOOR);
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
    // skiff steal flat 150 + 15%
    const s9=freshState(99); s9.res.krill=1000; s9.res.kelp=0; s9.res.driedKrill=0; s9.res.ration=0; s9.skiff={t:0.05};
    tick(s9,0.1);
    ok('skiff steals 150+15% of stock', Math.abs(s9.res.krill-(1000-300))<2);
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
  }catch(e){ out.push({name:'exception: '+e.message, pass:false}); }
  const pass=out.filter(x=>x.pass).length;
  console.log(`[selftest] ${pass}/${out.length} pass`, out);
  return {pass, total:out.length, out};
}
