// state.js — constants + fresh game state for Leviathan's Wake.
// TODO(CrazyGames SDK, at registration): read `locale` from SDK system info and
// localize strings; fallback is English ('en'). All shipped text is English-only.
export const LOCALE = 'en';
export const VERSION = 6;
export const DAY_SECONDS = 105;         // 1 game day at x1 (MiMo round 1)
export const BIOME_DAYS = 4;            // 4 days per biome
export const COLS = 10, ROWS = 2;       // plots along the back
export const START_PLOTS = 8;
export const GROWTH_PER_ZONE = 500;     // host health earned -> +1 plot
export const HOST_MAX_BASE = 100;       // NG+: +30 per level
export const HOST_REGEN = 2;            // health regained per day
export const ARMOR_FLOOR = 12;          // armor never drops below this
export const ARMOR_BASE = 60;           // NG+: +15 per level
export const STORM_TELEGRAPH = 20;      // seconds of warning before a storm hits
export const PARASITE_TELEGRAPH = 20;   // seconds of warning before a parasite latches
export const HOOKS_AFTER = 180;         // no ad hooks in the first 180s of play
export const FIRST_STORM_DAY = 4;       // MiMo r2: no storm before day 4
export const STORM_CAP_DAYS = 3;        // MiMo r2/r3: one storm ≤ 3 days of CURRENT surplus (recalc daily from EMA, heal cost 2 food/HP)
// MiMo r3: storm level distribution shifts with NG (late/NG-high: Lv1 30% / Lv2 45% / Lv3 25%)
export function stormLevelDist(ng){ return ng>=2 ? [0.30,0.45,0.25] : ng===1 ? [0.45,0.35,0.20] : [0.60,0.30,0.10]; }
export const OVERGROWTH_ARMOR = 55;     // MiMo r3: armor above this slows growth 10% (anti camp-armor)
export const FEED_FULL_PER_DAY = 3;     // MiMo r2: first 3 feeds/day heal full, then diminishing
export const FEED_HEAL = 15, FEED_HEAL_DIM = 8;
export const SCARE_COST = 25, SCARE_CHANCE = 0.6;  // skiff scare-off: 25 food, 60%
export const SKIFF_CRATES = 5, SKIFF_SAVE_BASE = 2; // cargo choice: save 2 of 5 crates
export function hostMax(s){ return HOST_MAX_BASE + 30*(s.ng||0); }
export function threatMul(s){ return 1 + 0.2*(s.ng||0); }  // NG+ threat +20%/level
export function yieldMul(s){ return 1 + 0.38*(s.ng||0); }  // NG+ yields +38%/level (MiMo r3: tuned so measured net yield lands +25–30%/ng)
export function healthFrac(s){ return s.host.health / hostMax(s); }
export function scoreOf(s){ return (s.visited||[0]).length*1000 + Math.round(s.host.health)*10 + s.day; }

export const RES = ['krill','kelp','barnacle','driedKrill','rope','thatch','shellPlate','kelpPaste','ration','tools','anchorKit','water'];
export const RES_LABEL = {krill:'Krill',kelp:'Kelp',barnacle:'Barnacle',driedKrill:'Dried Krill',rope:'Rope',thatch:'Thatch',shellPlate:'Shell Plate',kelpPaste:'Kelp Paste',ration:'Ration Block',tools:'Metal Tools',anchorKit:'Anchor Kit',water:'Fresh Water'};

export const BUILDINGS = {
  tent:    {name:'Crew Tent',     icon:'⛺', cost:{thatch:4,rope:2}, staff:0, desc:'Houses +2 colonists. Warmth + rest.'},
  rack:    {name:'Drying Rack',   icon:'🐟', cost:{thatch:3},        staff:1, desc:'Krill ×3 → Dried Krill ×2'},
  loom:    {name:'Rope Loom',     icon:'🧶', cost:{thatch:2,rope:1}, staff:1, desc:'Kelp ×3 → Rope ×2 + Thatch ×1'},
  vat:     {name:'Kelp Vat',      icon:'🫙', cost:{shellPlate:2},    staff:1, desc:'Kelp ×2 → Kelp Paste ×1'},
  shell:   {name:'Shell Forge',   icon:'🐚', cost:{barnacle:4},      staff:1, desc:'Barnacle ×2 → Shell Plate ×1'},
  galley:  {name:'Galley',        icon:'🍲', cost:{shellPlate:3,rope:2}, staff:1, desc:'Dried Krill + Kelp Paste → Ration Block'},
  vent:    {name:'Vent Forge',    icon:'🌋', cost:{shellPlate:4,rope:2}, staff:1, desc:'Vent Heat → Metal Tools (needs Vent Fields)'},
  anchor:  {name:'Anchor Post',   icon:'⚓', cost:{rope:4,shellPlate:2}, staff:1, desc:'Rope ×2 + Shell ×1 → Anchor Kit'},
  tower:   {name:'Watchtower',    icon:'🗼', cost:{thatch:4,shellPlate:2}, staff:1, desc:'Guards repel Rival Skiffs'},
  trough:  {name:'Feed Trough',   icon:'🪣', cost:{thatch:2},        staff:1, desc:'Tender feeds Leviathan: 30 food → +15 health'},
  brazier: {name:'Brazier',       icon:'🔥', cost:{shellPlate:1},    staff:0, desc:'Warmth for nearby plots'},
  cistern: {name:'Rain Cistern',  icon:'💧', cost:{shellPlate:2,thatch:2}, staff:0, desc:'Collects fresh water in rain/storm'},
};

export const RECIPES = {
  rack:  {in:{krill:3}, out:{driedKrill:2}, cycle:8},
  loom:  {in:{kelp:3}, out:{rope:2,thatch:1}, cycle:9},
  vat:   {in:{kelp:2}, out:{kelpPaste:1}, cycle:7},
  shell: {in:{barnacle:2}, out:{shellPlate:1}, cycle:10},
  galley:{in:{driedKrill:1,kelpPaste:1}, out:{ration:1}, cycle:8},
  vent:  {in:{}, out:{tools:1}, cycle:14, needsBiome:'vent'},
  anchor:{in:{rope:2,shellPlate:1}, out:{anchorKit:1}, cycle:12},
};

export const BIOMES = [
  {id:'shoals', name:'Calm Shoals',    sky:['#7ec8e3','#cfeef7'], sea:'#1d7ea6', yields:{krill:1,kelp:1,barnacle:0.6}, hazard:'none',  desc:'Gentle water. Learn the ropes.'},
  {id:'bloom',  name:'Krill Bloom',    sky:['#f2b8c6','#ffe3ec'], sea:'#2a6f97', yields:{krill:2.2,kelp:0.7,barnacle:0.5}, hazard:'none', desc:'The sea turns pink with food.'},
  {id:'kelp',   name:'Kelp Forest',    sky:['#9fd8b4','#e6f7e0'], sea:'#14665a', yields:{krill:0.7,kelp:2.2,barnacle:0.8}, hazard:'parasite', desc:'Rich kelp. Things hide in it.'},
  {id:'vent',   name:'Vent Fields',    sky:['#f7c59f','#ffe8d6'], sea:'#7a4a2b', yields:{krill:0.8,kelp:0.6,barnacle:1.6}, hazard:'storm', desc:'Geothermal vents. Forge metal here.'},
  {id:'storm',  name:'Storm Reach',    sky:['#5b6b8c','#a8b6cc'], sea:'#274b73', yields:{krill:1.2,kelp:1.2,barnacle:1.2}, hazard:'storm', desc:'Rich and violent. Armor matters.'},
  {id:'reef',   name:'Parasite Reef',  sky:['#c9b8e8','#efe6ff'], sea:'#4a3a7a', yields:{krill:1.4,kelp:1.4,barnacle:2}, hazard:'parasite', desc:'Barnacle heaven. Keep tenders ready.'},
  {id:'ruins',  name:'Sunken Ruins',   sky:['#e8d8a8','#fdf3d0'], sea:'#8a6d3b', yields:{krill:1,kelp:1,barnacle:1.4}, hazard:'skiff', desc:'Old wrecks. Rival skiffs prowl here.'},
];

export const NAMES = ['Mara','Jonah','Sable','Petra','Ilya','Noor','Cas','Wren','Tomas','Asha','Bruno','Lina','Emeka','Ruth','Silas','Odette','Kofi','Mira','Hale','Ines'];
export const JOBS = ['Harvester','Builder','Cook','Smith','Guard','Tender'];
export const TRAITS = [
  {name:'Strong Arms', job:'Harvester', mul:1.35, desc:'Harvests +35%'},
  {name:'Deft Hands',  job:'Builder',   mul:1.35, desc:'Builds & works +35%'},
  {name:'Sea Cook',    job:'Cook',      mul:1.35, desc:'Cooks +35%'},
  {name:'Keen Smith',  job:'Smith',     mul:1.35, desc:'Forges +35%'},
  {name:'Sharp Eye',   job:'Guard',     mul:1.35, desc:'Guards +35%'},
  {name:'Gentle Soul', job:'Tender',    mul:1.35, desc:'Tends +35%'},
  {name:'Hardy',       job:null,        mul:1,    desc:'Needs decay 30% slower'},
  {name:'Cheerful',    job:null,        mul:1,    desc:'Mood +15, crew mood +3'},
];
export const LAWS = [
  {id:'openNets',  name:'Open Nets',    desc:'Harvest +25%, but the host loses 4 health/day.'},
  {id:'closedNets',name:'Closed Nets',  desc:'Harvest −10%, armor regrows 3× faster.'},
  {id:'fullBellies',name:'Full Bellies',desc:'Crew eats 25% more, works 20% faster.'},
  {id:'thinRations',name:'Thin Rations',desc:'Crew eats 30% less, mood −10.'},
  {id:'shellTax',  name:'Shell Tax',    desc:'+2 Shell Plate/day, barnacle harvest −30%.'},
  {id:'feastDay',  name:'Feast Day',    desc:'Every 4th day: +10 host health, −15 food.'},
];
export const FINAL_SEA = 'The Calm Beyond';

export function mulberry32(seed){let a=seed>>>0;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}

// Building unlocks: only the first 3 are available at start; the rest unlock gradually.
export const UNLOCKS = {
  tent:null, rack:null, trough:null,
  loom:{day:2}, shell:{day:3}, brazier:{day:4}, galley:{day:5}, cistern:{day:6},
  vat:{biome:1}, vent:{biome:3}, anchor:{biome:4}, tower:{biome:6},
};
export function unlocked(s,key){
  const u=UNLOCKS[key]; if(!u) return true;
  if(u.day!=null) return s.day>=u.day;
  if(u.biome!=null) return (s.visited||[0]).includes(u.biome) || s.biomeIdx===u.biome;
  return true;
}
export function unlockHint(key){
  const u=UNLOCKS[key]; if(!u) return '';
  if(u.day!=null) return `Unlocks day ${u.day}`;
  return `Unlocks in ${BIOMES[u.biome].name}`;
}

export function freshState(seed, ng=0){
  const rng = mulberry32(seed);
  const plots = [];
  for(let r=0;r<ROWS;r++) for(let c=0;c<COLS;c++) plots.push({c,r,unlocked:false,building:null,progress:0,staff:[]});
  for(let i=0;i<START_PLOTS;i++) plots[i].unlocked = true;
  const colonists = [];
  for(let i=0;i<6;i++) colonists.push({id:i,name:NAMES[i],job:'Harvester',trait:i%TRAITS.length,skill:1,xp:0,x:0.15+i*0.08,y:0,tx:0.15+i*0.08,food:80,water:80,warmth:70,rest:80,mood:70,sick:0,task:'idle',carry:null,griefDay:0});
  const res = {}; RES.forEach(k=>res[k]=0);
  Object.assign(res,{krill:20,kelp:14,barnacle:6,thatch:8,rope:4,water:30,driedKrill:6});
  return {
    version:VERSION, seed, rngState:seed, ng,
    day:1, dayT:0, speed:1, paused:false, playT:0,
    biomeIdx:0, biomeDay:0, nextBiomes:[1,2],
    res, plots, colonists, nextId:6,
    host:{health:70, growth:0, armor:ARMOR_BASE+15*ng},
    nodes:{krill:{bio:100},kelp:{bio:100},barnacle:{bio:100}},
    harvestAssign:{krill:2,kelp:2,barnacle:1},
    feed:[], event:null, parasite:null, parasiteWarn:null, stormWarn:0, storm:null, lastStormDay:-9, skiff:null,
    hooks:{depthCharge:0, song:0, foodCrate:0, warmFront:0, revive:0, doubleChest:0, midgame:0},
    reviveDay:0, lastDead:null, epitaph:null,
    // MiMo r3: surplus EMA seed scales with NG yields so the storm cap is never flat across NG
    feedsToday:0, surplusPerDay:12.8*(1+0.38*ng), _foodAtDayStart:6, _foodEatenToday:0, forcedDriftDay:0,
    laws:[], lawChoice:null, visited:[0], won:false,
    schoolT:0, wreckT:0, bigStormWarn:0,
    goal:null, goalDay:0, tut:0, fx:[], chapter:null, chest:null, away:null,
    // MiMo r3 economy instrumentation: growthLockDays / feedFood / skiffFood explain NG+ yield gaps
    stats:{harvested:0,produced:0,biomes:0,storms:0,skiffs:0,parasites:0,feeds:0,builds:0,dives:0,growthLockDays:0,feedFood:0,skiffFood:0},
    summary:null, over:false, daily:false,
  };
}
