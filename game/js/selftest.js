// selftest.js — runSelfTests(): invariant checks over sim + save round-trip.
import {freshState} from './state.js';
import {tick, tryBuild, assignStaff, foodTotal, tryUpgrade, goalProgress, nextHint, applyLaw} from './sim.js';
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
  }catch(e){ out.push({name:'exception: '+e.message, pass:false}); }
  const pass=out.filter(x=>x.pass).length;
  console.log(`[selftest] ${pass}/${out.length} pass`, out);
  return {pass, total:out.length, out};
}
