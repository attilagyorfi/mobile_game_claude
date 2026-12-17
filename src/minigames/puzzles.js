// Lock puzzles of the runed chests. Three small mini-games, rendered as a DOM
// panel by the menu system: repeat a flashing rune sequence, put out a grid of
// lights, or deduce a hidden rune code. A solved lock opens the chest with a
// bonus; a mistake bites (a jolt of warding magic) and the lock re-arms.
import { G, toast } from '../engine/state.js';
import { randInt } from '../engine/utils.js';
import { sfx } from '../audio/audio.js';
import { haptic } from '../engine/quality.js';

const SYM = [
  { ch: '◆', c: '#7fd8ff' }, { ch: '▲', c: '#ff8a4a' }, { ch: '●', c: '#9be36a' },
  { ch: '■', c: '#d98aff' }, { ch: '★', c: '#ffd84a' }, { ch: '✚', c: '#ff6a7a' },
];
const KINDS = ['seq', 'lights', 'code'];
const INFO = {
  seq: { name: 'Rúnasor', help: 'A zár rúnái sorban felvillannak. Figyeld meg a sorrendet, majd koppints rájuk ugyanúgy.' },
  lights: { name: 'Fényrács', help: 'Egy rúnakő megérintése átfordítja önmagát és a szomszédjait. Olts ki minden fényt, mielőtt elfogynak a lépéseid.' },
  code: { name: 'Rúnazár', help: 'A zár négy rúnából álló titkos kódot rejt. Minden próba után megtudod, hány rúna áll jó helyen, és hány szerepel a kódban, de máshol.' },
};

let S = null; // the puzzle in progress
let redraw = () => {};
let timer = 0;

export const setPuzzleRender = (fn) => { redraw = fn; };
export const puzzleChest = () => S && S.chest;

function hash(str) { let h = 7; for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0; return h; }

function arm() {
  const L = S.chest.level || 1;
  S.state = 'play'; S.msg = '';
  if (S.kind === 'seq') {
    const n = Math.min(7, 4 + Math.floor(L / 9));
    S.seq = Array.from({ length: n }, () => randInt(0, 5));
    S.at = 0; S.lit = -1; S.state = 'show';
    playSeq();
  } else if (S.kind === 'lights') {
    S.n = 3;
    S.cells = new Array(9).fill(0);
    const picks = [0, 1, 2, 3, 4, 5, 6, 7, 8].sort(() => Math.random() - 0.5).slice(0, L >= 12 ? 4 : 3);
    for (const i of picks) flip(i);
    S.moves = picks.length * 3 + 3;
  } else {
    S.code = Array.from({ length: 4 }, () => randInt(0, 4));
    S.guess = []; S.rows = []; S.tries = 7;
  }
}

function flip(i) {
  const n = S.n, x = i % n, y = Math.floor(i / n);
  for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const cx = x + dx, cy = y + dy;
    if (cx >= 0 && cy >= 0 && cx < n && cy < n) S.cells[cx + cy * n] ^= 1;
  }
}

function playSeq() {
  clearTimeout(timer);
  let i = -1;
  const step = () => {
    if (!S || S.state !== 'show') return;
    if (S.lit >= 0) { S.lit = -1; redraw(); timer = setTimeout(step, 170); return; }
    i++;
    if (i >= S.seq.length) { S.state = 'play'; S.at = 0; redraw(); return; }
    S.lit = S.seq[i]; sfx('click'); redraw();
    timer = setTimeout(step, 520);
  };
  timer = setTimeout(step, 650);
}

export function startPuzzle(chest) {
  S = { chest, kind: KINDS[hash(chest.id) % KINDS.length] };
  arm();
}

export function stopPuzzle() { clearTimeout(timer); S = null; }

/** The ward of the lock strikes back: a jolt, never lethal. */
function fail(msg) {
  const p = G.player;
  p.hp = Math.max(1, p.hp - Math.round(p.d.maxHp * 0.12));
  S.state = 'fail'; S.msg = msg;
  sfx('deny'); haptic('hit');
}

function solve() {
  S.state = 'done'; S.msg = 'A rúnák kialszanak, a zár kattan. A láda rejtett rekesze is megnyílt!';
  sfx('quest'); haptic('combo');
}

/** Handles a tap inside the puzzle panel. Returns 'open' (solved → open with bonus), 'force' or null. */
export function puzzleAct(d) {
  if (!S) return null;
  const k = d.k, i = +d.i;
  if (k === 'open') return 'open';
  if (k === 'force') return 'force';
  if (k === 'retry') { arm(); return null; }
  if (S.state !== 'play') return null;
  if (S.kind === 'seq' && k === 'pad') {
    if (i !== S.seq[S.at]) { fail('Rossz rúna! A zár védőmágiája megcsíp, a sorrend megváltozik.'); return null; }
    if (++S.at >= S.seq.length) solve();
  } else if (S.kind === 'lights' && k === 'cell') {
    flip(i); S.moves--;
    if (!S.cells.some(Boolean)) solve();
    else if (S.moves <= 0) fail('Elfogytak a lépéseid. A rács felizzik, megcsíp, és újrarendeződik.');
  } else if (S.kind === 'code') {
    if (k === 'del') S.guess.pop();
    else if (k === 'sym' && S.guess.length < 4) S.guess.push(i);
    if (S.guess.length === 4) {
      const code = S.code.slice(), g = S.guess.slice();
      let exact = 0, near = 0;
      for (let j = 0; j < 4; j++) if (g[j] === code[j]) { exact++; g[j] = code[j] = -1; }
      for (let j = 0; j < 4; j++) { if (g[j] < 0) continue; const at = code.indexOf(g[j]); if (at >= 0) { near++; code[at] = -1; } }
      S.rows.push({ g: S.guess, exact, near }); S.guess = []; S.tries--;
      if (exact === 4) solve();
      else if (S.tries <= 0) fail('Elfogytak a próbáid. A zár megcsíp, és új kódot vesz fel.');
    }
  }
  return null;
}

const gem = (i, cls = '') => `<span class="pzgem ${cls}" style="--c:${SYM[i].c}">${SYM[i].ch}</span>`;

function board() {
  const off = S.state !== 'play' ? 'disabled' : '';
  if (S.kind === 'seq') {
    const pads = SYM.map((s, i) => `<button class="pzpad ${S.lit === i ? 'lit' : ''}" style="--c:${s.c}" data-act="pz" data-k="pad" data-i="${i}" ${off} aria-label="Rúna ${i + 1}">${s.ch}</button>`).join('');
    const dots = S.seq.map((_, i) => `<i class="${S.state !== 'show' && i < S.at ? 'on' : ''}"></i>`).join('');
    return `<div class="pzpads">${pads}</div><div class="pzdots">${dots}</div>
      <p class="pzstat">${S.state === 'show' ? 'Figyelj…' : S.state === 'play' ? `Ismételd meg: ${S.at} / ${S.seq.length}` : ''}</p>`;
  }
  if (S.kind === 'lights') {
    const cells = S.cells.map((v, i) => `<button class="pzcell ${v ? 'lit' : ''}" data-act="pz" data-k="cell" data-i="${i}" ${off} aria-label="Rúnakő ${i + 1}${v ? ', ég' : ''}"></button>`).join('');
    return `<div class="pzgrid">${cells}</div><p class="pzstat">Hátralévő lépések: <b>${Math.max(0, S.moves)}</b></p>`;
  }
  const rows = S.rows.map((r) => `<li>${r.g.map((g) => gem(g)).join('')}<small><b>${r.exact}</b> jó helyen · <b>${r.near}</b> máshol</small></li>`).join('');
  const cur = [0, 1, 2, 3].map((j) => (S.guess[j] === undefined ? '<span class="pzgem empty">·</span>' : gem(S.guess[j]))).join('');
  const pal = SYM.slice(0, 5).map((s, i) => `<button class="pzpad small" style="--c:${s.c}" data-act="pz" data-k="sym" data-i="${i}" ${off}>${s.ch}</button>`).join('');
  return `<ul class="pzrows">${rows}</ul>
    <div class="pzcur">${cur}<button class="ghost" data-act="pz" data-k="del" ${off || (S.guess.length ? '' : 'disabled')}>Törlés</button></div>
    <div class="pzpads five">${pal}</div><p class="pzstat">Hátralévő próbák: <b>${S.tries}</b></p>`;
}

export function tplPuzzle() {
  if (!S) return '';
  const I = INFO[S.kind];
  let foot;
  if (S.state === 'done') foot = '<button data-act="pz" data-k="open">Láda kinyitása</button>';
  else foot = `${S.state === 'fail' ? '<button data-act="pz" data-k="retry">Újra megpróbálom</button>' : S.kind === 'seq' && S.state === 'play' ? '<button class="ghost" data-act="pz" data-k="retry">Új sorozat</button>' : ''}
    <button class="ghost" data-act="pz" data-k="force">Feltörés erővel (bónusz nélkül)</button>`;
  return `<div class="phead"><h2>Rúnazáras láda · ${I.name}</h2><button class="x" data-act="close" aria-label="Bezárás">✕</button></div>
  <div class="pbody scroll pz pz-${S.kind}">
    <p class="pzhelp">${I.help}</p>
    <div class="pzboard ${S.state}">${board()}</div>
    ${S.msg ? `<p class="note ${S.state === 'done' ? 'good' : 'bad'}">${S.msg}</p>` : ''}
    <div class="menu wide">${foot}</div>
  </div>`;
}

export function forceNote() { toast('Feszítővassal és nyers mágiával feltörted a zárat – a rejtett rekesz zárva maradt.', 3); }
