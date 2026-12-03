// ui.js — DOM HUD, build menu, rail tabs, modals.
// MiMo UI Spec v4.0: top bar 56 (host cluster / 7-cell timeline / 4 chips+meta),
// threat card docked right, roster strip 132×60, rail 300 with BUILD/CREW/CONTRACTS tabs,
// action bar (3 contextual + speed segment + REWARD slot), banner-safe gutter 64.
import {BUILDINGS, RES_LABEL, RES, BIOMES, JOBS, BIOME_DAYS, hostMax, HOST_REGEN, unlocked, unlockHint, scoreOf, HOOKS_AFTER, GROWTH_PER_ZONE, HEAL_FOOD_PER_HP_DR} from './state.js';
import {canAfford, foodTotal, housing, warnings, biome, goalProgress, nextHint, traitOf, upgradeCost, crateLabel, stormDamage, surplusPerDay} from './sim.js';
import {icon, resIcon, stripEmoji} from './icons.js';

const $=id=>document.getElementById(id);
const fmt=n=>Math.floor(n).toLocaleString('en-US');
const fmtC=n=>{ n=Math.floor(n); return n>=1000 ? Math.round(n/1000)+'k' : n.toLocaleString('en-US'); };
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
// §C Rail tabs — BUILD / CREW / CONTRACTS, one panel open at a time.
let _tab='build';
export function setRailTab(t){
  _tab=t;
  document.querySelectorAll('.tabbtn').forEach(b=>b.classList.toggle('sel', b.dataset.tab===t));
  document.querySelectorAll('.tabpage').forEach(p=>{ p.hidden = p.id!=='tab-'+t; });
}
export function initRail(){
  document.querySelectorAll('.tabbtn').forEach(b=>b.onclick=()=>setRailTab(b.dataset.tab));
  const badge=$('crewBadge');
  if(badge) badge.onclick=()=>{ document.body.classList.add('rail-open'); setRailTab('crew'); };
  setRailTab('build');
}
// §C Threat card — docked right of scene, 260×60 (821: 220×54). States: telegraph → active (shake) → resolved (fade, 3s).
const _threatPrev=new Set(); const _resolved=[]; // {name, until}
export function refreshThreats(s, cb){
  const el=document.getElementById('threats'); if(!el) return;
  const now=Date.now();
  const cur=new Map(); // key -> {name}
  const cards=[];
  const card=(sev,ic,name,sub,secs,state)=>`<div class="tcard sev${sev} ${state}"><span class="sev"></span><span class="ticon">${icon(ic,32)}</span><span class="tmain"><span class="tname">${name}</span><span class="tsub">${sub}</span></span><span class="tsecs">${secs}</span></div>`;
  if(s.bigStormWarn){ cur.set('great','GREAT STORM'); cards.push(card(3,'greatStorm','GREAT STORM','Lv3 hits tomorrow — armor up!','1d','telegraph')); }
  if(s.storm){ const lv=s.storm.level||1, d=stormDamage(s,lv), days=(d*HEAL_FOOD_PER_HP_DR/surplusPerDay(s)).toFixed(1);
    cur.set('storm','STORM Lv'+lv); cards.push(card(lv,'storm-cloud',`STORM Lv${lv}`,`dmg ${d} · ${days} days to heal`,`${Math.ceil(s.storm.t)}s`,'telegraph')); }
  if(s.skiff){ cur.set('skiff','RIVAL SKIFF'); cards.push(card(2,'skiff','RIVAL SKIFF',`Save ${s.skiff.saveLimit||2} crates · scare 25 food`,`${Math.ceil(s.skiff.t)}s`,'telegraph')); }
  if(s.parasiteWarn){ cur.set('pwarn','PARASITE'); cards.push(card(2,'parasite','PARASITE','Assign a Tender to scare it off!',`${Math.ceil(s.parasiteWarn.t)}s`,'telegraph')); }
  if(s.parasite){ cur.set('para','PARASITE LATCHED'); cards.push(card(3,'parasite','PARASITE LATCHED','Tender removes it — or lowest skill dies',`${Math.ceil(s.parasite.t)}s`,'active')); }
  // non-threat warnings (food/water/host/cold) ride the same stack — one extra card max
  const extra=warnings(s).find(w=>!/STORM Lv|SKIFF IN|PARASITE/.test(w));
  if(extra) cards.push(card(2,'warn','WARNING',stripEmoji(extra),'!','telegraph'));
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
  // §C Warm Front — second rewarded CTA during storm telegraph (REWARD slot holds Food Crate)
  if(s.storm && (s.playT||0)>=HOOKS_AFTER)
    cards.push(`<div class="warmcard"><button class="btn-rewarded" id="hookWarm">${icon('ad-play',16)} Warm Front +15 armor <span class="free-pill">FREE</span></button></div>`);
  el.innerHTML=cards.join('');
  const hw=$('hookWarm'); if(hw && cb) hw.onclick=()=>cb.hook('warmFront');
}
// §C Resource chips 68×36 (821: 48×32) — gain/loss flash + delta, critical border when food < 2 days of surplus.
const _chipPrev={};
function chipHtml(key, ic, label, val, crit){
  const prev=_chipPrev[key]; const d=prev==null?0:val-prev; _chipPrev[key]=val;
  const cls=crit?' critical':(d>0?' gain':(d<0?' loss':''));
  const delta=d!==0?`<span class="cdelta">${d>0?'+':''}${fmt(d)}</span>`:'';
  return `<span class="chip${cls}" title="${label}: ${fmt(val)}">${icon(ic,16)}<span class="cval">${fmtC(val)}</span>${delta}</span>`;
}
export function refreshHud(s, cb){
  const b=biome(s);
  // Top bar left: Host cluster — HP bar 200×12 (821: 160×10) + armor/growth chips
  const hm=hostMax(s), hp=Math.round(s.host.health), frac=Math.max(0,Math.min(1,hp/hm));
  const low=frac<0.5, crit=frac<0.25;
  document.body.classList.toggle('hp-crit', crit);
  const narrow=matchMedia('(max-width:900px)').matches;
  const growthTxt=`${Math.floor(s.host.growth)}/${GROWTH_PER_ZONE}`;
  $('hostblock').innerHTML=
    `<span class="hpwrap"><span class="hprow"><span class="hpnum value-xl${low?' low':''}">${hp}</span><span class="hpsub">${narrow?`DAY ${s.day} · G ${growthTxt}`:`/ ${hm} · DAY ${s.day}`}</span></span>`+
    `<span class="hpbar"><span class="hpfill${crit?' crit':(low?' low':'')}" style="width:${(frac*100).toFixed(1)}%"></span></span></span>`+
    `<span class="stat-chip" title="Armor">${icon('armor-shell',16)}<span class="value-m">${Math.round(s.host.armor)}</span></span>`+
    `<span class="stat-chip growth" title="Growth to next plot">${icon('growth-sprout',16)}<span class="value-m">${growthTxt}</span></span>`;
  // Top bar right: 4 resource chips
  const food=foodTotal(s), critFood=food < 2*(s.surplusPerDay||12.8);
  $('resbar').innerHTML=
    chipHtml('food','food','Food',food,critFood)+
    chipHtml('krill','krill','Krill',s.res.krill,false)+
    chipHtml('kelp','kelp','Kelp',s.res.kelp,false)+
    chipHtml('barnacle','barnacle','Barnacle',s.res.barnacle,false);
  refreshThreats(s, cb);
  // Biome timeline: 7 cells 52×30 (821: 44×28), current glow, visited check, next fog + 65% tooltip
  const tl=document.getElementById('timeline');
  if(tl) tl.innerHTML=BIOMES.map((bb,i)=>{
    const cur=i===s.biomeIdx, done=(s.visited||[]).includes(i);
    const cls=cur?'cell cur':(done?'cell done':'cell next');
    const glow=cur?`box-shadow:0 0 12px ${bb.accent}66;`:'';
    const tip=(!cur&&!done)?` title="${bb.name} — 65%"`:'';
    // dark overlay layer keeps white cell text ≥7:1 on every biome sky (future cells dimmer)
    const ov=(!cur&&!done)?0.58:0.45;
    return `<div class="${cls}" style="background:linear-gradient(rgba(4,10,16,${ov}),rgba(4,10,16,${ov})),linear-gradient(180deg,${bb.sky[0]},${bb.sky[1]});${glow}"${tip}><span class="cnum">${i+1}</span><span class="cname">${bb.name}</span>${done&&!cur?`<span class="check">${icon('save-check',12)}</span>`:''}</div>`;
  }).join('');
  // chapter card (1.5s) with biome accent rule
  const ch=document.getElementById('chapter');
  if(ch){ if(s.chapter){ ch.style.display='flex'; document.getElementById('chName').textContent=s.chapter.name.toUpperCase();
      const rule=ch.querySelector('.ch-rule'); if(rule) rule.style.background=b.accent; } else ch.style.display='none'; }
  // scene overlay budget ≤2: threat stack + (tutorial OR next hint)
  const tt=document.getElementById('tut');
  const tutOn=(s.tut||0)<2;
  if(tt){ const steps=['1. TAP the Barnacle node (right side) — or press + on Barnacle in the CREW tab — to scrape building material.','2. TAP "Feed Host" in the bottom bar (or tap the beast) — a fed host grows new land!'];
    if(tutOn){ tt.style.display='block'; tt.innerHTML='TUTORIAL '+steps[s.tut||0]+' <button class="btn-secondary" id="tutSkip">Skip</button>';
      const sk=document.getElementById('tutSkip'); if(sk) sk.onclick=()=>{ s.tut=2; }; }
    else tt.style.display='none'; }
  const nx=document.getElementById('next');
  if(nx){ nx.style.display=tutOn?'none':'block'; if(!tutOn) nx.textContent=stripEmoji(nextHint(s)); }
  // epitaph card on colonist death + Revive rewarded offer — §C holds the card 4s (UI-side; sim timer untouched)
  const ep=document.getElementById('epitaph');
  if(ep){
    if(s.epitaph && (!_epShown || _epShown.name!==s.epitaph.name || _epShown.cause!==s.epitaph.cause)){
      _epShown={...s.epitaph}; _epAt=Date.now();
    }
    const showEp=_epShown && (Date.now()-_epAt)<4000;
    if(showEp){ ep.style.display='flex';
      document.getElementById('epName').textContent=_epShown.name.toUpperCase()+' — '+_epShown.job;
      document.getElementById('epCause').textContent=_epShown.cause;
      document.getElementById('epWords').textContent=_epShown.words;
      const rb=document.getElementById('epRevive');
      if(rb){ const canRevive=s.lastDead && s.reviveDay!==s.day && (s.playT||0)>=HOOKS_AFTER;
        rb.style.display=canRevive?'inline-flex':'none';
        if(canRevive) rb.innerHTML=`${icon('ad-play',16)} Revive ${s.lastDead.name} <span class="free-pill">FREE</span>`; }
    } else { ep.style.display='none'; if(!s.epitaph) _epShown=null; }
  }
  // ticker: feed events as scrolling strip (duplicated for the loop)
  const items=s.feed.map(f=>`<span>${stripEmoji(f)}</span>`).join('');
  $('feed').innerHTML=items+items;
}
function moodColor(m){ return m>=60?'var(--good)':(m>=35?'var(--amber)':'var(--danger)'); }
let _epShown=null, _epAt=0; // §C epitaph 4s display hold (UI-side)
let _prevSel=-1;
export function refreshSide(s, selPlot, cb){
  if(selPlot>=0 && selPlot!==_prevSel) setRailTab('build');
  _prevSel=selPlot;
  // BUILD tab: selected plot detail above the build grid
  const pi=$('plotinfo');
  if(selPlot>=0 && s.plots[selPlot]){
    const p=s.plots[selPlot];
    if(p.building){
      const b=BUILDINGS[p.building]; const lv=p.level||1;
      const up=lv<2?`<div class="crow"><span>Upgrade Lv2: ${Object.entries(upgradeCost(p.building)).map(([k,v])=>v+' '+RES_LABEL[k]).join(' · ')}</span><button class="btn-secondary" id="upgrade">${icon('upgrade',16)}</button></div>`:'<div>Level 2 (max) — 60% faster</div>';
      pi.innerHTML=`<div class="sec-head">${b.name.toUpperCase()}</div><div>${b.desc}</div><div>Level ${lv} · Staff: ${p.staff.length}/${b.staff}</div>`+
        `<div class="crow"><span>Workers</span><span><button class="btn-secondary" id="stMinus">−</button> <button class="btn-secondary" id="stPlus">+</button></span></div>`+up+
        `<button class="btn-ghost" id="demolish">Demolish</button>`;
      $('stPlus').onclick=()=>cb.staff(1); $('stMinus').onclick=()=>cb.staff(-1); $('demolish').onclick=()=>cb.demolish();
      const ub=$('upgrade'); if(ub) ub.onclick=()=>cb.upgrade();
    } else if(p.unlocked){
      pi.innerHTML='<div class="sec-head">EMPTY PLOT</div><div>Pick a building below, then it is built here.</div>';
    } else {
      pi.innerHTML='<div class="sec-head">LOCKED GROWTH ZONE</div><div>Feed the Leviathan: every 500 health earned grows a new zone.</div>';
    }
  } else {
    pi.innerHTML='<div class="caption">Tap a plot on the Leviathan\'s back to build or manage it.</div>';
  }
  // CREW tab: harvest crews + stores
  let crew='<div class="label">Harvest crews</div>';
  for(const k of ['krill','kelp','barnacle']){
    crew+=`<div class="crow"><span>${RES_LABEL[k]} ×${s.harvestAssign[k]}</span><span><button class="btn-secondary" data-h="${k}|-1">−</button> <button class="btn-secondary" data-h="${k}|1">+</button></span></div>`;
  }
  crew+='<div class="label" style="margin-top:8px">Stores</div><div class="reslist">'+
    RES.map(k=>`<span>${resIcon(k,14)} ${RES_LABEL[k]} <b>${fmt(s.res[k])}</b></span>`).join('')+'</div>';
  $('crewBody').innerHTML=crew;
  $('crewBody').querySelectorAll('[data-h]').forEach(btn=>btn.onclick=()=>{ const [k,d]=btn.dataset.h.split('|'); cb.harvest(k,+d); });
  // CONTRACTS tab: goal + laws + skiff cargo choice
  let con='';
  const g=goalProgress(s);
  if(g) con+=`<div>${icon('goal',16)} ${g.text} <b class="num">${g.have}/${g.need}</b>${g.reward?` <span class="caption">(${g.reward})</span>`:''}</div>`;
  if(s.laws&&s.laws.length) con+=`<div>${icon('laws',16)} <b class="num">${s.laws.length}</b> laws enacted</div>`;
  if(s.skiff){
    const saved=s.skiff.saved||[];
    con+=`<div style="margin-top:6px"><b>${icon('skiff',16)} SKIFF ${Math.ceil(s.skiff.t)}s — save ${s.skiff.saveLimit||2} crates (${saved.length}/${s.skiff.saveLimit||2})</b></div>`;
    (s.skiff.crates||[]).forEach((c,i)=>{
      con+=`<div class="crow"><span>${icon('crate',15)} Crate ${i+1}: ${crateLabel(c)}</span><button class="btn-secondary" data-crate="${i}">${saved.includes(i)?icon('check',15)+' Saved':'Save'}</button></div>`;
    });
    con+=`<div class="crow"><span>Scare off: 25 food, 60%</span><button class="btn-secondary" id="scareSkiff" ${s.skiff.scared?'disabled':''}>${icon('scare',15)} Scare</button></div>`;
  }
  if(!con) con='<div class="caption">No active contracts. Goals and laws appear here.</div>';
  $('contractBody').innerHTML=con;
  $('contractBody').querySelectorAll('[data-crate]').forEach(btn=>btn.onclick=()=>cb.crate(+btn.dataset.crate));
  const scb=$('scareSkiff'); if(scb) scb.onclick=()=>cb.scare();
  // Roster strip — cards 132×60 as buttons; tap cycles the colonist's job
  const dock=$('rosterDock');
  if(dock){
    dock.innerHTML=s.colonists.map(c=>{
      const tr=traitOf(c);
      const grieving=(c.griefDay||0)>=s.day;
      const working=c.task==='work'||c.task==='harvest';
      const initials=c.name.slice(0,2).toUpperCase();
      return `<button class="rcard ${working?'working':''} ${grieving?'grieving':''}" data-crew="${c.id}" title="${tr.desc} · food ${Math.round(c.food)} · water ${Math.round(c.water)} · warmth ${Math.round(c.warmth)} · rest ${Math.round(c.rest)} · tap to change job">`+
        `<span class="avatar" style="background:${JOB_COLOR[c.job]||'#0E6E68'}">${initials}</span>`+
        `<span class="rinfo"><span class="rname">${c.name}${c.sick>30?'<span class="badge sick">SICK</span>':''}${grieving?'<span class="badge grief">GRIEF</span>':''}</span>`+
        `<span class="rjob">${icon(JOB_ICON[c.job]||'work',14)} ${c.job}</span></span>`+
        `<span class="moodbar"><i style="width:${Math.max(0,Math.min(100,c.mood))}%;background:${moodColor(c.mood)}"></i></span></button>`;
    }).join('');
    dock.querySelectorAll('[data-crew]').forEach(card=>card.onclick=()=>{
      const c=s.colonists.find(x=>x.id===+card.dataset.crew); if(!c) return;
      cb.job(c.id, JOBS[(JOBS.indexOf(c.job)+1)%JOBS.length]);
    });
  }
  const badge=$('crewBadge');
  if(badge) badge.innerHTML=`${icon('crew',20)} ${s.colonists.length}`;
}
// §A REWARD slot — fixed slot in the action bar; contextual offer (30s windows), rewarded-only pulse.
let _deadSeen={name:null, at:0};
function rewardOffer(s){
  if((s.playT||0)<HOOKS_AFTER) return {kind:null, label:`REWARD · ${Math.ceil(HOOKS_AFTER-(s.playT||0))}s`, locked:true};
  if(s.skiff) return {kind:'depth', label:'Depth Charge', frac:s.skiff.t/15};
  if(s.storm) return {kind:'foodCrate', label:'Food Crate', frac:s.storm.t/20};
  if(s.lastDead && s.reviveDay!==s.day){
    if(_deadSeen.name!==s.lastDead.name) _deadSeen={name:s.lastDead.name, at:Date.now()};
    const left=30000-(Date.now()-_deadSeen.at);
    if(left>0) return {kind:'revive', label:`Revive ${s.lastDead.name}`, frac:left/30000};
  }
  return {kind:'song', label:'Leviathan Song', frac:null};
}
// Action bar: 3 contextual buttons + speed segment sync + REWARD slot.
export function refreshBottomBar(s, selPlot, cb){
  const el=document.getElementById('bottombar'); if(!el) return;
  let btns;
  const p=selPlot>=0?s.plots[selPlot]:null;
  if(p && p.building){
    btns=[['staff','Staff +',()=>cb.staff(1),'btn-primary lg'],['staff','Staff −',()=>cb.staff(-1),'btn-secondary'],(p.level||1)<2?['upgrade','Upgrade Lv2',()=>cb.upgrade(),'btn-secondary']:['demolish','Demolish',()=>cb.demolish(),'btn-secondary']];
  } else if(p && p.unlocked){
    btns=[['crate','Build here',()=>cb.focusBuild(),'btn-primary lg'],['host','Feed Host (−30 food)',()=>cb.feed(),'btn-secondary'],['harvest','Harvest +',()=>cb.harvest('krill',1),'btn-secondary']];
  } else if(s.skiff){
    btns=[['scare','Scare off (25 food)',()=>cb.scare(),'btn-primary lg'],['crate','Crates',()=>cb.focusContracts(),'btn-secondary'],['host','Feed Host (−30 food)',()=>cb.feed(),'btn-secondary']];
  } else {
    btns=[['host','Feed Host (−30 food)',()=>cb.feed(),'btn-primary lg'],['harvest','Harvest +',()=>cb.harvest('krill',1),'btn-secondary'],['crate','Build',()=>cb.focusBuild(),'btn-secondary']];
  }
  const key=btns.map(b=>b[1]).join('|');
  if(el.dataset.key!==key){
    el.dataset.key=key; el.innerHTML='';
    btns.forEach(([ic,label,fn,cls])=>{ const b=document.createElement('button'); b.className=cls;
      b.innerHTML=icon(ic,20)+`<span class="blabel">${label}</span>`; b.onclick=fn; el.appendChild(b); });
  }
  // speed segment: active state + ×4 locked until NG+1 (§A)
  document.querySelectorAll('#speedseg button').forEach(b=>{
    const sp=+b.dataset.sp;
    b.classList.toggle('sel', sp===0 ? !!s.paused : (s.speed===sp && !s.paused));
    if(sp===4) b.disabled=(s.ng||0)<1;
  });
  // REWARD slot
  const rs=document.getElementById('rewardslot'); if(!rs) return;
  const offer=rewardOffer(s);
  const rkey=offer.kind||'locked';
  if(rs.dataset.key!==rkey){
    rs.dataset.key=rkey; rs.innerHTML='';
    const b=document.createElement('button');
    if(offer.locked){ b.className='btn-secondary'; b.disabled=true; b.innerHTML=`${icon('lock',16)}<span class="blabel">${offer.label}</span>`; }
    else { b.className='btn-rewarded'; b.innerHTML=`${icon('ad-play',16)}<span class="blabel">${offer.label}</span> <span class="free-pill">FREE</span>`+(offer.frac!=null?'<span class="offerbar"></span>':'');
      b.onclick=()=>cb.hook(offer.kind); }
    rs.appendChild(b);
  }
  const bar=rs.querySelector('.offerbar');
  if(bar && offer.frac!=null) bar.style.transform=`scaleX(${Math.max(0,Math.min(1,offer.frac))})`;
  if(offer.locked){ const lbl=rs.querySelector('.blabel'); if(lbl) lbl.textContent=offer.label; }
}
export function showModal(title, bodyHtml, buttons){
  $('mTitle').textContent=title; $('mBody').innerHTML=bodyHtml;
  const bb=$('mBtns'); bb.innerHTML='';
  buttons.forEach(([label,fn,cls],i)=>{ const b=document.createElement('button'); b.className=cls||(i===0?'btn-primary':'btn-ghost');
    b.innerHTML=label; b.onclick=()=>{ $('modal').style.display='none'; fn&&fn(); }; bb.appendChild(b); });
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
    if((s.playT||0)>=HOOKS_AFTER) btns.push([`${icon('gift',16)} ×2 Double chest <span class="free-pill">FREE</span>`,()=>onChest(true),'btn-rewarded']);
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
export function awayModal(events, onOk, onDouble){
  const btns=[['BACK TO THE WAKE',onOk]];
  if(onDouble) btns.push([`${icon('offline-clock',16)} ×2 Double gains <span class="free-pill">FREE</span>`,onDouble,'btn-rewarded']);
  showModal('WHILE YOU WERE AWAY',
    `<p>The Leviathan swam on without you:</p>`+events.map(e=>`<p>• ${stripEmoji(e)}</p>`).join(''),
    btns);
}
