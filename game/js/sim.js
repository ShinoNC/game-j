// sim.js — simulation tick for Leviathan's Wake (separate from render).
import {BIOMES, BUILDINGS, RECIPES, DAY_SECONDS, BIOME_DAYS, GROWTH_PER_ZONE, NAMES, TRAITS, LAWS, FINAL_SEA} from './state.js';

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
function gainXp(c,amt){ c.xp=(c.xp||0)+amt; if(c.xp>=60&&(c.skill||1)<3){ c.xp=0; c.skill=(c.skill||1)+1; } }

function pay(s,cost){ for(const k in cost) if((s.res[k]||0)<cost[k]) return false; for(const k in cost) s.res[k]-=cost[k]; return true; }
export function canAfford(s,cost){ for(const k in cost) if((s.res[k]||0)<cost[k]) return false; return true; }

export function tryBuild(s,plotIdx,type){
  const p=s.plots[plotIdx]; if(!p||!p.unlocked||p.building) return false;
  const b=BUILDINGS[type]; if(!canAfford(s,b.cost)) return false;
  pay(s,b.cost); p.building=type; p.progress=0; p.level=1;
  log(s,`Built ${b.name}.`); fx(s,'build',b.icon+' built',plotIdx); return true;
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

function feedLeviathan(s){
  // consume 30 food value: rations first (worth 2), then dried krill
  let need=30;
  const useR=Math.min(s.res.ration, Math.ceil(need/2)); s.res.ration-=useR; need-=useR*2;
  if(need>0){ const useD=Math.min(s.res.driedKrill,need); s.res.driedKrill-=useD; need-=useD; }
  if(need>0) return false;
  s.host.health=Math.min(100,s.host.health+15);
  s.host.growth+=15; s.stats.feeds=(s.stats.feeds||0)+1; fx(s,'feed','🐋 +15 health');
  if(s.host.growth>=GROWTH_PER_ZONE){
    s.host.growth-=GROWTH_PER_ZONE;
    const locked=s.plots.find(p=>!p.unlocked);
    if(locked){ locked.unlocked=true; log(s,'🌱 The Leviathan grew a new growth zone!'); }
  }
  return true;
}

export function tick(s, dt){
  if(s.paused||s.over) return;
  const gdt = dt * s.speed;             // game seconds
  s.dayT += gdt;
  const b = biome(s);
  const toolsMul = s.res.tools>0 ? 2.5 : 1;

  // --- harvesting ---
  for(const kind of ['krill','kelp','barnacle']){
    const n=s.harvestAssign[kind]||0; if(!n) continue;
    const node=s.nodes[kind];
    let hMul = toolsMul * (hasLaw(s,'openNets')?1.25:1) * (hasLaw(s,'closedNets')?0.9:1) * (kind==='barnacle'&&hasLaw(s,'shellTax')?0.7:1) * (s.schoolT>0&&kind==='krill'?1.8:1);
    const crew=s.colonists.filter(c=>c.job==='Harvester');
    if(crew.length) hMul *= crew.reduce((a,c)=>a+effOf(c,'Harvester'),0)/crew.length;
    const rate = n * 0.06 * (b.yields[kind]||1) * hMul * gdt;
    if(node.bio>1){
      const got=Math.min(rate,node.bio);
      node.bio-=got; s.res[kind]+=got; s.stats.harvested+=got;
      if(kind==='barnacle') s.host.armor=Math.max(0,s.host.armor-got*0.5); // scraping armor
    } else {
      s.host.health=Math.max(0,s.host.health-gdt*0.15); // overharvest hurts the host
      if(!s._ohWarn||s.day>s._ohWarn){ s._ohWarn=s.day; log(s,`⚠️ ${kind} depleted — overharvesting wounds the Leviathan!`); }
    }
    node.bio=Math.min(100,node.bio+gdt*0.25*(b.yields[kind]||1));
  }
  s.host.armor=Math.min(100,s.host.armor+gdt*0.05*(hasLaw(s,'closedNets')?3:1)); // slow regrowth
  if(s.schoolT>0) s.schoolT-=gdt;

  // --- production ---
  for(const p of s.plots){
    if(!p.building||!p.staff.length) continue;
    const r=RECIPES[p.building]; if(!r) continue;
    if(r.needsBiome && b.id!==r.needsBiome) continue;
    const staffEff = p.staff.reduce((a,id)=>{ const c=s.colonists.find(x=>x.id===id); return a+(c?effOf(c, c.job):1); },0)/Math.max(1,p.staff.length);
    p.progress += gdt * (s.res.tools>0?1.4:1) * ((p.level||1)===2?1.6:1) * staffEff * (hasLaw(s,'fullBellies')?1.2:1);
    if(p.progress>=r.cycle){
      p.progress=0;
      if(canAfford(s,r.in)){ pay(s,r.in); for(const k in r.out){s.res[k]+=r.out[k]; s.stats.produced+=r.out[k]; fx(s,'prod','+'+r.out[k]+' '+k, s.plots.indexOf(p));}
        p.staff.forEach(id=>{ const c=s.colonists.find(x=>x.id===id); if(c) gainXp(c,4); }); }
    }
  }

  // --- trough feeding ---
  const trough=s.plots.find(p=>p.building==='trough'&&p.staff.length);
  if(trough){ trough._t=(trough._t||0)+gdt; if(trough._t>20){ trough._t=0; if(foodTotal(s)>=30 && s.host.health<95) feedLeviathan(s); } }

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
    if(c.food<25 && foodTotal(s)>0){ if(s.res.ration>0){s.res.ration--;c.food+=55;} else if(s.res.driedKrill>0){s.res.driedKrill--;c.food+=35;} }
    if(c.water<25 && s.res.water>0){ s.res.water--; c.water+=50; }
    if(c.rest<20) c.rest=Math.min(100,c.rest+gdt*2);
    c.food=Math.max(0,Math.min(100,c.food)); c.water=Math.max(0,Math.min(100,c.water));
    c.mood=Math.max(0,Math.min(100,Math.round((c.food+c.water+c.warmth+c.rest)/4)+(traitOf(c).name==='Cheerful'?15:0)+(hasLaw(s,'thinRations')?-10:0)));
    if(c.food<=0||c.water<=0) c.sick=Math.min(100,c.sick+gdt*0.8); else c.sick=Math.max(0,c.sick-gdt*0.5);
  }
  // deaths (foreseeable: sick 100)
  const dead=s.colonists.filter(c=>c.sick>=100);
  if(dead.length){
    dead.forEach(c=>{ log(s,`✝ ${c.name} died (${c.food<=0?'starved':'dehydrated'}).`); s.plots.forEach(p=>p.staff=p.staff.filter(id=>id!==c.id)); });
    s.colonists=s.colonists.filter(c=>c.sick<100);
  }
  if(s.colonists.length===0){ s.over=true; log(s,'The colony is gone. The Leviathan swims on alone.'); }

  // --- parasite ---
  if(s.parasite){
    s.parasite.t-=gdt;
    const tender=s.colonists.find(c=>c.job==='Tender');
    if(tender && s.parasite.t<55){ s.parasite=null; s.stats.parasites++; log(s,'🪱 Parasite removed by a Tender.'); }
    else if(s.parasite.t<=0){ s.parasite=null; s.host.health=Math.max(0,s.host.health-12); log(s,'🪱 Parasite fed on the host: −12 health!'); }
  }

  // --- host starvation drift ---
  s.host.health=Math.max(0,s.host.health-gdt*0.012);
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
    if(hasLaw(s,'openNets')) s.host.health=Math.max(0,s.host.health-4);
    if(hasLaw(s,'shellTax')) s.res.shellPlate+=2;
    if(hasLaw(s,'feastDay') && s.day%4===0 && foodTotal(s)>=15){ let need=15; const u=Math.min(s.res.ration,8); s.res.ration-=u; need-=u*2; if(need>0) s.res.driedKrill=Math.max(0,s.res.driedKrill-need); s.host.health=Math.min(100,s.host.health+10); log(s,'🎉 Feast Day! The Leviathan is content.'); }
    checkGoal(s);
    // new colonist if housed + fed
    if(s.colonists.length<housing(s) && foodTotal(s)>20 && s.day%3===0){
      const name=NAMES[s.nextId%NAMES.length];
      s.colonists.push({id:s.nextId++,name,job:'Harvester',x:0.5,y:0,tx:0.5,food:80,water:80,warmth:70,rest:80,mood:70,sick:0,task:'idle',carry:null});
      log(s,`👋 ${name} washed aboard and joined the colony.`);
    }
    if(s.biomeDay>=BIOME_DAYS){
      s.summary={from:b.name, health:Math.round(s.host.health), pop:s.colonists.length, day:s.day};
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
      if(g.id==='prod5') s.res.krill+=20; else if(g.id==='harv30') s.host.health=Math.min(100,s.host.health+10);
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
  if(r<0.16 && !(s.schoolT>0)){ s.schoolT=25; s.nodes.krill.bio=Math.min(100,s.nodes.krill.bio+40); log(s,'🐟 A fish school passes! Krill harvest ×1.8 for 25s.'); return; }
  if(r<0.26){ s.res.shellPlate+=3; s.res.rope+=2; log(s,'🚢 Salvaged a shipwreck: +3 Shell Plate, +2 Rope.'); return; }
  if(b.hazard==='storm' && r<0.36){ s.bigStormWarn=1; log(s,'🌪️ A GREAT STORM is coming tomorrow — armor and Anchor Kits ready!'); return; }
  if(b.hazard==='storm' && r<0.45){
    let dmg=Math.max(0,40-Math.round(s.host.armor));
    if(s.bigStormWarn){ dmg=Math.round(dmg*1.6)+8; s.bigStormWarn=0; log(s,'🌪️ The GREAT STORM hits!'); }
    s.host.health=Math.max(0,s.host.health-dmg); s.stats.storms++;
    log(s,`⛈️ Storm! Host takes ${dmg} damage (40 − armor ${Math.round(s.host.armor)}).`);
  } else if(b.hazard==='parasite' && r<0.4 && !s.parasite){
    s.parasite={t:60}; log(s,'🪱 A parasite latched on! Assign a Tender within 60s!');
  } else if(b.hazard==='skiff' && r<0.4){
    if(guards(s)>=2){ log(s,'🏴‍☠️ Rival skiff driven off by your guards.'); }
    else { let stolen=0; for(const k of ['krill','kelp','driedKrill','ration']){ const take=Math.floor(s.res[k]*0.2); s.res[k]-=take; stolen+=take; } s.stats.skiffs++; log(s,`🏴‍☠️ Rival skiff stole ${stolen} goods! Post guards.`); }
  }
}

export function steerTo(s, idx, payFood){
  if(payFood){
    let need=20;
    const useR=Math.min(s.res.ration,Math.ceil(need/2)); s.res.ration-=useR; need-=useR*2;
    if(need>0) s.res.driedKrill=Math.max(0,s.res.driedKrill-need);
  }
  s.biomeIdx=idx; s.biomeDay=0; s.stats.biomes++;
  s.visited=s.visited||[0]; if(!s.visited.includes(idx)) s.visited.push(idx);
  const pool=LAWS.filter(l=>!(s.laws||[]).includes(l.id));
  if(pool.length>=2){ const i1=Math.floor(Math.random()*pool.length); let i2=Math.floor(Math.random()*pool.length); if(i2===i1) i2=(i2+1)%pool.length; s.lawChoice=[pool[i1],pool[i2]]; }
  const others=BIOMES.map((_,i)=>i).filter(i=>i!==idx);
  s.nextBiomes=[others[Math.floor(Math.random()*others.length)], others[Math.floor(Math.random()*others.length)]];
  if(s.nextBiomes[0]===s.nextBiomes[1]) s.nextBiomes[1]=(s.nextBiomes[1]+1)%BIOMES.length;
  s.event=null; s.paused=false;
  log(s,`🧭 Entered ${BIOMES[idx].name}. ${BIOMES[idx].desc}`);
}

export function applyLaw(s,law){ s.laws=s.laws||[]; if(law && !s.laws.includes(law.id)){ s.laws.push(law.id); log(s,`📜 Law enacted: ${law.name}.`); } s.lawChoice=null; s.paused=false; }
export function nextHint(s){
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
  if(s.parasite) w.push(`PARASITE: ${Math.ceil(s.parasite.t)}s to remove!`);
  if(warmthCover(s)<50) w.push('CREW COLD: build Braziers / Tents');
  return w;
}
