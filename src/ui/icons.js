// Inline SVG artwork: line-art glyphs for talents and spells, and shaded,
// outlined item pictures for the ten equipment slots. Everything is original
// geometry; `currentColor` carries the rarity colour into gems, cloth and glow.
const P = {
  flame: '<path d="M12 2c2 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 3-7 1 2 2 3 3 3 0-3-1-5 0-7z"/>',
  meteor: '<circle cx="15" cy="15" r="5"/><path d="M3 3l7 7M9 3l4 5M3 9l5 4"/>',
  snow: '<path d="M12 2v20M3.3 7l17.4 10M20.7 7L3.3 17M12 6l-2-2M12 6l2-2M12 18l-2 2M12 18l2 2"/>',
  bolt: '<path d="M13 2L5 14h6l-2 8 9-13h-6z"/>',
  spiral: '<path d="M12 12c0-2 3-2 3 0s-4 4-6 1 1-8 5-7 7 6 4 10-10 5-13 0"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3"/>',
  blade: '<path d="M12 2l3 7-3 13-3-13zM7 11h10"/>',
  expand: '<circle cx="12" cy="12" r="3"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5M12 2l-2 2M12 2l2 2M12 22l-2-2M12 22l2-2M2 12l2-2M2 12l2 2M22 12l-2-2M22 12l-2 2"/>',
  drop: '<path d="M12 2c4 6 7 9 7 13a7 7 0 0 1-14 0c0-4 3-7 7-13z"/>',
  star: '<path d="M12 2l3 7h7l-5.5 4.5 2 7.5-6.5-4.5-6.5 4.5 2-7.5L2 9h7z"/>',
  ground: '<path d="M2 21h20M6 21c0-4 2-4 2-8 2 2 3 4 3 8M13 21c0-5 3-6 3-11 2 3 3 6 3 11"/>',
  eye: '<path d="M2 12c3-6 17-6 20 0-3 6-17 6-20 0z"/><circle cx="12" cy="12" r="3"/>',
  ring: '<circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="9"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  shards: '<path d="M12 2l2 8-2 3-2-3zM3 21l6-7 3 1-1 3zM21 21l-6-7-3 1 1 3z"/>',
  chain: '<path d="M3 5l6 4-3 3 6 4-3 3 5 3M13 3l5 4-3 3 6 4"/>',
  bolt2: '<path d="M9 2L3 12h4l-2 8 7-11H8zM18 4l-5 8h4l-2 8 7-11h-4z"/>',
  dash: '<path d="M4 6l7 6-7 6M13 6l7 6-7 6"/>',
  skull: '<path d="M5 11a7 7 0 1 1 14 0v4l-3 2v4H8v-4l-3-2z"/><circle cx="9.5" cy="11" r="1.6"/><circle cx="14.5" cy="11" r="1.6"/>',
  heart: '<path d="M12 21C5 15 2 11 4.5 7.5 7 4 11 5.5 12 8c1-2.5 5-4 7.5-.5C22 11 19 15 12 21z"/>',
  leech: '<path d="M12 21C5 15 2 11 4.5 7.5 7 4 11 5.5 12 8c1-2.5 5-4 7.5-.5C22 11 19 15 12 21z"/><path d="M12 10v6M9 13h6"/>',
  shield: '<path d="M12 2l8 3v6c0 5-3 9-8 11-5-2-8-6-8-11V5z"/>',
  flask: '<path d="M9 2h6M10 2v6l-5 10a3 3 0 0 0 3 4h8a3 3 0 0 0 3-4l-5-10V2M7 15h10"/>',
};

export const icon = (name, cls = '') => `<svg class="ico ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${P[name] || P.star}</svg>`;

export const SKILL_ICON = {
  flame: 'flame', hellfire: 'meteor', frost: 'snow', lightning: 'bolt', vortex: 'spiral', ascend: 'sun',
  f1: 'blade', f2: 'expand', f3: 'drop', f4: 'star', f5: 'ground', f6: 'eye',
  c1: 'blade', c2: 'expand', c3: 'clock', c4: 'shards', c5: 'star', c6: 'ring',
  s1: 'blade', s2: 'chain', s3: 'clock', s4: 'drop', s5: 'bolt2', s6: 'star',
  v1: 'blade', v2: 'dash', v3: 'expand', v4: 'clock', v5: 'skull', v6: 'leech',
  o1: 'shield', o2: 'heart', o3: 'drop', o4: 'flask', o5: 'star', o6: 'leech',
};

/** The four-armed silhouette behind the equipment slots. */
export const DOLL = `<svg class="dollfig" viewBox="0 0 120 170" aria-hidden="true"><g fill="#07060a" stroke="#1c1722" stroke-width="1.5">
  <path d="M60 8c8 0 13 6 13 14s-5 15-13 15-13-7-13-15S52 8 60 8z"/>
  <path d="M47 16l-9-9 4 14zM73 16l9-9-4 14z"/>
  <path d="M42 42h36l9 14 16 22-6 5-17-17 3 30 8 62H76l-10-48h-12l-10 48H29l8-62 3-30-17 17-6-5 16-22z"/>
  <path d="M38 60L12 52l-3 7 27 14zM82 60l26-8 3 7-27 14z"/>
</g></svg>`;

// ---------- item pictures ----------
// shared gradients, added to the page once and referenced by every item picture
const DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
  <linearGradient id="igGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0b0"/><stop offset="0.45" stop-color="#d9a53a"/><stop offset="1" stop-color="#6e4a12"/></linearGradient>
  <linearGradient id="igSteel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eef2f6"/><stop offset="0.5" stop-color="#9aa3ad"/><stop offset="1" stop-color="#3d434b"/></linearGradient>
  <linearGradient id="igLeather" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b88455"/><stop offset="0.55" stop-color="#7a4f2c"/><stop offset="1" stop-color="#3a2212"/></linearGradient>
  <linearGradient id="igWood" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a5a30"/><stop offset="0.5" stop-color="#5c3a1c"/><stop offset="1" stop-color="#2e1c0c"/></linearGradient>
  <linearGradient id="igShade" x1="0" y1="0" x2="0.6" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.28"/><stop offset="0.4" stop-color="#000" stop-opacity="0.05"/><stop offset="1" stop-color="#000" stop-opacity="0.62"/></linearGradient>
  <radialGradient id="igOrb" cx="0.36" cy="0.3" r="0.8"><stop offset="0" stop-color="#fff" stop-opacity="0.95"/><stop offset="0.25" stop-color="#fff" stop-opacity="0.25"/><stop offset="0.7" stop-color="#000" stop-opacity="0.1"/><stop offset="1" stop-color="#000" stop-opacity="0.7"/></radialGradient>
  <radialGradient id="igGlow"><stop offset="0" stop-color="#fff" stop-opacity="0.9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
</defs></svg>`;
if (typeof document !== 'undefined' && !document.getElementById('igGold')) document.body.insertAdjacentHTML('beforeend', DEFS);

const O = 'stroke="#0c0a0d" stroke-width="1.4" stroke-linejoin="round"';
const gem = (d, hi) => `<path d="${d}" fill="currentColor" ${O}/><path d="${d}" fill="url(#igShade)"/><path d="${hi}" fill="#fff" opacity="0.7"/>`;
const ART = {
  ring: `<ellipse cx="24" cy="30" rx="12.5" ry="11.5" fill="none" stroke="#0c0a0d" stroke-width="8"/><ellipse cx="24" cy="30" rx="12.5" ry="11.5" fill="none" stroke="url(#igGold)" stroke-width="5.4"/>
    <path d="M14 24c2-4 6-6 10-6" fill="none" stroke="#fff6cf" stroke-width="1.2" opacity="0.8"/><path d="M17 15h14l-2 6H19z" fill="url(#igGold)" ${O}/>
    ${gem('M24 3l8 8-8 9-8-9z', 'M24 5.5l4 5-4 2z')}`,
  amulet: `<path d="M7 4c1 15 7 22 17 25c10-3 16-10 17-25" fill="none" stroke="#0c0a0d" stroke-width="4.4"/><path d="M7 4c1 15 7 22 17 25c10-3 16-10 17-25" fill="none" stroke="url(#igGold)" stroke-width="2.4" stroke-dasharray="3.2 1.6"/>
    <path d="M24 24l10 10-10 11-10-11z" fill="url(#igGold)" ${O}/>${gem('M24 28.5l5.5 5.5-5.5 6.5-5.5-6.5z', 'M24 30.5l2.6 3.4-2.6 1.4z')}<circle cx="24" cy="25" r="2" fill="url(#igGold)" ${O}/>`,
  cloak: `<path d="M13 7h22l9 33-7-3-5 6-8-4-8 4-5-6-7 3z" fill="currentColor" ${O}/><path d="M13 7h22l9 33-7-3-5 6-8-4-8 4-5-6-7 3z" fill="url(#igShade)"/>
    <path d="M19 12l-4 26M24 13v26M29 12l4 26" fill="none" stroke="#000" stroke-opacity="0.35" stroke-width="1.3"/>
    <path d="M12 6c4 7 20 7 24 0l1 4c-6 7-20 7-26 0z" fill="url(#igGold)" ${O}/><circle cx="24" cy="12.5" r="2.6" fill="url(#igGold)" ${O}/>`,
  wand: `<path d="M9 42L31 16" stroke="#0c0a0d" stroke-width="7" stroke-linecap="round"/><path d="M9 42L31 16" stroke="url(#igWood)" stroke-width="4.4" stroke-linecap="round"/>
    <path d="M13 37.5l3.4 2.8M27 21l3.4 2.8" stroke="url(#igGold)" stroke-width="2.6"/><circle cx="35" cy="11" r="10" fill="url(#igGlow)" opacity="0.45"/>
    ${gem('M35 2l5 9-5 9-5-9z', 'M35 4.5l2.4 6-2.4 2z')}<path d="M27 15c2-3 4-3 6-1M43 15c-2 3-4 3-6 1" fill="none" stroke="url(#igGold)" stroke-width="2"/>`,
  helm: `<path d="M27 2c-6 6-12 16-14 28h23c-1-10-3-18-6-22 3 0 5 1 7 3-2-5-6-8-10-9z" fill="currentColor" ${O}/><path d="M27 2c-6 6-12 16-14 28h23c-1-10-3-18-6-22 3 0 5 1 7 3-2-5-6-8-10-9z" fill="url(#igShade)"/>
    <path d="M13.6 26h22l.4 4H13z" fill="url(#igGold)" ${O}/><path d="M24 24l3 4-3 4-3-4z" fill="#fff" opacity="0.85" ${O}/>
    <ellipse cx="24" cy="34" rx="21" ry="6.5" fill="currentColor" ${O}/><ellipse cx="24" cy="34" rx="21" ry="6.5" fill="#000" opacity="0.45"/><path d="M5 33c6-4 32-4 38 0" fill="none" stroke="#fff" stroke-opacity="0.25" stroke-width="1.2"/>`,
  armor: `<path d="M17 5l7 4 7-4 11 8-4 9-4-2v24H14V20l-4 2-4-9z" fill="currentColor" ${O}/><path d="M17 5l7 4 7-4 11 8-4 9-4-2v24H14V20l-4 2-4-9z" fill="url(#igShade)"/>
    <path d="M17 5l7 4 7-4 2 2-9 8-9-8z" fill="url(#igGold)" ${O}/><path d="M24 15v29" stroke="#000" stroke-opacity="0.4" stroke-width="1.3"/>
    <path d="M14 27h20v4.5H14z" fill="url(#igLeather)" ${O}/><path d="M21.5 26h5v6.5h-5z" fill="url(#igGold)" ${O}/>
    <path d="M17.5 36l2.5 3-2.5 3M30.5 36l-2.5 3 2.5 3" fill="none" stroke="url(#igGold)" stroke-width="1.3"/>`,
  orb: `<path d="M13 45h22l-3-8H16z" fill="url(#igGold)" ${O}/><path d="M14 33c2 5 18 5 20 0l2 4c-4 4-20 4-24 0z" fill="url(#igGold)" ${O}/>
    <circle cx="24" cy="20" r="18" fill="url(#igGlow)" opacity="0.3"/><circle cx="24" cy="20" r="14.5" fill="currentColor" ${O}/><circle cx="24" cy="20" r="14.5" fill="url(#igOrb)"/>
    <path d="M17 24c3 3 9 4 13-1M20 14c3-2 6-1 8 1" fill="none" stroke="#fff" stroke-opacity="0.45" stroke-width="1.2"/>`,
  gloves: `<path d="M14 45V31l-6-10 4-3.5 5 5.5V8.5c0-3 5-3 5 0V19h1.6V6c0-3 5-3 5 0v13H31V8.5c0-3 5-3 5 0V20h1.4v-7c0-3 4.6-3 4.6 0v17l-4 15z" fill="url(#igLeather)" ${O}/>
    <path d="M22 19v8M28.6 19v8M35 20v7" stroke="#000" stroke-opacity="0.35" stroke-width="1.2"/><path d="M13.5 37h25.5l-1.6 8H14z" fill="currentColor" ${O}/><path d="M13.5 37h25.5l-1.6 8H14z" fill="url(#igShade)"/>
    <circle cx="26" cy="41" r="2" fill="url(#igGold)" ${O}/>`,
  belt: `<path d="M2 19c8 3 36 3 44 0v11c-8 3-36 3-44 0z" fill="url(#igLeather)" ${O}/><path d="M3 22c8 3 34 3 42 0M3 27.5c8 3 34 3 42 0" fill="none" stroke="#000" stroke-opacity="0.3" stroke-width="1"/>
    <path d="M7 21v9M41 21v9" stroke="url(#igGold)" stroke-width="2"/><path d="M16 14h16v21H16z" fill="url(#igGold)" ${O}/>${gem('M24 17.5l5.5 7-5.5 7-5.5-7z', 'M24 20l2.6 4.2-2.6 1.4z')}`,
  boots: `<path d="M15 4h13v22l13 7c2 1 3 3 3 5v3H13z" fill="url(#igLeather)" ${O}/><path d="M28 26c-4 1-8 1-13 0M24 31l4-2M29 34l4-2" fill="none" stroke="#000" stroke-opacity="0.4" stroke-width="1.2"/>
    <path d="M12 40h33v5H12z" fill="#1b1410" ${O}/><path d="M13.5 3h16v8h-16z" fill="currentColor" ${O}/><path d="M13.5 3h16v8h-16z" fill="url(#igShade)"/><circle cx="21.5" cy="7" r="1.8" fill="url(#igGold)" ${O}/>`,
};

/** Shaded picture of an item slot; the element's text colour (the rarity) tints gems, cloth and glow. */
export const itemArt = (slot, cls = '') => `<svg class="iart ${cls}" viewBox="0 0 48 48" aria-hidden="true">${ART[slot] || ART.ring}</svg>`;
