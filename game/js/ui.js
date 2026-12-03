// ui.js — DOM HUD, build menu, side panel, modals.
import {BUILDINGS, RES_LABEL, BIOMES, JOBS, BIOME_DAYS} from './state.js';
import {canAfford, foodTotal, housing, warnings, biome} from './sim.js';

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
    const b=BUILDINGS[btn.dataset.type];
    btn.disabled=!canAfford(s,b.cost);
    btn.classList.toggle('sel', btn.dataset.type===selType);
  });
}
export function refreshHud(s){
  const b=biome(s);
  const items=[['🦐',s.res.krill],['🌿',s.res.kelp],['🐚',s.res.barnacle],['🍽️ FOOD',foodTotal(s)],['💧',s.res.water],
    ['🧶',s.res.rope],['🛖',s.res.thatch],['🛡️',s.res.shellPlate],['🍲',s.res.ration],['🔧',s.res.tools],['⚓',s.res.anchorKit]];
  $('resbar').innerHTML =
    items.map(([ic,v])=>`<span>${ic} <b>${fmt(v)}</b></span>`).join('') +
    `<span>🐋 HOST <b>${Math.round(s.host.health)}</b> armor <b>${Math.round(s.host.armor)}</b></span>` +
    `<span>👥 <b>${s.colonists.length}/${housing(s)}</b></span>` +
    `<span>📅 DAY <b>${s.day}</b> · ${b.name} (${BIOME_DAYS-s.biomeDay}d left)</span>` +
    `<span>🌱 growth <b>${Math.floor(s.host.growth)}/500</b></span>`;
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
      const b=BUILDINGS[p.building];
      el.innerHTML=`<div>${b.desc}</div><div>Staff: ${p.staff.length}/${b.staff}</div>`+
        `<div class="crow"><span>Workers</span><span><button id="stMinus">−</button> <button id="stPlus">+</button></span></div>`+
        `<button id="demolish">Demolish</button>`;
      $('stPlus').onclick=()=>cb.staff(1); $('stMinus').onclick=()=>cb.staff(-1); $('demolish').onclick=()=>cb.demolish();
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
  html+='<div style="margin-top:6px"><b>Colonists</b></div>';
  for(const c of s.colonists){
    html+=`<div class="crow"><span>${c.name} · mood ${c.mood}${c.sick>30?' 🤒':''}</span><select data-job="${c.id}">${JOBS.map(j=>`<option ${j===c.job?'selected':''}>${j}</option>`).join('')}</select></div>`;
  }
  html+=`<div style="margin-top:6px"><button id="hookDepth">💥 Depth Charge (rewarded hook)</button> <button id="hookSong">🎵 Leviathan Song (rewarded hook)</button></div>`;
  el.innerHTML=html;
  el.querySelectorAll('[data-h]').forEach(btn=>btn.onclick=()=>{ const [k,d]=btn.dataset.h.split('|'); cb.harvest(k,+d); });
  el.querySelectorAll('[data-job]').forEach(sel=>sel.onchange=()=>cb.job(+sel.dataset.job, sel.value));
  $('hookDepth').onclick=()=>cb.hook('depth');
  $('hookSong').onclick=()=>cb.hook('song');
}
export function showModal(title, bodyHtml, buttons){
  $('mTitle').textContent=title; $('mBody').innerHTML=bodyHtml;
  const bb=$('mBtns'); bb.innerHTML='';
  buttons.forEach(([label,fn])=>{ const b=document.createElement('button'); b.textContent=label; b.onclick=()=>{ $('modal').style.display='none'; fn&&fn(); }; bb.appendChild(b); bb.appendChild(document.createTextNode(' ')); });
  $('modal').style.display='flex';
}
export function steerModal(s, onSteer){
  const [a,b]=s.nextBiomes;
  showModal('🧭 CHOOSE THE NEXT BIOME',
    `<div class="big">Leaving ${s.summary?s.summary.from:''} — host health ${s.summary?s.summary.health:''}, crew ${s.summary?s.summary.pop:''}.</div>
     <p>Steering costs <b>20 food</b>. Without steering, the Leviathan chooses at random (50/50).</p>
     <p><b>${BIOMES[a].name}</b> — ${BIOMES[a].desc}<br><b>${BIOMES[b].name}</b> — ${BIOMES[b].desc}</p>`,
    [[`Steer → ${BIOMES[a].name} (−20 food)`,()=>onSteer(a,true)],
     [`Steer → ${BIOMES[b].name} (−20 food)`,()=>onSteer(b,true)],
     ['Let the beast choose (free)',()=>onSteer(Math.random()<0.5?a:b,false)]]);
}
