// Small line-art icons drawn as inline SVG: talents, spells and item slots.
// Everything is original geometry; `currentColor` lets CSS tint them.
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
  // item slots
  i_ring: '<circle cx="12" cy="14" r="6.5"/><path d="M12 2l3 3-3 3-3-3z"/>',
  i_amulet: '<path d="M5 3c0 7 3 10 7 11 4-1 7-4 7-11"/><path d="M12 14l3.5 4-3.5 4-3.5-4z"/>',
  i_cloak: '<path d="M8 3h8l4 17-4-2-4 3-4-3-4 2zM8 3c1 3 7 3 8 0"/>',
  i_wand: '<path d="M5 21L16 8"/><path d="M18 2l1.2 3 3 1.2-3 1.2-1.2 3-1.2-3-3-1.2 3-1.2z"/>',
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
