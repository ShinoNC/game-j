// ui.js — DOM HUD, build menu, side panel, modals.
import {BUILDINGS, RES_LABEL, BIOMES, JOBS, BIOME_DAYS, TRAITS, hostMax, HOST_REGEN, unlocked, unlockHint, scoreOf, HOOKS_AFTER} from './state.js';
import {canAfford, foodTotal, housing, warnings, biome, goalProgress, nextHint, traitOf, upgradeCost, crateLabel, stormDamage} from './sim.js';

const $=id=>document.getElementById(id);
const fmt=n=>Math.floor(n).toLocaleString('en-US');

export function buildMenu(onBuild){
  const el=$('buildbtns'); el.innerHTML='';
  for(const key in BUILDINGS){
    const b=BUILDINGS[key];
    const btn=document.createElement('button');
    btn.innerHTML=`${b.icon} ${b.name}<small>${Object.entries(b.cost).map(([k,v])=>`${v} ${RES_LABEL[k]}`).join(' · ')||'free'}</small>`;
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
    btn.innerHTML= un ? `${b.icon} ${b.name}<small>${Object.entries(b.cost).map(([k,v])=>`${v} ${RES_LABEL[k]}`).join(' · ')||'free'}</small>`
                      : `🔒 ${b.name}<small>${unlockHint(key)}</small>`;
  });
}
// Skill §8.2: threat countdown cards in the right column — name + big seconds + counter.
export function refreshThreats(s){
  const el=document.getElementById('threats'); if(!el) return;
  const cards=[];
  if(s.bigStormWarn) cards.push(`<div class="tcard storm"><div><span class="tname">🌪️ GREAT STORM</span><span class="tsub">Lv3 hits tomorrow — armor up!</span></div><div class="tsecs">1d</div></div>`);
  if(s.storm) cards.push(`<div class="tcard storm"><div><span class="tname">⛈️ STORM Lv${s.storm.level||1}</span><span class="tsub">~${stormDamage(s,s.storm.level||1)} HP dmg · armor ${Math.round(s.host.armor)}</span></div><div class="tsecs">${Math.ceil(s.storm.t)}s</div></div>`);
  if(s.skiff) cards.push(`<div class="tcard skiff"><div><span class="tname">🏴‍☠️ RIVAL SKIFF</span><span class="tsub">Save ${s.skiff.saveLimit||2} crates · scare 25 food</span></div><div class="tsecs">${Math.ceil(s.skiff.t)}s</div></div>`);
  if(s.parasiteWarn) cards.push(`<div class="tcard parasite"><div><span class="tname">🪱 PARASITE</span><span class="tsub">Assign a Tender to scare it off!</span></div><div class="tsecs">${Math.ceil(s.parasiteWarn.t)}s</div></div>`);
  if(s.parasite) cards.push(`<div class="tcard parasite"><div><span class="tname">🪱 PARASITE LATCHED</span><span class="tsub">Tender removes it — or lowest skill dies</span></div><div class="tsecs">${Math.ceil(s.parasite.t)}s</div></div>`);
  if(!cards.length){
    const b=biome(s);
    const hz={storm:'storms — armor up',parasite:'parasites — keep a Tender ready',skiff:'rival skiffs — post guards'}[b.hazard];
    cards.push(hz
      ? `<div class="tcard calm"><div><span class="tname">⚠ ${b.name.toUpperCase()}</span><span class="tsub">Hazard: ${hz}</span></div><div class="tsecs">—</div></div>`
      : `<div class="tcard calm"><div><span class="tname">🌊 CALM SEAS</span><span class="tsub">No threat in ${b.name}</span></div><div class="tsecs">✓</div></div>`);
  }
  el.innerHTML=cards.join('');
}
export function refreshHud(s){
  const b=biome(s);
  // Skill §8.5: grouped strip — RAW harvest, MADE goods, then hero numbers big.
  const raw=[['🦐',s.res.krill],['🌿',s.res.kelp],['🐚',s.res.barnacle],['💧',s.res.water]];
  const made=[['🐟',s.res.driedKrill],['🫙',s.res.kelpPaste],['🧶',s.res.rope],['🛖',s.res.thatch],['🛡️',s.res.shellPlate],['🍲',s.res.ration],['🔧',s.res.tools],['⚓',s.res.anchorKit]];
  const grp=(label,items)=>`<span class="rgroup"><small class="glabel">${label}</small>`+items.map(([ic,v])=>`<span>${ic} <b>${fmt(v)}</b></span>`).join('')+`</span>`;
  $('resbar').innerHTML =
    grp('RAW',raw) + grp('MADE',made) +
    `<span class="rgroup"><span>🍽️ FOOD <b class="hero-num">${fmt(foodTotal(s))}</b></span>` +
    `<span>🐋 HOST <b class="hero-num">${Math.round(s.host.health)}/${hostMax(s)}</b> · +${HOST_REGEN}/day · armor <b>${Math.round(s.host.armor)}</b></span></span>` +
    `<span class="rgroup"><span>👥 <b>${s.colonists.length}/${housing(s)}</b></span>` +
    `<span>📅 DAY <b>${s.day}</b> · ${b.name} (${BIOME_DAYS-s.biomeDay}d left)</span>` +
    `<span>🌱 growth <b>${Math.floor(s.host.growth)}/500</b></span>` +
    (s.laws&&s.laws.length?`<span>📜 <b>${s.laws.length}</b> laws</span>`:'') +
    (()=>{ const g=goalProgress(s); return g?`<span>🎯 ${g.text} <b>${g.have}/${g.need}</b></span>`:''; })() + `</span>`;
  refreshThreats(s);
  const nx=document.getElementById('next'); if(nx) nx.textContent=nextHint(s);
  // biome timeline: 7 pinned cells
  const tl=document.getElementById('timeline');
  if(tl) tl.innerHTML=BIOMES.map((bb,i)=>{
    const cls=i===s.biomeIdx?'cell cur':((s.visited||[]).includes(i)?'cell done':'cell');
    const sub=i===s.biomeIdx?`day ${s.biomeDay+1}/${BIOME_DAYS}`:((s.visited||[]).includes(i)?'visited':bb.hazard);
    return `<div class="${cls}">${bb.name}<small>${sub}</small></div>`;
  }).join('');
  // chapter card (1.5s)
  const ch=document.getElementById('chapter');
  if(ch){ if(s.chapter){ ch.style.display='flex'; document.getElementById('chName').textContent=s.chapter.name.toUpperCase(); } else ch.style.display='none'; }
  const tt=document.getElementById('tut');
  if(tt){ const steps=['1️⃣ TAP the 🐚 Barnacle node (right side) — or press + on Barnacle in the side panel — to scrape building material.','2️⃣ TAP "Feed Host" in the bottom bar (or tap the beast) — a fed host grows new land!'];
    if((s.tut||0)<2){ tt.style.display='block'; tt.innerHTML='TUTORIAL '+steps[s.tut||0]+' <button id="tutSkip" style="font-size:14px;padding:2px 8px">Skip</button>';
      const sk=document.getElementById('tutSkip'); if(sk) sk.onclick=()=>{ s.tut=2; }; }
    else tt.style.display='none'; }
  // epitaph card (1.5s) on colonist death (MiMo r2)
  const ep=document.getElementById('epitaph');
  if(ep){ if(s.epitaph){ ep.style.display='flex';
      document.getElementById('epName').textContent='✝ '+s.epitaph.name.toUpperCase()+' — '+s.epitaph.job;
      document.getElementById('epCause').textContent=s.epitaph.cause;
      document.getElementById('epWords').textContent=s.epitaph.words;
    } else ep.style.display='none'; }
  const w=warnings(s);
  const wel=$('warn');
  if(w.length){ wel.style.display='block'; wel.textContent='⚠️ '+w[0]; } else wel.style.display='none';
  $('feed').innerHTML=s.feed.map(f=>`<div>${f}</div>`).join('');
}
export function refreshSide(s, selPlot, cb){
  const el=$('sideBody'); const title=$('sideTitle');
  if(selPlot>=0 && s.plots[selPlot]){
    const p=s.plots[selPlot];
    title.textContent = p.building ? BUILDINGS[p.building].name.toUpperCase() : (p.unlocked?'EMPTY PLOT':'LOCKED GROWTH ZONE');
    if(p.building){
      const b=BUILDINGS[p.building]; const lv=p.level||1;
      const up=lv<2?`<div class="crow"><span>Upgrade Lv2: ${Object.entries(upgradeCost(p.building)).map(([k,v])=>v+' '+RES_LABEL[k]).join(' · ')}</span><button id="upgrade">⬆</button></div>`:'<div>Level 2 (max) — 60% faster</div>';
      el.innerHTML=`<div>${b.desc}</div><div>Level ${lv} · Staff: ${p.staff.length}/${b.staff}</div>`+
        `<div class="crow"><span>Workers</span><span><button id="stMinus">−</button> <button id="stPlus">+</button></span></div>`+up+
        `<button id="demolish">Demolish</button>`;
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
  let html='<div><b>Harvest crews</b></div>';
  for(const k of ['krill','kelp','barnacle']){
    html+=`<div class="crow"><span>${RES_LABEL[k]} ×${s.harvestAssign[k]}</span><span><button data-h="${k}|-1">−</button> <button data-h="${k}|1">+</button></span></div>`;
  }
  html+='<div style="margin-top:6px"><b>Colonists</b> <small>(scroll →)</small></div><div id="roster">';
  for(const c of s.colonists){
    const tr=traitOf(c);
    html+=`<div class="rcard" title="${tr.desc}"><b>${c.name}${c.sick>30?' 🤒':''}${(c.griefDay||0)>=s.day?' 🕯':''}</b>${tr.name}<br>skill ${c.skill||1} · mood ${c.mood}${(c.griefDay||0)>=s.day?' · grief −15%':''}<br>🍽${Math.round(c.food)} 💧${Math.round(c.water)}<select data-job="${c.id}">${JOBS.map(j=>`<option ${j===c.job?'selected':''}>${j}</option>`).join('')}</select></div>`;
  }
  html+='</div>';
  // MiMo r2: skiff cargo choice — save 2 of 5 crates during the 15s telegraph
  if(s.skiff){
    const saved=s.skiff.saved||[];
    html+=`<div style="margin-top:6px"><b>🏴‍☠️ SKIFF ${Math.ceil(s.skiff.t)}s — save ${s.skiff.saveLimit||2} crates (${saved.length}/${s.skiff.saveLimit||2})</b></div>`;
    (s.skiff.crates||[]).forEach((c,i)=>{
      html+=`<div class="crow"><span>Crate ${i+1}: ${crateLabel(c)}</span><button data-crate="${i}">${saved.includes(i)?'✅ Saved':'Save'}</button></div>`;
    });
    html+=`<div class="crow"><span>Scare off: 25 food, 60%</span><button id="scareSkiff" ${s.skiff.scared?'disabled':''}>📣 Scare</button></div>`;
  }
  const hooksOn=(s.playT||0)>=HOOKS_AFTER;
  html+=`<div style="margin-top:6px">`+
    (s.skiff?`<button id="hookDepth">💥 Depth Charge — repel skiff! (rewarded)</button> `:'')+
    (s.storm?`<button id="hookFood">📦 Food Crate +40 (rewarded)</button> <button id="hookWarm">🌡️ Warm Front +armor (rewarded)</button> `:'')+
    (s.lastDead && s.reviveDay!==s.day?`<button id="hookRevive">💚 Revive ${s.lastDead.name} (1/day)</button> `:'')+
    `<button id="hookSong">🎵 Leviathan Song (rewarded)</button></div>`+
    (hooksOn?'':`<div><small>Rewarded hooks unlock after 3:00 of play (${Math.max(0,Math.ceil(HOOKS_AFTER-(s.playT||0)))}s left).</small></div>`);
  el.innerHTML=html;
  el.querySelectorAll('[data-crate]').forEach(btn=>btn.onclick=()=>cb.crate(+btn.dataset.crate));
  const scb=$('scareSkiff'); if(scb) scb.onclick=()=>cb.scare();
  el.querySelectorAll('[data-h]').forEach(btn=>btn.onclick=()=>{ const [k,d]=btn.dataset.h.split('|'); cb.harvest(k,+d); });
  el.querySelectorAll('[data-job]').forEach(sel=>sel.onchange=()=>cb.job(+sel.dataset.job, sel.value));
  const hd=$('hookDepth'); if(hd) hd.onclick=()=>cb.hook('depth');
  const hf=$('hookFood'); if(hf) hf.onclick=()=>cb.hook('foodCrate');
  const hw=$('hookWarm'); if(hw) hw.onclick=()=>cb.hook('warmFront');
  const hr=$('hookRevive'); if(hr) hr.onclick=()=>cb.hook('revive');
  $('hookSong').onclick=()=>cb.hook('song');
}
// Bottom bar: 3 contextual buttons (change with selection / situation).
export function refreshBottomBar(s, selPlot, cb){
  const el=document.getElementById('bottombar'); if(!el) return;
  let btns;
  const p=selPlot>=0?s.plots[selPlot]:null;
  if(p && p.building){
    btns=[['👷 Staff +',()=>cb.staff(1)],['👷 Staff −',()=>cb.staff(-1)],[(p.level||1)<2?'⬆ Upgrade Lv2':'🗑 Demolish',()=>(p.level||1)<2?cb.upgrade():cb.demolish()]];
  } else if(p && p.unlocked){
    btns=[['🏗 Build here (menu ↓)',()=>cb.focusBuild()],['🐋 Feed Host (−30 food)',()=>cb.feed()],['🦐 Harvest +',()=>cb.harvest('krill',1)]];
  } else if(s.skiff){
    btns=[['💥 Depth Charge (save ×2 crates)',()=>cb.hook('depth')],['📣 Scare off (25 food)',()=>cb.scare()],['⏸ Pause',()=>cb.pause()]];
  } else {
    btns=[['🐋 Feed Host (−30 food)',()=>cb.feed()],['🦐 Harvest +',()=>cb.harvest('krill',1)],['⏸ Pause',()=>cb.pause()]];
  }
  const key=btns.map(b=>b[0]).join('|');
  if(el.dataset.key!==key){
    el.dataset.key=key; el.innerHTML='';
    btns.forEach(([label,fn])=>{ const b=document.createElement('button'); b.textContent=label; b.onclick=fn; el.appendChild(b); });
  }
}
export function showModal(title, bodyHtml, buttons){
  $('mTitle').textContent=title; $('mBody').innerHTML=bodyHtml;
  const bb=$('mBtns'); bb.innerHTML='';
  buttons.forEach(([label,fn])=>{ const b=document.createElement('button'); b.textContent=label; b.onclick=()=>{ $('modal').style.display='none'; fn&&fn(); }; bb.appendChild(b); bb.appendChild(document.createTextNode(' ')); });
  $('modal').style.display='flex';
}
export function lawModal(s, onLaw){
  const [a,b]=s.lawChoice;
  showModal('📜 ENACT A LAW',
    `<p>Your colony grows wiser. Choose one law for the seas ahead:</p>
     <p><b>${a.name}</b> — ${a.desc}<br><b>${b.name}</b> — ${b.desc}</p>`,
    [[a.name,()=>onLaw(a)],[b.name,()=>onLaw(b)],['No law yet',()=>onLaw(null)]]);
}
function biomePreview(i){
  const b=BIOMES[i];
  const y=Object.entries(b.yields).map(([k,v])=>`${k} ×${v}`).join(' · ');
  return `<b>${b.name}</b> — ${b.desc}<br><small>Yields: ${y} · Hazard: ${b.hazard}</small>`;
}
export function steerModal(s, onSteer, onChest){
  const [a,b]=s.nextBiomes;
  const chestHtml=s.chest?`<p>🎁 <b>Biome chest</b> for surviving: ${Object.entries(s.chest).filter(([k])=>k!=='doubled').map(([k,v])=>`+${v} ${k}`).join(', ')}.</p>`:'';
  const btns=[];
  if(s.chest && onChest){
    btns.push(['🎁 Claim chest',()=>onChest(false)]);
    if((s.playT||0)>=HOOKS_AFTER) btns.push(['🎁×2 Double chest (rewarded)',()=>onChest(true)]);
  }
  btns.push([`Steer → ${BIOMES[a].name} (−20 food, 65%)`,()=>onSteer(a,true)]);
  btns.push([`Steer → ${BIOMES[b].name} (−20 food, 65%)`,()=>onSteer(b,true)]);
  btns.push(['Let the beast choose (free, 50/50)',()=>onSteer(Math.random()<0.5?a:b,false)]);
  showModal('🧭 CHOOSE THE NEXT BIOME',
    `<div class="big">Leaving ${s.summary?s.summary.from:''} — host health ${s.summary?s.summary.health:''}, crew ${s.summary?s.summary.pop:''}.</div>
     ${chestHtml}
     <p>Paid steering: <b>65%</b> the beast follows your course, <b>35%</b> it veers to the other biome. Free = 50/50.</p>
     <p>${biomePreview(a)}<br><br>${biomePreview(b)}</p>`,
    btns);
}
export function scoreCardHtml(s, best){
  const sc=scoreOf(s);
  return `<div class="big">SCORE ${sc.toLocaleString('en-US')}</div>
    <p>Biomes visited ${(s.visited||[0]).length} × 1000 · Host HP ${Math.round(s.host.health)} × 10 · Day ${s.day}<br>
    Best (this seed): ${best!=null?best.toLocaleString('en-US'):'—'}${s.ng?` · NG+${s.ng}`:''}</p>
    <p>Harvested ${Math.floor(s.stats.harvested)} · Produced ${Math.floor(s.stats.produced)} · Storms ${s.stats.storms} · Dives ${s.stats.dives||0}</p>`;
}
export function awayModal(events, onOk){
  showModal('🌊 WHILE YOU WERE AWAY',
    `<p>The Leviathan swam on without you:</p>`+events.map(e=>`<p>• ${e}</p>`).join(''),
    [['BACK TO THE WAKE',onOk]]);
}
