// sim.js — simulation tick for Leviathan's Wake (separate from render).
import {BIOMES, BUILDINGS, RECIPES, DAY_SECONDS, BIOME_DAYS, GROWTH_PER_ZONE, NAMES, TRAITS, LAWS, FINAL_SEA, HOST_REGEN, ARMOR_FLOOR, STORM_TELEGRAPH, PARASITE_TELEGRAPH, hostMax, scoreOf, unlocked, threatMul, yieldMul, healthFrac, FIRST_STORM_DAY, STORM_CAP_DAYS, HEAL_FOOD_PER_HP_DR, stormLevelDist, OVERGROWTH_ARMOR, FEED_FULL_PER_DAY, FEED_HEAL, FEED_HEAL_DIM, SCARE_COST, SCARE_CHANCE, SKIFF_CRATES, SKIFF_SAVE_BASE} from './state.js';
import {stripEmoji} from './icons.js';
export {scoreOf};

export function biome(s){ return BIOMES[s.biomeIdx]; }
export function foodTotal(s){ return s.res.ration*2 + s.res.driedKrill; }
export function housing(s){ return 4 + s.plots.filter(p=>p.building==='tent').length*2; }
export function guards(s){ return s.colonists.filter(c=>c.job==='Guard').length + s.plots.filter(p=>p.building==='tower'&&p.staff.length).length; }
export function warmthCover(s){ return 40 + s.plots.filter(p=>p.building==='brazier').length*15 + s.plots.filter(p=>p.building==='tent').length*5; }
export function log(s,msg){ s.feed.unshift(`Day ${s.day}: ${msg}`); if(s.feed.length>8) s.feed.pop(); }
export function fx(s,kind,text,plotIdx){ (s.fx=s.fx||[]).push({kind,text,plotIdx,t:0}); if(s.fx.length>24) s.fx.shift(); }
export function hasLaw(s,id){ return (s.laws||[]).includes(id); }
export function traitOf(c){ return TRAITS[c.trait||0]; }
export function effOf(c,job){ const tr=traitOf(c); let m=(tr.job===job)?tr.mul:1; return m*(1+((c.skill||1)-1)*0.25); }
// MiMo r2: job speed — grief ripple −15% for 1 day; host <25% HP → −20% (forced-drift strain)
export function speedMul(s,c){
  let m=1;
  if(c && (c.griefDay||0)>=s.day) m*=0.85;
  if(healthFrac(s)<0.25) m*=0.8;
  return m;
}
// MiMo r2 threat model: dmg = mult(1/1.5/2) × max(6, 40 + 8×ng − armor), Lv1 floored to 7 (target 7–8).
// MiMo r3: cap = STORM_CAP_DAYS × CURRENT surplus (EMA recalculated at every day end) — never a
// flat number; the EMA seed scales with NG yields (see freshState).
// MiMo final: cap priced at POST-DR heal cost (3.75 food/HP at steady-state diminishing feed,
// 30 food -> +8 HP): cap = 3 × surplus ÷ 3.75, so even the worst storm (armor floor + Lv3)
// costs ≤ 3 days of surplus to heal back at post-DR rates.
export function stormDamage(s, level){
  const mult=[1,1.5,2][(level||1)-1]||1;
  const base=Math.max(6, 40 + 8*(s.ng||0) - Math.round(s.host.armor));
  let dmg=Math.round(mult*base);
  if((level||1)===1) dmg=Math.max(8,dmg); // MiMo r3: floor 8 (was 7) — real surplus runs 16.5/day (NG0), keeps Lv1 ≈0.5 day of surplus
  const surplus=Math.max(4, s.surplusPerDay||12.8*yieldMul(s));
  const cap=Math.floor(STORM_CAP_DAYS*surplus/HEAL_FOOD_PER_HP_DR);
  return Math.min(dmg, cap);
}
// MiMo r3: storm level rolled from the NG-weighted distribution (NG2+: 30/45/25).
export function rollStormLevel(s, rng=Math.random){
  const d=stormLevelDist(s.ng||0), r=rng();
  return r<d[0]?1 : r<d[0]+d[1]?2 : 3;
}
export function surplusPerDay(s){ return s.surplusPerDay||12.8; }
const LAST_WORDS=['"Feed the beast. It remembers kindness."','"The sea was calm at the end."','"Tell the crew: keep the racks full."','"I heard the Leviathan sing once."','"Hold fast. The Wake goes on."','"Salt and stars — that was enough."'];
export function killColonist(s, victim, cause){
  s.lastDead={name:victim.name,job:victim.job,trait:victim.trait,skill:victim.skill||1};
  s.epitaph={name:victim.name, job:victim.job, cause, words:LAST_WORDS[(victim.id||0)%LAST_WORDS.length], t:1.5};
  s.plots.forEach(p=>p.staff=p.staff.filter(id=>id!==victim.id));
  s.colonists=s.colonists.filter(c=>c.id!==victim.id);
  // grief ripple: same-job crew works −15% for 1 day
  for(const c of s.colonists) if(c.job===victim.job) c.griefDay=s.day+1;
  log(s,`✝ ${victim.name} died (${cause}). The ${victim.job} crew grieves (−15% speed, 1 day).`);
  if(s.colonists.length===0){ s.over=true; log(s,'The colony is gone. The Leviathan swims on alone.'); }
}
function gainXp(c,amt){ c.xp=(c.xp||0)+amt; if(c.xp>=60&&(c.skill||1)<3){ c.xp=0; c.skill=(c.skill||1)+1; } }

function pay(s,cost){ for(const k in cost) if((s.res[k]||0)<cost[k]) return false; for(const k in cost) s.res[k]-=cost[k]; return true; }
export function canAfford(s,cost){ for(const k in cost) if((s.res[k]||0)<cost[k]) return false; return true; }

export function tryBuild(s,plotIdx,type){
  const p=s.plots[plotIdx]; if(!p||!p.unlocked||p.building) return false;
  if(!unlocked(s,type)) return false;
  const b=BUILDINGS[type]; if(!canAfford(s,b.cost)) return false;
  pay(s,b.cost); p.building=type; p.progress=0; p.level=1;
  log(s,`Built ${b.name}.`); fx(s,'build',stripEmoji(b.icon+' built'),plotIdx); return true;
}
export function upgradeCost(type){ const c={}; for(const k in BUILDINGS[type].cost) c[k]=Math.ceil(BUILDINGS[type].cost[k]*1.5); return c; }
export function tryUpgrade(s,plotIdx){
  const p=s.plots[plotIdx]; if(!p||!p.building||(p.level||1)>=2) return false;
  const c=upgradeCost(p.building); if(!canAfford(s,c)) return false;
  pay(s,c); p.level=2; log(s,`⬆ ${BUILDINGS[p.building].name} upgraded to Lv2 (60% faster).`); fx(s,'build','⬆ Lv2',plotIdx); return true;
}
export function demolish(s,plotIdx){
  const p=s.plots[plotIdx]; if(!p||!p.building) return;
  p.staff.forEach(id=>{const c=s.colonists.find(x=>x.id===id); if(c) c.task='idle';});
  log(s,`Demolished ${BUILDINGS[p.building].name}.`); p.building=null; p.staff=[];
}
export function assignStaff(s,plotIdx,delta){
  const p=s.plots[plotIdx]; if(!p||!p.building) return;
  const max=BUILDINGS[p.building].staff;
  if(delta>0 && p.staff.length<max){
    const free=s.colonists.find(c=>c.task==='idle'||c.task==='harvest');
    if(free){ free.task='work'; free.plot=plotIdx; p.staff.push(free.id); }
  } else if(delta<0 && p.staff.length){
    const id=p.staff.pop(); const c=s.colonists.find(x=>x.id===id); if(c){c.task='idle';c.plot=null;}
  }
}
export function setJob(s,id,job){ const c=s.colonists.find(x=>x.id===id); if(c) c.job=job; }

export function feedLeviathan(s){
  // consume 30 food value: rations first (worth 2), then dried krill
  if(foodTotal(s)<30){ log(s,'🐋 Not enough dried food to feed — needs 30 (dry krill on a Drying Rack first).'); return false; }
  let need=30;
  const useR=Math.min(s.res.ration, Math.ceil(need/2)); s.res.ration-=useR; need-=useR*2;
  if(need>0){ const useD=Math.min(s.res.driedKrill,need); s.res.driedKrill-=useD; need-=useD; }
  if(need>0) return false;
  // MiMo r2 diminishing returns: first 3 feeds/day heal +15, then +8
  s.feedsToday=(s.feedsToday||0)+1;
  const heal=s.feedsToday<=FEED_FULL_PER_DAY?FEED_HEAL:FEED_HEAL_DIM;
  s._foodEatenToday=(s._foodEatenToday||0)+30;
  s.stats.feedFood=(s.stats.feedFood||0)+30; // MiMo r3 economy instrumentation
  const fracBefore=healthFrac(s);
  s.host.health=Math.min(hostMax(s),s.host.health+heal);
  s.stats.feeds=(s.stats.feeds||0)+1; fx(s,'feed',`🐋 +${heal} health`);
  // MiMo r2: host <50% HP (before this feed) → growth zones locked (no growth progress)
  if(fracBefore<0.5){
    log(s,'🔒 Growth locked — host below 50% health. Feed it back up first.');
  } else {
    // MiMo r3 overgrowth penalty: camping armor >55 slows growth 10% (barnacle must be harvested)
    s.host.growth+=heal*(s.host.armor>OVERGROWTH_ARMOR?0.9:1);
    if(s.host.growth>=GROWTH_PER_ZONE){
      s.host.growth-=GROWTH_PER_ZONE;
      const locked=s.plots.find(p=>!p.unlocked);
      if(locked){ locked.unlocked=true; log(s,'🌱 The Leviathan grew a new growth zone!'); }
    }
  }
  return true;
}

export function tick(s, dt){
  if(s.paused||s.over) return;
  const gdt = dt * s.speed;             // game seconds
  s.dayT += gdt; s.playT=(s.playT||0)+dt;
  const b = biome(s);
  const toolsMul = s.res.tools>0 ? 2.5 : 1;
  const ngMul = yieldMul(s);            // NG+ yields +30%/level (MiMo r2, was +50%)

  // --- harvesting ---
  for(const kind of ['krill','kelp','barnacle']){
    const n=s.harvestAssign[kind]||0; if(!n) continue;
    const node=s.nodes[kind];
    let hMul = toolsMul * ngMul * (hasLaw(s,'openNets')?1.25:1) * (hasLaw(s,'closedNets')?0.9:1) * (kind==='barnacle'&&hasLaw(s,'shellTax')?0.7:1) * (s.schoolT>0&&kind==='krill'?1.8:1);
    const crew=s.colonists.filter(c=>c.job==='Harvester');
    if(crew.length) hMul *= crew.reduce((a,c)=>a+effOf(c,'Harvester')*speedMul(s,c),0)/crew.length;
    const rate = n * 0.06 * (b.yields[kind]||1) * hMul * gdt;
    if(node.bio>1){
      const got=Math.min(rate,node.bio);
      node.bio-=got; s.res[kind]+=got; s.stats.harvested+=got;
      if(kind==='barnacle') s.host.armor=Math.max(ARMOR_FLOOR,s.host.armor-got*s.host.armor*0.02); // MiMo final: barnacle harvest −2% armor (proportional scrape — camping max armor no longer holds; floor 12)
    } else {
      s.host.health=Math.max(0,s.host.health-gdt*0.15); // overharvest hurts the host
      if(!s._ohWarn||s.day>s._ohWarn){ s._ohWarn=s.day; log(s,`⚠️ ${kind} depleted — overharvesting wounds the Leviathan!`); }
    }
    // MiMo r3: node regen scales with NG yields too (else bio cap eats the whole NG+ bonus)
    node.bio=Math.min(100,node.bio+gdt*0.25*(b.yields[kind]||1)*ngMul);
  }
  // MiMo r2: barnacle regrows +2 armor/day (applied at day end; Closed Nets 3×)
  s.host.armor=Math.max(ARMOR_FLOOR,s.host.armor);
  if(s.schoolT>0) s.schoolT-=gdt;

  // --- production ---
  for(const p of s.plots){
    if(!p.building||!p.staff.length) continue;
    const r=RECIPES[p.building]; if(!r) continue;
    if(r.needsBiome && b.id!==r.needsBiome) continue;
    const staffEff = p.staff.reduce((a,id)=>{ const c=s.colonists.find(x=>x.id===id); return a+(c?effOf(c, c.job)*speedMul(s,c):1); },0)/Math.max(1,p.staff.length);
    // MiMo r3: NG+ yield bonus also speeds production (processed food was the NG+ bottleneck)
    p.progress += gdt * (s.res.tools>0?1.4:1) * ((p.level||1)===2?1.6:1) * staffEff * (hasLaw(s,'fullBellies')?1.2:1) * ngMul;
    if(p.progress>=r.cycle){
      p.progress=0;
      if(canAfford(s,r.in)){ pay(s,r.in); for(const k in r.out){s.res[k]+=r.out[k]; s.stats.produced+=r.out[k]; fx(s,'prod','+'+r.out[k]+' '+k, s.plots.indexOf(p));}
        p.staff.forEach(id=>{ const c=s.colonists.find(x=>x.id===id); if(c) gainXp(c,4); }); }
    }
  }

  // --- trough feeding ---
  const trough=s.plots.find(p=>p.building==='trough'&&p.staff.length);
  if(trough){ trough._t=(trough._t||0)+gdt; if(trough._t>20){ trough._t=0; if(foodTotal(s)>=30 && s.host.health<hostMax(s)-5) feedLeviathan(s); } }

  // --- water ---
  const cisterns=s.plots.filter(p=>p.building==='cistern').length;
  s.res.water=Math.min(200, s.res.water + cisterns*gdt*0.05 + (b.hazard==='storm'?gdt*0.1:0));

  // --- colonist needs (per game second, scaled) ---
  const warm=warmthCover(s);
  const eatMul=(hasLaw(s,'fullBellies')?1.25:1)*(hasLaw(s,'thinRations')?0.7:1);
  for(const c of s.colonists){
    const hardy=traitOf(c).name==='Hardy'?0.7:1;
    c.food-=gdt*0.045*eatMul*hardy; c.water-=gdt*0.05*hardy; c.rest-=gdt*0.03*hardy;
    c.warmth += ((warm>=60?gdt*0.4:-gdt*0.3));
    c.warmth=Math.max(0,Math.min(100,c.warmth));
    if(c.food<25 && foodTotal(s)>0){ if(s.res.ration>0){s.res.ration--;c.food+=55;s._foodEatenToday=(s._foodEatenToday||0)+2;} else if(s.res.driedKrill>0){s.res.driedKrill--;c.food+=35;s._foodEatenToday=(s._foodEatenToday||0)+1;} }
    if(c.water<25 && s.res.water>0){ s.res.water--; c.water+=50; }
    if(c.rest<20) c.rest=Math.min(100,c.rest+gdt*2);
    c.food=Math.max(0,Math.min(100,c.food)); c.water=Math.max(0,Math.min(100,c.water));
    c.mood=Math.max(0,Math.min(100,Math.round((c.food+c.water+c.warmth+c.rest)/4)+(traitOf(c).name==='Cheerful'?15:0)+(hasLaw(s,'thinRations')?-10:0)));
    if(c.food<=0||c.water<=0) c.sick=Math.min(100,c.sick+gdt*0.8); else c.sick=Math.max(0,c.sick-gdt*0.5);
  }
  // deaths (foreseeable: sick 100) — epitaph card + grief ripple (MiMo r2)
  const dead=s.colonists.filter(c=>c.sick>=100);
  for(const c of dead) killColonist(s, c, c.food<=0?'starved':'dehydrated');

  // --- parasite: 20s telegraph, then latch; fail = lowest-skill colonist dies ---
  if(s.parasiteWarn){
    s.parasiteWarn.t-=gdt;
    const tender=s.colonists.find(c=>c.job==='Tender');
    if(tender){ s.parasiteWarn=null; s.stats.parasites++; log(s,'🪱 Tender scared the parasite off before it latched!'); }
    else if(s.parasiteWarn.t<=0){ s.parasiteWarn=null; s.parasite={t:60}; log(s,'🪱 A parasite latched on! Assign a Tender within 60s!'); }
  }
  if(s.parasite){
    s.parasite.t-=gdt;
    const tender=s.colonists.find(c=>c.job==='Tender');
    if(tender && s.parasite.t<55){ s.parasite=null; s.stats.parasites++; log(s,'🪱 Parasite removed by a Tender.'); }
    else if(s.parasite.t<=0){
      s.parasite=null;
      if(s.colonists.length){
        const victim=[...s.colonists].sort((a,b2)=>(a.skill||1)-(b2.skill||1))[0];
        killColonist(s, victim, 'taken by the parasite (lowest skill)');
      }
    }
  }

  // --- storm: 20s telegraph (clouds + crescendo), then impact (shake + vignette + roar) ---
  if(s.storm){
    s.storm.t-=gdt;
    if(s.storm.t<=0){
      const lvl=s.storm.level||1;
      const dmg=stormDamage(s,lvl);
      s.host.health=Math.max(0,s.host.health-dmg); s.stats.storms++; s.lastStormDay=s.day;
      s.storm=null; s.shakeT=0.6; s.survivedT=2.2;
      log(s,`⛈️ Storm Lv${lvl} hits! Host takes ${dmg} damage (mult × max(6, 40 + 8×NG − armor ${Math.round(s.host.armor)}), capped ≤3 days surplus). SURVIVED!`);
      fx(s,'storm','⛈️ SURVIVED!');
    }
  }
  if(s.shakeT>0) s.shakeT-=dt;
  if(s.survivedT>0) s.survivedT-=dt;
  if(s.chapter){ s.chapter.t-=dt; if(s.chapter.t<=0) s.chapter=null; }
  if(s.epitaph){ s.epitaph.t-=dt; if(s.epitaph.t<=0) s.epitaph=null; }

  // --- rival skiff: 15s cargo-choice telegraph (MiMo r2) ---
  if(s.skiff){
    s.skiff.t-=gdt;
    if(s.skiff.t<=0){
      const sk=s.skiff; s.skiff=null;
      if(guards(s)>=2){ log(s,'🏴‍☠️ Rival skiff driven off by your guards.'); }
      else {
        const stockKeys=['krill','kelp','driedKrill','ration'];
        const stock=stockKeys.reduce((a,k)=>a+s.res[k],0);
        const saved=new Set(sk.saved||[]);
        const unsavedFrac=(SKIFF_CRATES-saved.size)/SKIFF_CRATES;
        // steal: 150 flat + 15% (×NG threat), only from unsaved crates, total loss capped ≤25% of stock
        let steal=Math.min(stock*unsavedFrac, (150 + stock*0.15)*threatMul(s));
        steal=Math.min(steal, stock*0.25);
        let taken=0;
        for(const k of stockKeys){ if(stock<=0) break; const take=Math.min(s.res[k]*unsavedFrac, steal*(s.res[k]/stock)); s.res[k]-=take; taken+=take; }
        s.stats.skiffs++; s.stats.skiffFood=(s.stats.skiffFood||0)+Math.round(taken); // MiMo r3 instrumentation
        log(s,`🏴‍☠️ Skiff looted ${Math.round(taken)} goods from ${SKIFF_CRATES-saved.size} unsaved crates (saved ${saved.size}/${SKIFF_CRATES}, loss capped ≤25% stock)!`);
      }
    }
  }
  if(s.host.health<=0 && !s.over){
    // soft reset: the Leviathan dives
    s.host.health=45; s.host.growth=0;
    s.plots.forEach((p,i)=>{ if(i>=8){p.unlocked=false; if(p.building){p.staff.forEach(id=>{const c=s.colonists.find(x=>x.id===id); if(c)c.task='idle';}); p.building=null; p.staff=[];}} });
    for(const k in s.res) s.res[k]=Math.floor(s.res[k]*0.5);
    log(s,'🌊 The Leviathan DIVES! Growth zones lost, half the stores washed away.');
    s.stats.dives=(s.stats.dives||0)+1;
  }

  if(!s.goal) checkGoal(s);
  // --- fx ageing ---
  if(s.fx){ for(const f of s.fx) f.t+=dt; s.fx=s.fx.filter(f=>f.t<1.6); }

  // --- day / biome progression ---
  if(s.dayT>=DAY_SECONDS){
    s.dayT=0; s.day++; s.biomeDay++;
    // MiMo r2: measure food surplus/day (net food change + food consumed) for the storm cap
    const netFood=(foodTotal(s)-(s._foodAtDayStart||0))+(s._foodEatenToday||0);
    if(netFood>0) s.surplusPerDay=(s.surplusPerDay||12.8)*0.5+netFood*0.5;
    s._foodAtDayStart=foodTotal(s); s._foodEatenToday=0; s.feedsToday=0;
    if(healthFrac(s)<0.5) s.stats.growthLockDays=(s.stats.growthLockDays||0)+1; // MiMo r3 instrumentation
    // MiMo r2: barnacle regrows +2 armor/day (Closed Nets 3×)
    s.host.armor=Math.min(100, s.host.armor + 2*(hasLaw(s,'closedNets')?3:1));
    s.host.health=Math.min(hostMax(s), s.host.health+HOST_REGEN); // +2/day regen
    // MiMo r2: host <25% HP → forced drift (beast veers to a random biome, no choice)
    if(healthFrac(s)<0.25 && s.forcedDriftDay!==s.day && !s.event){
      s.forcedDriftDay=s.day;
      const others=BIOMES.map((_,i)=>i).filter(i=>i!==s.biomeIdx);
      const dest=others[Math.floor(Math.random()*others.length)];
      log(s,`🌊 Host below 25% health — FORCED DRIFT to ${BIOMES[dest].name}! Crew works −20% until it recovers.`);
      steerTo(s, dest, false);
    }
    if(hasLaw(s,'openNets')) s.host.health=Math.max(0,s.host.health-4);
    if(hasLaw(s,'shellTax')) s.res.shellPlate+=2;
    if(hasLaw(s,'feastDay') && s.day%4===0 && foodTotal(s)>=15){ let need=15; const u=Math.min(s.res.ration,8); s.res.ration-=u; need-=u*2; if(need>0) s.res.driedKrill=Math.max(0,s.res.driedKrill-need); s.host.health=Math.min(hostMax(s),s.host.health+10); log(s,'🎉 Feast Day! The Leviathan is content.'); }
    checkGoal(s);
    // new colonist if housed + fed
    if(s.colonists.length<housing(s) && foodTotal(s)>20 && s.day%3===0){
      const name=NAMES[s.nextId%NAMES.length];
      s.colonists.push({id:s.nextId++,name,job:'Harvester',x:0.5,y:0,tx:0.5,food:80,water:80,warmth:70,rest:80,mood:70,sick:0,task:'idle',carry:null});
      log(s,`👋 ${name} washed aboard and joined the colony.`);
    }
    if(s.biomeDay>=BIOME_DAYS){
      // biome chest: reward for surviving the leg (double via hook)
      const chest={krill:20+((s.day*7)%15), kelp:12, shellPlate:2};
      s.chest={...chest, doubled:false};
      s.summary={from:b.name, health:Math.round(s.host.health), pop:s.colonists.length, day:s.day, chest};
      s.event={type:'steer'};
      s.paused=true;
      if(!s.won && (s.visited||[]).length>=BIOMES.length){ s.won=true; log(s,`🏆 You reached ${FINAL_SEA}! The migration is complete — sail on for glory.`); }
    } else {
      maybeEvent(s,b);
    }
  }
}

const GOALS=[
  {id:'prod5', text:'Produce 5 goods today', metric:s=>s.stats.produced, need:5, reward:'+20 krill'},
  {id:'harv30', text:'Harvest 30 resources today', metric:s=>s.stats.harvested, need:30, reward:'+10 host health'},
  {id:'feed1', text:'Feed the Leviathan once', metric:s=>s.stats.feeds||0, need:1, reward:'+15 kelp'},
  {id:'build1', text:'Build or upgrade 1 building', metric:s=>s.stats.builds||0, need:1, reward:'+10 thatch'},
];
function checkGoal(s){
  if(s.goal && s.goalDay<s.day){
    const g=GOALS.find(x=>x.id===s.goal.id);
    if(g && g.metric(s)-s.goal.base>=g.need){
      if(g.id==='prod5') s.res.krill+=20; else if(g.id==='harv30') s.host.health=Math.min(hostMax(s),s.host.health+10);
      else if(g.id==='feed1') s.res.kelp+=15; else if(g.id==='build1') s.res.thatch+=10;
      log(s,`🎯 Daily goal done: ${g.text} (${g.reward})`); fx(s,'goal','🎯 GOAL!');
    }
    s.goal=null;
  }
  if(!s.goal){ const g=GOALS[s.day%GOALS.length]; s.goal={id:g.id,text:g.text,need:g.need,base:g.metric(s),reward:g.reward}; s.goalDay=s.day; }
}
export function goalProgress(s){ if(!s.goal) return null; const g=GOALS.find(x=>x.id===s.goal.id); return g?{text:g.text,have:Math.floor(g.metric(s)-s.goal.base),need:g.need,reward:g.reward}:null; }

function maybeEvent(s,b){
  const r=Math.random();
  const tm=threatMul(s); // NG+ threat +20%/level (MiMo r2)
  if(r<0.16 && !(s.schoolT>0)){ s.schoolT=25; s.nodes.krill.bio=Math.min(100,s.nodes.krill.bio+40); log(s,'🐟 A fish school passes! Krill harvest ×1.8 for 25s.'); return; }
  if(r<0.26){ s.res.shellPlate+=3; s.res.rope+=2; log(s,'🚢 Salvaged a shipwreck: +3 Shell Plate, +2 Rope.'); return; }
  // MiMo r2: first storm only from day 4; ≥1 full day between storms
  if(b.hazard==='storm' && s.day>=FIRST_STORM_DAY && !s.storm && s.day-(s.lastStormDay??-9)>=2){
    if(s.bigStormWarn){ s.bigStormWarn=0; s.storm={t:STORM_TELEGRAPH, level:3}; log(s,'🌪️ GREAT STORM (Lv3) approaching — 20s! Armor up!'); return; }
    if(r<0.36*tm){ s.bigStormWarn=1; log(s,'🌪️ A GREAT STORM is coming tomorrow — armor and Anchor Kits ready!'); return; }
    if(r<0.55*tm){ const level=b.id==='storm'?rollStormLevel(s):1; s.storm={t:STORM_TELEGRAPH, level}; log(s,`⛈️ Storm Lv${level} approaching — 20s!`); return; }
  }
  if(b.hazard==='parasite' && r<0.4*tm && !s.parasite && !s.parasiteWarn){
    s.parasiteWarn={t:PARASITE_TELEGRAPH}; log(s,'🪱 Something moves in the kelp… a parasite approaches (20s)! Assign a Tender!');
  } else if(b.hazard==='skiff' && r<0.4*tm && !s.skiff){
    s.skiff=makeSkiff(s); log(s,'🏴‍☠️ Rival skiff — 15s! Choose 2 crates to save, scare it off (25 food, 60%), or post guards!');
  }
}

// --- Skiff cargo choice (MiMo r2): stock split into 5 crates; player saves 2 (rewarded doubles to 4) ---
export function makeSkiff(s){
  const keys=['krill','kelp','driedKrill','ration'];
  const crates=[];
  for(let i=0;i<SKIFF_CRATES;i++){ const c={}; for(const k of keys) c[k]=Math.floor(s.res[k]/SKIFF_CRATES); crates.push(c); }
  return {t:15, crates, saved:[], saveLimit:SKIFF_SAVE_BASE, scared:false};
}
export function crateLabel(c){ return Object.entries(c).filter(([,v])=>v>0).map(([k,v])=>`${v} ${k}`).join(' · ')||'empty'; }
export function toggleCrate(s, idx){
  if(!s.skiff) return false;
  const saved=s.skiff.saved||(s.skiff.saved=[]);
  const i=saved.indexOf(idx);
  if(i>=0) saved.splice(i,1);
  else if(saved.length<(s.skiff.saveLimit||SKIFF_SAVE_BASE)) saved.push(idx);
  else { log(s,`Only ${s.skiff.saveLimit} crates can be saved — unmark one first.`); return false; }
  return true;
}
export function scareSkiff(s, rng=Math.random){
  if(!s.skiff || s.skiff.scared) return false;
  if(foodTotal(s)<SCARE_COST){ log(s,'Not enough food to scare the skiff off (25 food).'); return false; }
  let need=SCARE_COST; const u=Math.min(s.res.ration,Math.ceil(need/2)); s.res.ration-=u; need-=u*2;
  if(need>0) s.res.driedKrill=Math.max(0,s.res.driedKrill-need);
  s._foodEatenToday=(s._foodEatenToday||0)+SCARE_COST;
  s.skiff.scared=true;
  if(rng()<SCARE_CHANCE){ s.skiff=null; log(s,'📣 The crew scared the skiff off! (−25 food, 60% paid off)'); return true; }
  log(s,'📣 The skiff held course — the scare failed (60% chance). Choose crates to save!');
  return true;
}
export function doubleSavedCrates(s){ // rewarded: double the number of crates you may save
  if(!s.skiff) return false;
  s.skiff.saveLimit=Math.min(SKIFF_CRATES,(s.skiff.saveLimit||SKIFF_SAVE_BASE)*2);
  log(s,`💥 Depth Charge! You may now save ${s.skiff.saveLimit} crates.`);
  return true;
}
export function claimChest(s, doubled){
  if(!s.chest) return null;
  const mul=doubled?2:1; const got={};
  for(const k in s.chest){ if(k==='doubled') continue; const v=s.chest[k]*mul; s.res[k]=(s.res[k]||0)+v; got[k]=v; }
  s.chest=null;
  log(s,`🎁 Biome chest${doubled?' (×2!)':''}: ${Object.entries(got).map(([k,v])=>`+${v} ${k}`).join(', ')}.`);
  return got;
}
export function steerTo(s, idx, payFood){
  // Paid steering: 65% the beast follows your course, 35% it veers to the other previewed biome.
  let actual=idx;
  if(payFood){
    let need=20;
    const useR=Math.min(s.res.ration,Math.ceil(need/2)); s.res.ration-=useR; need-=useR*2;
    if(need>0) s.res.driedKrill=Math.max(0,s.res.driedKrill-need);
    const other=(s.nextBiomes||[]).find(i=>i!==idx);
    if(other!=null && Math.random()>=0.65){ actual=other; log(s,'🐋 The Leviathan veered off course (35%)!'); }
  }
  s.biomeIdx=actual; s.biomeDay=0; s.stats.biomes++;
  s.visited=s.visited||[0]; if(!s.visited.includes(actual)) s.visited.push(actual);
  const pool=LAWS.filter(l=>!(s.laws||[]).includes(l.id));
  if(pool.length>=2){ const i1=Math.floor(Math.random()*pool.length); let i2=Math.floor(Math.random()*pool.length); if(i2===i1) i2=(i2+1)%pool.length; s.lawChoice=[pool[i1],pool[i2]]; }
  const others=BIOMES.map((_,i)=>i).filter(i=>i!==actual);
  s.nextBiomes=[others[Math.floor(Math.random()*others.length)], others[Math.floor(Math.random()*others.length)]];
  if(s.nextBiomes[0]===s.nextBiomes[1]) s.nextBiomes[1]=(s.nextBiomes[1]+1)%BIOMES.length;
  s.event=null; s.paused=false;
  s.chapter={name:BIOMES[actual].name, t:1.5};
  log(s,`🧭 Entered ${BIOMES[actual].name}. ${BIOMES[actual].desc}`);
  return actual;
}
export function reviveColonist(s){
  if(!s.lastDead || s.reviveDay===s.day) return false;
  const d=s.lastDead; s.lastDead=null; s.reviveDay=s.day;
  s.colonists.push({id:s.nextId++,name:d.name,job:d.job,trait:d.trait,skill:d.skill,x:0.5,y:0,tx:0.5,food:60,water:60,warmth:70,rest:60,mood:60,sick:0,task:'idle',carry:null});
  log(s,`💚 ${d.name} was revived! (1/day)`);
  return true;
}

export function applyLaw(s,law){ s.laws=s.laws||[]; if(law && !s.laws.includes(law.id)){ s.laws.push(law.id); log(s,`📜 Law enacted: ${law.name}.`); } s.lawChoice=null; s.paused=false; }
export function nextHint(s){
  if(s.parasiteWarn) return 'NEXT: assign a Tender NOW — parasite latches in '+Math.ceil(s.parasiteWarn.t)+'s!';
  if(s.storm) return 'NEXT: storm Lv'+s.storm.level+' in '+Math.ceil(s.storm.t)+'s — scrape less barnacle, armor up!';
  if(s.skiff) return 'NEXT: skiff in '+Math.ceil(s.skiff.t)+'s — save crates (side panel), scare it off, or 2 Guards!';
  if(healthFrac(s)<0.25) return 'NEXT: host <25% — feed NOW or it forced-drifts (crew −20%)!';
  if(healthFrac(s)<0.5) return 'NEXT: host <50% — growth locked. Feed it back above 50%.';
  if(s.parasite) return 'NEXT: assign a Tender (job) to remove the parasite!';
  if(s.host.health<35) return 'NEXT: feed the Leviathan — staff a Feed Trough!';
  if(!s.plots.some(p=>p.building==='trough')) return 'NEXT: build a Feed Trough to keep the host alive.';
  if(foodTotal(s)<15) return 'NEXT: assign more Harvesters to krill (side panel).';
  if(s.plots.some(p=>p.building&&BUILDINGS[p.building].staff>0&&!p.staff.length)) return 'NEXT: staff your empty buildings (+ button).';
  if(s.res.water<10) return 'NEXT: build a Rain Cistern for fresh water.';
  if(warmthCover(s)<50) return 'NEXT: build Braziers so the crew stays warm.';
  return 'NEXT: grow — feed the host to unlock new plots.';
}
export function warnings(s){
  const w=[];
  const food=foodTotal(s);
  const dailyUse=s.colonists.length*2.7;
  if(food<dailyUse*2) w.push(`FOOD LOW: ${Math.floor(food)} left, crew eats ~${dailyUse.toFixed(0)}/day`);
  if(s.res.water<s.colonists.length*3) w.push(`WATER LOW: ${Math.floor(s.res.water)} left`);
  if(s.host.health<30) w.push(`LEVIATHAN HEALTH ${Math.round(s.host.health)} — feed it or it dives!`);
  if(s.parasiteWarn) w.push(`PARASITE IN ${Math.ceil(s.parasiteWarn.t)}s — assign a Tender!`);
  if(s.storm) w.push(`STORM Lv${s.storm.level} IN ${Math.ceil(s.storm.t)}s!`);
  if(s.skiff) w.push(`SKIFF IN ${Math.ceil(s.skiff.t)}s — SAVE CRATES!`);
  if(healthFrac(s)<0.5 && healthFrac(s)>=0.25) w.push(`HOST ${Math.round(healthFrac(s)*100)}% — GROWTH LOCKED (<50%)`);
  if(healthFrac(s)<0.25) w.push(`HOST ${Math.round(healthFrac(s)*100)}% — FORCED DRIFT RISK, CREW −20%`);
  if(s.parasite) w.push(`PARASITE: ${Math.ceil(s.parasite.t)}s to remove!`);
  if(warmthCover(s)<50) w.push('CREW COLD: build Braziers / Tents');
  return w;
}
