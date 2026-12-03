// ui.js — DOM HUD, build menu, side panel, modals.
// MiMo UI Spec v3.0: Zone A (host block / timeline / 4 chips), Zone C (ticker + 3 buttons),
// Zone D rail (build + colony), roster dock, 6 components with full states.
import {BUILDINGS, RES_LABEL, RES, BIOMES, JOBS, BIOME_DAYS, hostMax, HOST_REGEN, unlocked, unlockHint, scoreOf, HOOKS_AFTER, GROWTH_PER_ZONE} from './state.js';
import {canAfford, foodTotal, housing, warnings, biome, goalProgress, nextHint, traitOf, upgradeCost, crateLabel, stormDamage} from './sim.js';
import {icon, resIcon, stripEmoji} from './icons.js';

const $=id=>document.getElementById(id);
const fmt=n=>Math.floor(n).toLocaleString('en-US');
const JOB_ICON={Harvester:'job-gather',Builder:'job-craft',Cook:'job-cook',Smith:'job-craft',Guard:'job-guard',Tender:'job-tend'};
const JOB_COLOR={Harvester:'#0E6E68',Builder:'#8A5A18',Cook:'#A63D2A',Smith:'#4A4A6E',Guard:'#6E2A3A',Tender:'#2A6E4A'};

export function buildMenu(onBuild){
  const el=$('buildbtns'); el.innerHTML='';
  for(const key in BUILDINGS){
    const b=BUILDINGS[key];
    const btn=document.createElement('button');
    btn.className='btn-secondary';
    btn.innerHTML=`${icon(key,20)}<span>${b.name}<small>${Object.entries(b.cost).map(([k,v])=>`${v} ${RES_LABEL[k]}`).join(' · ')||'free'}</small></span>`;
    btn.title=b.desc;
    btn.onclick=()=>onBuild(key);
    btn.dataset.type=key;
    el.appendChild(btn);
  }
}
export function refreshBuildMenu(s, selType){
  document.querySelectorAll('#buildbtns button').forEach(btn=>{
    const key=btn.dataset.type, b=BUILDINGS[key];
    const un=unlocked(s,key);
    btn.disabled=!un || !canAfford(s,b.cost);
    btn.classList.toggle('sel', key===selType);
    btn.innerHTML= un ? `${icon(key,20)}<span>${b.name}<small>${Object.entries(b.cost).map(([k,v])=>`${v} ${RES_LABEL[k]}`).join(' · ')||'free'}</small></span>`
                      : `${icon('lock',20)}<span>${b.name}<small>${unlockHint(key)}</small></span>`;
  });
}
// §6.1 Threat card — docked at the top of Zone B. States: telegraph (pulse) → active (shake) → resolved (fade, 3s).
const _threatPrev=new Set(); const _resolved=[]; // {name, until}
export function refreshThreats(s){
  const el=document.getElementById('threats'); if(!el) return;
  const now=Date.now();
  const cur=new Map(); // key -> {name}
  const cards=[];
  const card=(sev,ic,name,sub,secs,state)=>`<div class="tcard sev${sev} ${state}"><span class="sev"></span><span class="ticon">${icon(ic,32)}</span><span class="tmain"><span class="tname">${name}</span><span class="tsub">${sub}</span></span><span class="tsecs">${secs}</span></div>`;
  if(s.bigStormWarn){ cur.set('great','GREAT STORM'); cards.push(card(3,'greatStorm','GREAT STORM','Lv3 hits tomorrow — armor up!','1d','telegraph')); }
  if(s.storm){ const lv=s.storm.level||1; cur.set('storm','STORM Lv'+lv); cards.push(card(lv,'storm-cloud',`STORM Lv${lv}`,`dmg ${stormDamage(s,lv)} · armor ${Math.round(s.host.armor)}`,`${Math.ceil(s.storm.t)}s`,'telegraph')); }
  if(s.skiff){ cur.set('skiff','RIVAL SKIFF'); cards.push(card(2,'skiff','RIVAL SKIFF',`Save ${s.skiff.saveLimit||2} crates · scare 25 food`,`${Math.ceil(s.skiff.t)}s`,'telegraph')); }
  if(s.parasiteWarn){ cur.set('pwarn','PARASITE'); cards.push(card(2,'parasite','PARASITE','Assign a Tender to scare it off!',`${Math.ceil(s.parasiteWarn.t)}s`,'telegraph')); }
  if(s.parasite){ cur.set('para','PARASITE LATCHED'); cards.push(card(3,'parasite','PARASITE LATCHED','Tender removes it — or lowest skill dies',`${Math.ceil(s.parasite.t)}s`,'active')); }
  for(const k of _threatPrev){ if(!cur.has(k)) _resolved.push({name:k==='storm'?'STORM':k.toUpperCase(), until:now+3000}); }
  _threatPrev.clear(); cur.forEach((v,k)=>_threatPrev.add(k));
  for(let i=_resolved.length-1;i>=0;i--){ if(_resolved[i].until<now) _resolved.splice(i,1); }
  for(const r of _resolved) cards.push(`<div class="tcard resolved"><span class="sev"></span><span class="ticon">${icon('save-check',32)}</span><span class="tmain"><span class="tname">${r.name}</span><span class="tsub">resolved</span></span><span class="tsecs">✓</span></div>`);
  if(!cards.length){
    const b=biome(s);
    const hz={storm:'storms — armor up',parasite:'parasites — keep a Tender ready',skiff:'rival skiffs — post guards'}[b.hazard];
    cards.push(hz
      ? card(1,'warn',b.name.toUpperCase(),`Hazard: ${hz}`,'—','calm')
      : card(1,'calm','CALM SEAS',`No threat in ${b.name}`,'✓','calm'));
  }
  el.innerHTML=cards.join('');
}
// §6.2 Resource chips — gain/loss flash + delta, critical pulse when food < 2 days of surplus.
const _chipPrev={};
function chipHtml(key, ic, label, val, crit){
  const prev=_chipPrev[key]; const d=prev==null?0:val-prev; _chipPrev[key]=val;
  const cls=crit?' critical':(d>0?' gain':(d<0?' loss':''));
  const delta=d!==0?`<span class="cdelta">${d>0?'+':''}${fmt(d)}</span>`:'';
  return `<span class="chip${cls}" title="${label}">${icon(ic,16)}<span class="cval">${fmt(val)}</span>${delta}</span>`;
}
export function refreshHud(s){
  const b=biome(s);
  // Zone A left: Host block — HP bar 260×14 + armor ring 36px + growth zone counter
  const hm=hostMax(s), hp=Math.round(s.host.health), frac=Math.max(0,Math.min(1,hp/hm));
  const low=frac<0.3;
  const C=2*Math.PI*15, armorFrac=Math.max(0,Math.min(1,s.host.armor/100));
  $('hostblock').innerHTML=
    `<span class="armorring" title="Armor ${Math.round(s.host.armor)}"><svg width="36" height="36" viewBox="0 0 36 36"><circle cx="18" cy="18" r="15" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="3"/><circle cx="18" cy="18" r="15" fill="none" stroke="var(--bio)" stroke-width="3" stroke-linecap="round" stroke-dasharray="${(C*armorFrac).toFixed(1)} ${C.toFixed(1)}"/></svg><span class="arnum">${Math.round(s.host.armor)}</span></span>`+
    `<span class="hpwrap"><span class="hpnum${low?' low':''}">${hp}</span> <span class="hpsub">/ ${hm} · +${HOST_REGEN}/day</span>`+
    `<span class="hpbar" style="display:block;margin-top:2px"><span class="hpfill${low?' low':''}" style="display:block;width:${(frac*100).toFixed(1)}%"></span></span>`+
    `<span class="hpsub">${icon('growth-sprout',14)} ${Math.floor(s.host.growth)}/${GROWTH_PER_ZONE} · DAY ${s.day}</span></span>`;
  // Zone A right: 4 resource chips
  const food=foodTotal(s), crit=food < 2*(s.surplusPerDay||12.8);
  $('resbar').innerHTML=
    chipHtml('food','food','Food',food,crit)+
    chipHtml('krill','krill','Krill',s.res.krill,false)+
    chipHtml('kelp','kelp','Kelp',s.res.kelp,false)+
    chipHtml('barnacle','barnacle','Barnacle',s.res.barnacle,false);
  refreshThreats(s);
  const nx=document.getElementById('next'); if(nx) nx.textContent=stripEmoji(nextHint(s));
  // §6.6 Biome timeline: 7 cells, mini-gradient per palette, current glow, visited check, next fog + 65% tooltip
  const tl=document.getElementById('timeline');
  if(tl) tl.innerHTML=BIOMES.map((bb,i)=>{
    const cur=i===s.biomeIdx, done=(s.visited||[]).includes(i);
    const cls=cur?'cell cur':(done?'cell done':'cell next');
    const glow=cur?`box-shadow:0 0 12px ${bb.accent}66;`:'';
    const tip=(!cur&&!done)?` title="${bb.name} — 65%"`:'';
    return `<div class="${cls}" style="background:linear-gradient(180deg,${bb.sky[0]},${bb.sky[1]});${glow}"${tip}><span class="cnum">${i+1}</span><span class="cname">${bb.name}</span>${done&&!cur?`<span class="check">${icon('save-check',12)}</span>`:''}</div>`;
  }).join('');
  // chapter card (1.5s) with biome accent rule
  const ch=document.getElementById('chapter');
  if(ch){ if(s.chapter){ ch.style.display='flex'; document.getElementById('chName').textContent=s.chapter.name.toUpperCase();
      const rule=ch.querySelector('.ch-rule'); if(rule) rule.style.background=b.accent; } else ch.style.display='none'; }
  const tt=document.getElementById('tut');
  if(tt){ const steps=['1. TAP the Barnacle node (right side) — or press + on Barnacle in the side panel — to scrape building material.','2. TAP "Feed Host" in the bottom bar (or tap the beast) — a fed host grows new land!'];
    if((s.tut||0)<2){ tt.style.display='block'; tt.innerHTML='TUTORIAL '+steps[s.tut||0]+' <button class="btn-secondary" id="tutSkip">Skip</button>';
      const sk=document.getElementById('tutSkip'); if(sk) sk.onclick=()=>{ s.tut=2; }; }
    else tt.style.display='none'; }
  // epitaph card (1.5s) on colonist death (MiMo r2)
  const ep=document.getElementById('epitaph');
  if(ep){ if(s.epitaph){ ep.style.display='flex';
      document.getElementById('epName').textContent=s.epitaph.name.toUpperCase()+' — '+s.epitaph.job;
      document.getElementById('epCause').textContent=s.epitaph.cause;
      document.getElementById('epWords').textContent=s.epitaph.words;
    } else ep.style.display='none'; }
  const w=warnings(s);
  const wel=$('warn');
  if(w.length){ wel.style.display='block'; wel.textContent=stripEmoji(w[0]); } else wel.style.display='none';
  // Zone C ticker: feed events as scrolling strip (duplicated for the loop)
  const items=s.feed.map(f=>`<span>${stripEmoji(f)}</span>`).join('');
  $('feed').innerHTML=items+items;
}
function moodColor(m){ return m>=60?'var(--good)':(m>=35?'var(--amber)':'var(--danger)'); }
export function refreshSide(s, selPlot, cb){
  const el=$('sideBody'); const title=$('sideTitle');
  const dock=$('rosterDock');
  if(selPlot>=0 && s.plots[selPlot]){
    const p=s.plots[selPlot];
    title.textContent = p.building ? BUILDINGS[p.building].name.toUpperCase() : (p.unlocked?'EMPTY PLOT':'LOCKED GROWTH ZONE');
    if(p.building){
      const b=BUILDINGS[p.building]; const lv=p.level||1;
      const up=lv<2?`<div class="crow"><span>Upgrade Lv2: ${Object.entries(upgradeCost(p.building)).map(([k,v])=>v+' '+RES_LABEL[k]).join(' · ')}</span><button class="btn-secondary" id="upgrade">${icon('upgrade',16)}</button></div>`:'<div>Level 2 (max) — 60% faster</div>';
      el.innerHTML=`<div>${b.desc}</div><div>Level ${lv} · Staff: ${p.staff.length}/${b.staff}</div>`+
        `<div class="crow"><span>Workers</span><span><button class="btn-secondary" id="stMinus">−</button> <button class="btn-secondary" id="stPlus">+</button></span></div>`+up+
        `<button class="btn-ghost" id="demolish">Demolish</button>`;
      $('stPlus').onclick=()=>cb.staff(1); $('stMinus').onclick=()=>cb.staff(-1); $('demolish').onclick=()=>cb.demolish();
      const ub=$('upgrade'); if(ub) ub.onclick=()=>cb.upgrade();
    } else if(p.unlocked){
      el.innerHTML='<div>Pick a building below, then it is built here.</div>';
    } else {
      el.innerHTML='<div>Feed the Leviathan: every 500 health earned grows a new zone.</div>';
    }
    return;
  }
  title.textContent='COLONY';
  let html='<div class="label">Harvest crews</div>';
  for(const k of ['krill','kelp','barnacle']){
    html+=`<div class="crow"><span>${RES_LABEL[k]} ×${s.harvestAssign[k]}</span><span><button class="btn-secondary" data-h="${k}|-1">−</button> <button class="btn-secondary" data-h="${k}|1">+</button></span></div>`;
  }
  // full resource list (Zone A shows only 4 chips; the rail carries the rest)
  html+='<div class="label" style="margin-top:8px">Stores</div><div class="reslist">'+
    RES.map(k=>`<span>${resIcon(k,14)} ${RES_LABEL[k]} <b>${fmt(s.res[k])}</b></span>`).join('')+'</div>';
  const g=goalProgress(s);
  if(g) html+=`<div style="margin-top:6px">${icon('goal',16)} ${g.text} <b class="num">${g.have}/${g.need}</b></div>`;
  if(s.laws&&s.laws.length) html+=`<div>${icon('laws',16)} <b class="num">${s.laws.length}</b> laws enacted</div>`;
  // §6.5 Roster dock — cards 140×72, states working / idle / grieving
  if(dock){
    dock.innerHTML=s.colonists.map(c=>{
      const tr=traitOf(c);
      const grieving=(c.griefDay||0)>=s.day;
      const working=c.task==='work'||c.task==='harvest';
      const initials=c.name.slice(0,2).toUpperCase();
      return `<div class="rcard ${working?'working':''} ${grieving?'grieving':''}" title="${tr.desc} · food ${Math.round(c.food)} · water ${Math.round(c.water)} · warmth ${Math.round(c.warmth)} · rest ${Math.round(c.rest)}">`+
        `<span class="avatar" style="background:${JOB_COLOR[c.job]||'#0E6E68'}">${initials}</span>`+
        `<span class="rinfo"><span class="rname">${c.name}${c.sick>30?'<span class="badge sick">SICK</span>':''}${grieving?'<span class="badge grief">GRIEF</span>':''}</span>`+
        `<span class="trait">${tr.name}</span>`+
        `<select data-job="${c.id}">${JOBS.map(j=>`<option ${j===c.job?'selected':''}>${j}</option>`).join('')}</select></span>`+
        (working?`<span class="jobicon">${icon(JOB_ICON[c.job]||'work',16)}</span>`:'')+
        `<span class="moodbar"><i style="width:${Math.max(0,Math.min(100,c.mood))}%;background:${moodColor(c.mood)}"></i></span></div>`;
    }).join('');
    dock.querySelectorAll('[data-job]').forEach(sel=>sel.onchange=()=>cb.job(+sel.dataset.job, sel.value));
  }
  // MiMo r2: skiff cargo choice — save 2 of 5 crates during the 15s telegraph
  if(s.skiff){
    const saved=s.skiff.saved||[];
    html+=`<div style="margin-top:6px"><b>${icon('skiff',16)} SKIFF ${Math.ceil(s.skiff.t)}s — save ${s.skiff.saveLimit||2} crates (${saved.length}/${s.skiff.saveLimit||2})</b></div>`;
    (s.skiff.crates||[]).forEach((c,i)=>{
      html+=`<div class="crow"><span>${icon('crate',15)} Crate ${i+1}: ${crateLabel(c)}</span><button class="btn-secondary" data-crate="${i}">${saved.includes(i)?icon('check',15)+' Saved':'Save'}</button></div>`;
    });
    html+=`<div class="crow"><span>Scare off: 25 food, 60%</span><button class="btn-secondary" id="scareSkiff" ${s.skiff.scared?'disabled':''}>${icon('scare',15)} Scare</button></div>`;
  }
  const hooksOn=(s.playT||0)>=HOOKS_AFTER;
  const rew=(id,ic,label)=>`<button class="btn-rewarded" id="${id}">${icon('play-reward',16)} ${label} <span class="free-pill">FREE</span></button>`;
  html+=`<div style="margin-top:8px;display:flex;flex-wrap:wrap;gap:6px">`+
    (s.skiff?rew('hookDepth','depth','Depth Charge — repel skiff!'):'')+
    (s.storm?rew('hookFood','crate','Food Crate +40')+rew('hookWarm','warm','Warm Front +armor'):'')+
    (s.lastDead && s.reviveDay!==s.day?rew('hookRevive','heart',`Revive ${s.lastDead.name} (1/day)`):'')+
    rew('hookSong','music','Leviathan Song')+`</div>`+
    (hooksOn?'':`<div><span class="caption">Rewarded hooks unlock after 3:00 of play (${Math.max(0,Math.ceil(HOOKS_AFTER-(s.playT||0)))}s left).</span></div>`);
  el.innerHTML=html;
  el.querySelectorAll('[data-crate]').forEach(btn=>btn.onclick=()=>cb.crate(+btn.dataset.crate));
  const scb=$('scareSkiff'); if(scb) scb.onclick=()=>cb.scare();
  el.querySelectorAll('[data-h]').forEach(btn=>btn.onclick=()=>{ const [k,d]=btn.dataset.h.split('|'); cb.harvest(k,+d); });
  const hd=$('hookDepth'); if(hd) hd.onclick=()=>cb.hook('depth');
  const hf=$('hookFood'); if(hf) hf.onclick=()=>cb.hook('foodCrate');
  const hw=$('hookWarm'); if(hw) hw.onclick=()=>cb.hook('warmFront');
  const hr=$('hookRevive'); if(hr) hr.onclick=()=>cb.hook('revive');
  $('hookSong').onclick=()=>cb.hook('song');
}
// Zone C: 3 contextual buttons (label changes with context). First = Primary, rest Secondary; ad hook = Rewarded.
export function refreshBottomBar(s, selPlot, cb){
  const el=document.getElementById('bottombar'); if(!el) return;
  let btns;
  const p=selPlot>=0?s.plots[selPlot]:null;
  if(p && p.building){
    btns=[['staff','Staff +',()=>cb.staff(1),'btn-primary'],['staff','Staff −',()=>cb.staff(-1),'btn-secondary'],(p.level||1)<2?['upgrade','Upgrade Lv2',()=>cb.upgrade(),'btn-secondary']:['demolish','Demolish',()=>cb.demolish(),'btn-secondary']];
  } else if(p && p.unlocked){
    btns=[['crate','Build here (menu ↓)',()=>cb.focusBuild(),'btn-primary'],['host','Feed Host (−30 food)',()=>cb.feed(),'btn-secondary'],['harvest','Harvest +',()=>cb.harvest('krill',1),'btn-secondary']];
  } else if(s.skiff){
    btns=[['play-reward','Depth Charge (save ×2 crates)',()=>cb.hook('depth'),'btn-rewarded'],['scare','Scare off (25 food)',()=>cb.scare(),'btn-secondary'],['pause','Pause',()=>cb.pause(),'btn-secondary']];
  } else {
    btns=[['host','Feed Host (−30 food)',()=>cb.feed(),'btn-primary'],['harvest','Harvest +',()=>cb.harvest('krill',1),'btn-secondary'],['pause','Pause',()=>cb.pause(),'btn-secondary']];
  }
  const key=btns.map(b=>b[1]).join('|');
  if(el.dataset.key!==key){
    el.dataset.key=key; el.innerHTML='';
    btns.forEach(([ic,label,fn,cls])=>{ const b=document.createElement('button'); b.className=cls;
      b.innerHTML=icon(ic,20)+label+(cls==='btn-rewarded'?' <span class="free-pill">FREE</span>':''); b.onclick=fn; el.appendChild(b); });
  }
}
export function showModal(title, bodyHtml, buttons){
  $('mTitle').textContent=title; $('mBody').innerHTML=bodyHtml;
  const bb=$('mBtns'); bb.innerHTML='';
  buttons.forEach(([label,fn],i)=>{ const b=document.createElement('button'); b.className=i===0?'btn-primary':'btn-ghost';
    b.textContent=label; b.onclick=()=>{ $('modal').style.display='none'; fn&&fn(); }; bb.appendChild(b); });
  $('modal').style.display='flex';
}
export function lawModal(s, onLaw){
  const [a,b]=s.lawChoice;
  showModal('ENACT A LAW',
    `<p>Your colony grows wiser. Choose one law for the seas ahead:</p>
     <p><b>${a.name}</b> — ${a.desc}<br><b>${b.name}</b> — ${b.desc}</p>`,
    [[a.name,()=>onLaw(a)],[b.name,()=>onLaw(b)],['No law yet',()=>onLaw(null)]]);
}
function biomePreview(i){
  const b=BIOMES[i];
  const y=Object.entries(b.yields).map(([k,v])=>`${k} ×${v}`).join(' · ');
  return `<b>${b.name}</b> — ${b.desc}<br><span class="caption">Yields: ${y} · Hazard: ${b.hazard}</span>`;
}
export function steerModal(s, onSteer, onChest){
  const [a,b]=s.nextBiomes;
  const chestHtml=s.chest?`<p><b>Biome chest</b> for surviving: ${Object.entries(s.chest).filter(([k])=>k!=='doubled').map(([k,v])=>`+${v} ${k}`).join(', ')}.</p>`:'';
  const btns=[];
  if(s.chest && onChest){
    btns.push(['Claim chest',()=>onChest(false)]);
    if((s.playT||0)>=HOOKS_AFTER) btns.push(['×2 Double chest (rewarded)',()=>onChest(true)]);
  }
  btns.push([`Steer → ${BIOMES[a].name} (−20 food, 65%)`,()=>onSteer(a,true)]);
  btns.push([`Steer → ${BIOMES[b].name} (−20 food, 65%)`,()=>onSteer(b,true)]);
  btns.push(['Let the beast choose (free, 50/50)',()=>onSteer(Math.random()<0.5?a:b,false)]);
  showModal('CHOOSE THE NEXT BIOME',
    `<div class="big">Leaving ${s.summary?s.summary.from:''} — host health ${s.summary?s.summary.health:''}, crew ${s.summary?s.summary.pop:''}.</div>
     ${chestHtml}
     <p>Paid steering: <b>65%</b> the beast follows your course, <b>35%</b> it veers to the other biome. Free = 50/50.</p>
     <p>${biomePreview(a)}<br><br>${biomePreview(b)}</p>`,
    btns);
}
export function scoreCardHtml(s, best){
  const sc=scoreOf(s);
  return `<div class="big">SCORE <span class="score-num">${sc.toLocaleString('en-US')}</span></div>
    <p>Biomes visited ${(s.visited||[0]).length} × 1000 · Host HP ${Math.round(s.host.health)} × 10 · Day ${s.day}<br>
    Best (this seed): ${best!=null?best.toLocaleString('en-US'):'—'}${s.ng?` · NG+${s.ng}`:''}</p>
    <p>Harvested ${Math.floor(s.stats.harvested)} · Produced ${Math.floor(s.stats.produced)} · Storms ${s.stats.storms} · Dives ${s.stats.dives||0}</p>`;
}
export function awayModal(events, onOk){
  showModal('WHILE YOU WERE AWAY',
    `<p>The Leviathan swam on without you:</p>`+events.map(e=>`<p>• ${stripEmoji(e)}</p>`).join(''),
    [['BACK TO THE WAKE',onOk]]);
}
