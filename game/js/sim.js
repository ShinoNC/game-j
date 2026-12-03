// sim.js — simulation tick for Leviathan's Wake (separate from render).
import {BIOMES, BUILDINGS, RECIPES, DAY_SECONDS, BIOME_DAYS, GROWTH_PER_ZONE, NAMES} from './state.js';

export function biome(s){ return BIOMES[s.biomeIdx]; }
export function foodTotal(s){ return s.res.ration*2 + s.res.driedKrill; }
export function housing(s){ return 4 + s.plots.filter(p=>p.building==='tent').length*2; }
export function guards(s){ return s.colonists.filter(c=>c.job==='Guard').length + s.plots.filter(p=>p.building==='tower'&&p.staff.length).length; }
export function warmthCover(s){ return 40 + s.plots.filter(p=>p.building==='brazier').length*15 + s.plots.filter(p=>p.building==='tent').length*5; }
export function log(s,msg){ s.feed.unshift(`Day ${s.day}: ${msg}`); if(s.feed.length>8) s.feed.pop(); }

function pay(s,cost){ for(const k in cost) if((s.res[k]||0)<cost[k]) return false; for(const k in cost) s.res[k]-=cost[k]; return true; }
export function canAfford(s,cost){ for(const k in cost) if((s.res[k]||0)<cost[k]) return false; return true; }

export function tryBuild(s,plotIdx,type){
  const p=s.plots[plotIdx]; if(!p||!p.unlocked||p.building) return false;
  const b=BUILDINGS[type]; if(!canAfford(s,b.cost)) return false;
  pay(s,b.cost); p.building=type; p.progress=0;
  log(s,`Built ${b.name}.`); return true;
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
  s.host.growth+=15;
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
    const rate = n * 0.06 * (b.yields[kind]||1) * toolsMul * gdt;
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
  s.host.armor=Math.min(100,s.host.armor+gdt*0.05); // slow regrowth

  // --- production ---
  for(const p of s.plots){
    if(!p.building||!p.staff.length) continue;
    const r=RECIPES[p.building]; if(!r) continue;
    if(r.needsBiome && b.id!==r.needsBiome) continue;
    p.progress += gdt * (s.res.tools>0?1.4:1);
    if(p.progress>=r.cycle){
      p.progress=0;
      if(canAfford(s,r.in)){ pay(s,r.in); for(const k in r.out){s.res[k]+=r.out[k]; s.stats.produced+=r.out[k];} }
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
  for(const c of s.colonists){
    c.food-=gdt*0.045; c.water-=gdt*0.05; c.rest-=gdt*0.03;
    c.warmth += ((warm>=60?gdt*0.4:-gdt*0.3));
    c.warmth=Math.max(0,Math.min(100,c.warmth));
    if(c.food<25 && foodTotal(s)>0){ if(s.res.ration>0){s.res.ration--;c.food+=55;} else if(s.res.driedKrill>0){s.res.driedKrill--;c.food+=35;} }
    if(c.water<25 && s.res.water>0){ s.res.water--; c.water+=50; }
    if(c.rest<20) c.rest=Math.min(100,c.rest+gdt*2);
    c.food=Math.max(0,Math.min(100,c.food)); c.water=Math.max(0,Math.min(100,c.water));
    c.mood=Math.round((c.food+c.water+c.warmth+c.rest)/4);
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

  // --- day / biome progression ---
  if(s.dayT>=DAY_SECONDS){
    s.dayT=0; s.day++; s.biomeDay++;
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
    } else {
      maybeEvent(s,b);
    }
  }
}

function maybeEvent(s,b){
  const r=Math.random();
  if(b.hazard==='storm' && r<0.45){
    const dmg=Math.max(0,40-Math.round(s.host.armor));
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
  const others=BIOMES.map((_,i)=>i).filter(i=>i!==idx);
  s.nextBiomes=[others[Math.floor(Math.random()*others.length)], others[Math.floor(Math.random()*others.length)]];
  if(s.nextBiomes[0]===s.nextBiomes[1]) s.nextBiomes[1]=(s.nextBiomes[1]+1)%BIOMES.length;
  s.event=null; s.paused=false;
  log(s,`🧭 Entered ${BIOMES[idx].name}. ${BIOMES[idx].desc}`);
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
