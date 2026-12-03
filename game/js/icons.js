// icons.js — MiMo UI Spec v3.0 §4: duotone-lite icon set. Grid 24×24, stroke 1.75,
// round cap/join, at most ONE filled accent per icon (--bio/--amber/--danger by context),
// default stroke --ink-2 (via currentColor). 31 spec icons: resources 7, host 4, threats 3,
// jobs 6, navigation 3, UI/meta 8 (+ legacy building/resource glyphs kept for build menu).
const P = {
  // --- resources ---
  krill: '<path d="M6 15c-1.5-3 .5-7 4-8.5C13.5 5 18 7 19 10.5c.8 2.8-.8 5.5-3.5 6.5-2 .7-4.5.3-6-1.2"/><path d="M6 15l-2.5 3.5M6 15l1 4M9.5 15.5L8 19.5"/><circle cx="15.5" cy="10" r="1" fill="currentColor" stroke="none"/><path d="M17 6.5c1.5-1.5 3.5-2 5-1.5"/>',
  kelp: '<path d="M7 21c-2-4 2-6 0-10C5.5 8 7 5 6 3M12 21c-2-5 2.5-7 .5-11C11 7 12.5 4.5 12 2.5M17 21c-1.5-3.5 1.5-5.5.5-9C16.8 9.5 18 7 17.5 5"/>',
  barnacle: '<path d="M5 19l3-9h8l3 9z"/><path d="M8.5 13.5h7M9.8 10h4.4"/><path d="M4 21h16"/>',
  water: '<path d="M12 3c3.5 4.5 6 7.8 6 11a6 6 0 1 1-12 0c0-3.2 2.5-6.5 6-11z"/><path d="M9.5 14a2.5 2.5 0 0 0 2.5 2.5"/>',
  driedKrill: '<path d="M3 12c3-3.5 7-5 10.5-4L20 5l-1 4c.8 1 .8 5 0 6l1 4-6.5-3C10 17 6 15.5 3 12z"/><circle cx="8" cy="11" r="1" fill="currentColor" stroke="none"/><path d="M12 8.5c1 2.3 1 4.7 0 7"/>',
  kelpPaste: '<path d="M7 5h10M8 5v3c0 1-1.5 1.5-1.5 3v8a2.5 2.5 0 0 0 2.5 2.5h6A2.5 2.5 0 0 0 17.5 19v-8c0-1.5-1.5-2-1.5-3V5"/><path d="M6.5 13h11"/>',
  rope: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="3.5"/><path d="M17 17l3.5 3.5"/>',
  thatch: '<path d="M4 20L12 5l8 15"/><path d="M7.5 20L12 11l4.5 9M9.5 15.5h5"/>',
  shellPlate: '<path d="M12 3l7 2.5V12c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V5.5z"/><path d="M8.5 12a3.5 3.5 0 0 1 7 0M12 8.5v7"/>',
  ration: '<path d="M4 12h16a8 8 0 0 1-16 0z"/><path d="M7 9c1.5-1.8 3.5-2 5-.5M12 8.5c1.5-1.8 3.5-2 5-.5"/><path d="M8 21h8"/>',
  tools: '<path d="M14.5 6.5a4 4 0 0 1 5-4l-2.8 2.8 1.3 2.7 2.8-1.3a4 4 0 0 1-5 4L7 19.5a2.1 2.1 0 0 1-3-3z"/>',
  anchorKit: '<circle cx="12" cy="5" r="2.2"/><path d="M12 7.2V21M5 13H2.5c0 4.5 4.2 8 9.5 8s9.5-3.5 9.5-8H19M8.5 10.5h7"/>',
  // --- buildings ---
  tent: '<path d="M3 20L12 5l9 15z"/><path d="M12 12l-3.5 8h7z"/>',
  rack: '<path d="M4 21V6M20 21V6M4 8h16M4 13h16"/><path d="M8 8v2.5M12 8v2.5M16 8v2.5"/><path d="M7 13c1-1 2-1 3 0M11 13c1-1 2-1 3 0M15 13c1-1 2-1 3 0"/>',
  loom: '<path d="M5 4h14M5 20h14M7 4v16M17 4v16"/><path d="M7 8h10M7 12h10M7 16h10"/>',
  vat: '<path d="M7 5h10M8 5v3c0 1-1.5 1.5-1.5 3v8a2.5 2.5 0 0 0 2.5 2.5h6A2.5 2.5 0 0 0 17.5 19v-8c0-1.5-1.5-2-1.5-3V5"/><path d="M6.5 13c2 1.2 3.5-1.2 5.5 0s3.5-1.2 5.5 0"/>',
  shell: '<path d="M5 19l3-9h8l3 9z"/><path d="M12 10v9M8.5 14.5h7"/><path d="M16 4l4 4M20 4l-2 2"/>',
  galley: '<path d="M5 11h14v3a6 6 0 0 1-6 6h-2a6 6 0 0 1-6-6z"/><path d="M3 11h18M9 7c0-1.5 1-1.5 1-3M14 7c0-1.5 1-1.5 1-3"/>',
  vent: '<path d="M12 3c1 3.5-3 5-3 8.5A4.5 4.5 0 0 0 13.5 16C15 14.5 15.5 12 14 10c2 1.5 3.5 3.5 3.5 6A5.5 5.5 0 0 1 12 21.5 5.5 5.5 0 0 1 6.5 16C6.5 10 11 8 12 3z"/>',
  anchor: '<circle cx="12" cy="4.5" r="1.8"/><path d="M12 6.3V20M5 12.5H3c0 4 4 7.5 9 7.5s9-3.5 9-7.5h-2M8.5 9.5h7"/>',
  tower: '<path d="M8 21V8M16 21V8M6 8h12l-1.5-3.5h-9z"/><path d="M12 4.5V2M12 2l3 1-3 1"/><path d="M10 21v-4h4v4"/>',
  trough: '<path d="M5 9h14l-1.8 9a2 2 0 0 1-2 1.6H8.8a2 2 0 0 1-2-1.6z"/><path d="M4 9h16M9 5.5c1-1.5 5-1.5 6 0"/>',
  brazier: '<path d="M4 13h16a8 5.5 0 0 1-16 0z"/><path d="M9 20l-1.5 1.5M15 20l1.5 1.5M12 18.5V21"/><path d="M12 11c.8-2-1.5-3-1.5-5 2 .8 3.5 2.5 3.5 4.5A3 3 0 0 1 8 10.5C8 8 10 6.5 12 6z"/>',
  cistern: '<path d="M6 6h12v13a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z"/><path d="M6 10h12M6 16h12"/><path d="M12 6V3.5M9 3.5h6"/>',
  // --- threats ---
  storm: '<path d="M6 16a4.5 4.5 0 0 1-.5-9A6 6 0 0 1 17 5.5 4.8 4.8 0 0 1 18.5 15H7"/><path d="M12.5 14L10 19h3l-1.5 3.5" stroke-width="2"/>',
  greatStorm: '<path d="M5 5h11M8 9h11M6 13h10M9 17h7"/><path d="M17 20.5a2 2 0 1 1-2-2"/>',
  skiff: '<path d="M4 16l1.5 3h13L20 16z"/><path d="M12 16V4M12 4l6 8h-6M12 4L6.5 11H12"/>',
  parasite: '<circle cx="12" cy="13" r="5"/><path d="M12 8V5M8 5.5L6.5 3M16 5.5L17.5 3M7.5 11L3.5 9.5M16.5 11l4-1.5M7.8 16L4 17.5M16.2 16l3.8 1.5M12 10v6"/>',
  calm: '<path d="M2 9c2.5-2 5-2 7.5 0s5 2 7.5 0 4-1.8 5-.5M2 15c2.5-2 5-2 7.5 0s5 2 7.5 0 4-1.8 5-.5"/>',
  warn: '<path d="M12 4L21 20H3z"/><path d="M12 10v4.5"/><circle cx="12" cy="17" r=".6" fill="currentColor" stroke="none"/>',
  // --- UI ---
  food: '<path d="M6 3v7a2 2 0 0 0 2 2v9M6 3v4M10 3v4M8 3v4"/><path d="M17 3c-1.5 2-2 4.5-2 7 0 1.5 1 2 2 2v9"/>',
  host: '<path d="M2 14c2-4 6-6.5 10-6.5 3 0 5.5 1.5 7 4l3-2.5c.3 3.5-1 7-3.5 9-3 2.4-8 2.6-12 .5C4 17.2 2.5 15.8 2 14z"/><circle cx="17.5" cy="12.5" r="1" fill="currentColor" stroke="none"/><path d="M8 6c.5-1.5 2-2.5 3.5-2.5"/>',
  crew: '<circle cx="9" cy="8.5" r="3"/><path d="M3.5 20c.5-3.5 2.7-5 5.5-5s5 1.5 5.5 5"/><circle cx="17" cy="9.5" r="2.5"/><path d="M16 15c2.3 0 4 1.3 4.5 5"/>',
  day: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.5 5.5l1.8 1.8M16.7 16.7l1.8 1.8M18.5 5.5l-1.8 1.8M7.3 16.7l-1.8 1.8"/>',
  growth: '<path d="M12 21v-8"/><path d="M12 13c0-3.5-2.5-5.5-6.5-5.5 0 4 2 6 6.5 5.5zM12 11c0-3 2-4.8 5.5-4.8 0 3.5-1.8 5.2-5.5 4.8z"/>',
  laws: '<path d="M6 3h11a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6z"/><path d="M6 3a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2M9 8h6M9 12h6"/>',
  goal: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/>',
  pause: '<path d="M8 5v14M16 5v14" stroke-width="2.6"/>',
  play: '<path d="M7 4.5v15l13-7.5z"/>',
  sound: '<path d="M4 10v4h3.5L13 18.5v-13L7.5 10z"/><path d="M16.5 9.5a4 4 0 0 1 0 5M19 7a7.5 7.5 0 0 1 0 10"/>',
  mute: '<path d="M4 10v4h3.5L13 18.5v-13L7.5 10z"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5"/>',
  harvest: '<path d="M4 10h16l-1.8 9a2 2 0 0 1-2 1.6H7.8a2 2 0 0 1-2-1.6z"/><path d="M8 10c0-3.5 1.8-6 4-6s4 2.5 4 6"/>',
  staff: '<circle cx="12" cy="8" r="3.2"/><path d="M5.5 20c.6-3.8 3.2-5.5 6.5-5.5s5.9 1.7 6.5 5.5"/>',
  upgrade: '<path d="M12 20V6M6 11l6-6 6 6"/>',
  demolish: '<path d="M5 7h14M9 7V4.5h6V7M7 7l1 13h8l1-13M10 11v5M14 11v5"/>',
  lock: '<rect x="6" y="11" width="12" height="9" rx="1.5"/><path d="M9 11V8a3 3 0 0 1 6 0v3"/><circle cx="12" cy="15.5" r="1.2" fill="currentColor" stroke="none"/>',
  check: '<path d="M4.5 12.5l5 5L19.5 7"/>',
  crate: '<path d="M4 8l8-4 8 4v8l-8 4-8-4z"/><path d="M4 8l8 4 8-4M12 12v8"/>',
  scare: '<path d="M4 10v4l3 .5V9.5zM7 9.5L18 5v13l-11-3.5"/><path d="M9 14.5V19a1.5 1.5 0 0 0 3 0v-3.7"/>',
  chest: '<path d="M4 10h16v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19z"/><path d="M4 10c0-3 3.5-5 8-5s8 2 8 5M10.5 10v3.5h3V10"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5L13.5 13.5 8.5 15.5 10.5 10.5z"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 6.5 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>',
  music: '<path d="M9 18V6l10-2v11"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="15" r="2.5"/>',
  warm: '<path d="M10 4a2 2 0 0 1 4 0v9.3a4.5 4.5 0 1 1-4 0z"/><circle cx="12" cy="17.5" r="1.6" fill="currentColor" stroke="none"/>',
  depth: '<circle cx="12" cy="12" r="3.5"/><path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4M5 5l2.8 2.8M16.2 16.2L19 19M19 5l-2.8 2.8M7.8 16.2L5 19"/>',
  sick: '<path d="M10 4a2 2 0 0 1 4 0v9.3a4.5 4.5 0 1 1-4 0z"/><path d="M12 8v6"/>',
  candle: '<path d="M9 21h6M10 21v-8h4v8"/><path d="M12 13c1.2-1.8 1.2-3.5 0-5.5-1.2 2-1.2 3.7 0 5.5z"/>',
  work: '<path d="M14.5 6.5a4 4 0 0 1 5-4l-2.8 2.8 1.3 2.7 2.8-1.3a4 4 0 0 1-5 4L7 19.5a2.1 2.1 0 0 1-3-3z"/>',
  basket: '<path d="M4 10h16l-1.8 9a2 2 0 0 1-2 1.6H7.8a2 2 0 0 1-2-1.6z"/><path d="M8 10c0-3.5 1.8-6 4-6s4 2.5 4 6"/>',
};

// Resource key -> icon name (identity for most; a few share a glyph family).
export const RES_ICON = {krill:'krill',kelp:'kelp',barnacle:'barnacle',water:'water',
  driedKrill:'driedKrill',kelpPaste:'kelpPaste',rope:'rope',thatch:'thatch',
  shellPlate:'shellPlate',ration:'ration',tools:'tools',anchorKit:'anchorKit'};

// --- Spec §4 additions: host 4 / jobs 6 / navigation 3 / UI-meta 8 ---
Object.assign(P, {
  'host-heart': '<path d="M2 12h4l2.5-6 4 12L15 12h7"/><circle cx="21" cy="12" r="1.4" fill="var(--bio)" stroke="none"/>',
  'armor-shell': '<path d="M12 3l7 2.5V12c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V5.5z"/><path d="M8.5 12a3.5 3.5 0 0 1 7 0"/><circle cx="12" cy="15.5" r="1.3" fill="var(--bio)" stroke="none"/>',
  'growth-sprout': '<path d="M12 21v-8"/><path d="M12 13c0-3.5-2.5-5.5-6.5-5.5 0 4 2 6 6.5 5.5zM12 11c0-3 2-4.8 5.5-4.8 0 3.5-1.8 5.2-5.5 4.8z"/><circle cx="12" cy="19" r="1.2" fill="var(--bio)" stroke="none"/>',
  'leviathan-eye': '<path d="M2 12c3-5 6.5-7.5 10-7.5S19 7 22 12c-3 5-6.5 7.5-10 7.5S5 17 2 12z"/><circle cx="12" cy="12" r="3.5"/><circle cx="12" cy="12" r="1.4" fill="var(--bio)" stroke="none"/>',
  'job-gather': '<path d="M12 3v8a5 5 0 0 0 5 5"/><path d="M12 3c2 0 3.5 1.2 4 3"/><circle cx="17" cy="16" r="1.4" fill="var(--amber)" stroke="none"/><path d="M4 21c2.5-1.5 5-1.5 7.5 0M12 21c2.5-1.5 5-1.5 7.5 0"/>',
  'job-craft': '<path d="M13 4l7 7M10 7l7 7-3.5 3.5a2.1 2.1 0 0 1-3-3z"/><path d="M4 20l3-3"/><circle cx="17.5" cy="6.5" r="1.3" fill="var(--amber)" stroke="none"/>',
  'job-tend': '<path d="M7 21v-6c0-4 2-7 5-7s5 3 5 7v6"/><path d="M4 21h16"/><circle cx="12" cy="6" r="1.4" fill="var(--bio)" stroke="none"/>',
  'job-haul': '<path d="M4 8l8-4 8 4v8l-8 4-8-4z"/><path d="M4 8l8 4 8-4M12 12v8"/><circle cx="12" cy="12" r="1.3" fill="var(--amber)" stroke="none"/>',
  'job-guard': '<path d="M12 3v13"/><path d="M12 3l3 4-3 4-3-4z"/><path d="M7 21h10M12 16v5"/><circle cx="12" cy="7" r="1.2" fill="var(--danger)" stroke="none"/>',
  'job-cook': '<path d="M5 11h14v3a6 6 0 0 1-6 6h-2a6 6 0 0 1-6-6z"/><path d="M3 11h18M9 7c0-1.5 1-1.5 1-3M14 7c0-1.5 1-1.5 1-3"/><circle cx="12" cy="15" r="1.3" fill="var(--amber)" stroke="none"/>',
  'steer-compass': '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5L13.5 13.5 8.5 15.5 10.5 10.5z"/><circle cx="12" cy="12" r="1.3" fill="var(--bio)" stroke="none"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/><circle cx="12" cy="12" r="1.2" fill="var(--amber)" stroke="none"/>',
  'play-reward': '<circle cx="12" cy="12" r="9"/><path d="M10 8.5v7l6-3.5z" fill="var(--bio)" stroke="none"/>',
  gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
  'save-check': '<path d="M4.5 12.5l5 5L19.5 7"/><circle cx="19" cy="5" r="1.3" fill="var(--good)" stroke="none"/>',
  'star-score': '<path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1L3.2 9.4l6.1-.8z"/><circle cx="12" cy="11" r="1.3" fill="var(--amber)" stroke="none"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  'storm-cloud': '<path d="M6 16a4.5 4.5 0 0 1-.5-9A6 6 0 0 1 17 5.5 4.8 4.8 0 0 1 18.5 15H7"/><path d="M12.5 14L10 19h3l-1.5 3.5" fill="var(--amber)" stroke="none"/>',
  // MiMo UI Spec v4.0 §A new icons: ad-play, gift, offline-clock (close already above)
  'ad-play': '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9.5v5l4.5-2.5z" fill="var(--jade)" stroke="none"/>',
  gift: '<rect x="4" y="10" width="16" height="4"/><path d="M6 14v7h12v-7M12 10v11"/><path d="M12 10c-4 0-5-1.5-5-3 0-1.2 1-2 2.2-2C11 5 12 7 12 10zM12 10c4 0 5-1.5 5-3 0-1.2-1-2-2.2-2C13 5 12 7 12 10z"/>',
  'offline-clock': '<circle cx="11" cy="13" r="7.5"/><path d="M11 9.5V13l2.5 1.5"/><path d="M16.5 3.5h3l-3 3h3"/>',
});
// Spec icon name → glyph (resources use resIcon keys; keep aliases for §4 names)
export const SPEC_ICONS = ['food','krill','kelp','barnacle','shellPlate','rope','ration',
  'host-heart','armor-shell','growth-sprout','leviathan-eye','storm-cloud','parasite','skiff',
  'job-gather','job-craft','job-tend','job-haul','job-guard','job-cook',
  'steer-compass','anchor','clock','play-reward','pause','sound','mute','gear','save-check','chest','star-score','close'];

export function icon(name, size=18){
  const body = P[name] || P.crate;
  return `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}
export function resIcon(key, size=18){ return icon(RES_ICON[key]||'crate', size); }

// Strip pictographic emoji from log/fx strings at display time (sim.js stays untouched).
const EMOJI_RE = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu;
export function stripEmoji(str){ return String(str).replace(EMOJI_RE,'').replace(/\s{2,}/g,' ').trim(); }
