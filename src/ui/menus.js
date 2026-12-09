// DOM menus (Hungarian UI): title, character sheet, spellbook, equipment,
// quest log, companions, NPC dialogue, shop, story pages, pause and death
// screens. Opening any of them pauses the game.
import { G } from '../engine/state.js';
import { resetInput } from '../engine/input.js';
import { STAT_KEYS, STAT_INFO, recalc, xpForLevel } from '../player/stats.js';
import { MAX_POTIONS, POTION_PRICE, MANA_POTION_PRICE, gainXp } from '../player/player.js';
import { QUESTS, QUEST_ORDER, qState, questObjectives, rewardLines } from '../quests/quests.js';
import { NPCS, dialogFor } from '../npcs/npcs.js';
import { PETS, PET_IDS, PET_MIN_LEVEL, MAX_UP, MAX_PSKILL, petXpFor, petStats, statCost, buyPet, setActivePet, upgradeStat, upgradeSkill } from '../pet/pet.js';
import { STORY } from '../story/story.js';
import { SPELLS, SPELL_IDS, MAX_SKILL, spellLines } from '../spells/spells.js';
import { SLOTS, SLOT_NAMES, RARITY, BAG_MAX, describeAffix, sellValue } from '../loot/items.js';
import { saveGame, hasSave } from '../save/save.js';
import { initAudio, sfx, setMuted } from '../audio/audio.js';

let overlay, panel, topbar;
let current = null;
let H = {};
let sel = null; // selected item: { where: 'bag' | 'equip', key }
let confirmNew = false;
let note = '';
let openedAt = 0;
let fromCanvas = false; // menu opened by a canvas tap (interaction button)
let dlg = null; // { npc, node } while talking to an NPC
let story = null; // { id, page } while a story screen is shown

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const head = (title) => `<div class="phead"><h2>${title}</h2><button class="x" data-act="close" aria-label="Bezárás">✕</button></div>`;

export function initMenus(handlers) {
  H = handlers;
  overlay = document.getElementById('overlay');
  panel = document.getElementById('panel');
  topbar = document.getElementById('topbar');
  topbar.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    initAudio(); sfx('click');
    if (b.dataset.menu) openMenu(b.dataset.menu);
  });
  panel.addEventListener('click', onClick);
  overlay.addEventListener('click', (e) => {
    // the tap that opened a menu from the canvas also produces a click here: ignore it
    if (e.target === overlay && !(fromCanvas && performance.now() - openedAt < 400) && current && current !== 'title' && current !== 'death' && current !== 'story') closeMenu();
  });
  refreshTopbar();
}

export const currentMenu = () => current;

export function openMenu(id, arg) {
  const gameMenu = id !== 'title' && id !== 'death';
  if (gameMenu && G.mode !== 'play' && G.mode !== 'menu') return;
  if (id === 'pet' && !G.pet.active) return;
  if (!current) { openedAt = performance.now(); fromCanvas = id === 'dialog'; }
  current = id;
  sel = null; confirmNew = false; note = '';
  dlg = id === 'dialog' ? { npc: arg, node: dialogFor(arg) } : null;
  story = id === 'story' ? { id: arg, page: 0 } : null;
  G.mode = id === 'title' ? 'title' : id === 'death' ? 'dead' : 'menu';
  resetInput();
  topbar.classList.toggle('hidden', !gameMenu);
  overlay.classList.remove('hidden');
  render();
}

export function closeMenu() {
  if (!current) return;
  if (current === 'story' && story) finishStory();
  current = null; dlg = null; story = null;
  overlay.classList.add('hidden');
  topbar.classList.remove('hidden');
  G.mode = 'play';
  resetInput();
  saveGame();
  refreshTopbar();
}

function toggleMute() {
  G.settings.muted = !G.settings.muted;
  setMuted(G.settings.muted);
  refreshTopbar();
  if (current) render();
}

/** Pulse the buttons when there are points to spend. */
export function refreshTopbar() {
  const p = G.player;
  if (!topbar || !p) return;
  topbar.querySelector('[data-menu="stats"]').classList.toggle('pulse', p.statPoints > 0);
  const canSkill = p.skillPoints > 0 && SPELL_IDS.some((id) => p.skills[id] < MAX_SKILL && p.level >= SPELLS[id].req);
  topbar.querySelector('[data-menu="spells"]').classList.toggle('pulse', canSkill);
  const pet = G.pet.active && G.pet.owned[G.pet.active];
  const pb = topbar.querySelector('[data-menu="pet"]');
  pb.classList.toggle('hidden', !pet);
  pb.classList.toggle('pulse', !!pet && (pet.pts > 0 || (pet.sp > 0 && ['aura', 'act'].some((k) => pet[k] < MAX_PSKILL && pet.lvl >= PETS[G.pet.active][k].req))));
  topbar.querySelector('[data-menu="quests"]').classList.toggle('pulse', QUEST_ORDER.some((q) => qState(q) === 'ready'));
}

function finishStory() {
  if (story.id === 'intro') G.flags.introSeen = true;
  else { G.flags.outroSeen = true; G.banner = { text: 'I. fejezet vége', sub: 'Szabad játék: a puszta, a barlangok és a mellékküldetések tovább várnak', t: 0, life: 5, color: '#ffd84a' }; }
}

// ---------- templates ----------

function tplStats() {
  const p = G.player, d = p.d;
  const rows = STAT_KEYS.map((k) => {
    const b = p.total[k] - p.base[k];
    return `<div class="row">
      <div class="rinfo"><b>${STAT_INFO[k].name}</b><span class="val">${p.total[k]}${b ? ` <i>(+${b} tárgy)</i>` : ''}</span><small>${STAT_INFO[k].desc}</small></div>
      <button class="plus" data-act="stat" data-k="${k}" ${p.statPoints > 0 ? '' : 'disabled'} aria-label="${STAT_INFO[k].name} növelése">+</button>
    </div>`;
  }).join('');
  const li = (a, b) => `<li><span>${a}</span><b>${b}</b></li>`;
  return `${head('Karakterlap')}
  <div class="pbody scroll two">
    <div>
      <p class="lead">${p.level}. szintű Négykezű  ·  XP ${p.xp} / ${xpForLevel(p.level)}</p>
      <p class="points ${p.statPoints ? 'has' : ''}">Elosztható tulajdonságpont: <b>${p.statPoints}</b></p>
      ${rows}
    </div>
    <ul class="derived">
      ${li('Max HP', d.maxHp)}
      ${li('HP-regeneráció', d.hpRegen.toFixed(1) + ' / mp')}
      ${li('Max Mana', d.maxMana)}
      ${li('Mana-regeneráció', d.manaRegen.toFixed(1) + ' / mp')}
      ${li('Varázssebzés', '+' + Math.round((d.spellMult - 1) * 100) + '%')}
      ${li('Kritikus esély', Math.round(d.crit * 100) + '%')}
      ${li('Sebzéscsökkentés', Math.round(d.dr * 100) + '%')}
      ${li('Lökőerő', '+' + Math.round((d.knockMult - 1) * 100) + '%')}
      ${li('Mozgási sebesség', Math.round(d.speed))}
      ${li('Töltési idők', '−' + Math.round(d.cdr * 100) + '%')}
      ${li('Legyőzött szörnyek', G.run.kills)}
    </ul>
  </div>`;
}

function tplSpells() {
  const p = G.player;
  const cards = SPELL_IDS.map((id) => {
    const S = SPELLS[id], lvl = p.skills[id];
    const lockedByLevel = p.level < S.req;
    const maxed = lvl >= MAX_SKILL;
    const now = lvl > 0 ? spellLines(id, lvl).map((l) => `<li>${l}</li>`).join('') : '';
    const next = !maxed ? spellLines(id, lvl + 1).map((l) => `<li>${l}</li>`).join('') : '';
    let btn;
    if (maxed) btn = '<span class="tag">Maximális szint</span>';
    else if (lockedByLevel) btn = `<span class="tag lock">Feloldás: ${S.req}. szint</span>`;
    else btn = `<button data-act="skill" data-id="${id}" ${p.skillPoints > 0 ? '' : 'disabled'}>${lvl === 0 ? 'Megtanul' : 'Fejleszt'} (1 pont)</button>`;
    const pips = Array.from({ length: MAX_SKILL }, (_, i) => `<i class="${i < lvl ? 'on' : ''}"></i>`).join('');
    return `<div class="card ${lvl === 0 ? 'unlearned' : ''}" style="--c:${S.color}">
      <div class="chead"><b>${S.name}</b><span class="pips">${pips}</span></div>
      <p>${S.desc}</p>
      <div class="cols">
        ${now ? `<ul><li class="cap">Jelenleg (${lvl}. szint)</li>${now}</ul>` : ''}
        ${next ? `<ul class="next"><li class="cap">${lvl === 0 ? 'Megtanulva' : 'Következő szint'}</li>${next}</ul>` : ''}
      </div>
      <div class="cfoot">${btn}</div>
    </div>`;
  }).join('');
  return `${head('Varázskönyv')}
  <div class="pbody scroll">
    <p class="points ${p.skillPoints ? 'has' : ''}">Elkölthető képességpont: <b>${p.skillPoints}</b></p>
    <div class="cards">${cards}</div>
  </div>`;
}

function itemHtml(it) {
  if (!it) return '';
  return `<b style="color:${RARITY[it.rarity].color}">${esc(it.name)}</b>
    <small>${RARITY[it.rarity].name} ${SLOT_NAMES[it.slot].toLowerCase()} · ${it.ilvl}. tárgyszint</small>
    <ul>${it.affixes.map((a) => `<li>${describeAffix(a)}</li>`).join('')}</ul>`;
}

function tplEquip() {
  const p = G.player;
  const slots = SLOTS.map((s) => {
    const it = p.equip[s];
    const on = sel && sel.where === 'equip' && sel.key === s;
    return `<button class="slot ${on ? 'sel' : ''} ${it ? '' : 'empty'}" data-act="pick" data-where="equip" data-key="${s}" ${it ? '' : 'disabled'}>
      <small>${SLOT_NAMES[s]}</small>
      <span style="color:${it ? RARITY[it.rarity].color : 'inherit'}">${it ? esc(it.name) : 'üres'}</span>
    </button>`;
  }).join('');
  const bag = p.bag.map((it) => {
    const on = sel && sel.where === 'bag' && sel.key === it.id;
    return `<button class="bagitem ${on ? 'sel' : ''}" data-act="pick" data-where="bag" data-key="${it.id}" style="--c:${RARITY[it.rarity].color}">
      <small>${SLOT_NAMES[it.slot]}</small><span>${esc(it.name)}</span>
    </button>`;
  }).join('') || '<p class="muted">A táska üres. A szörnyek ereklyéket ejthetnek el.</p>';

  let detail = '<p class="muted">Válassz ki egy tárgyat a részletekhez.</p>';
  if (sel) {
    const it = sel.where === 'equip' ? p.equip[sel.key] : p.bag.find((b) => b.id === sel.key);
    if (it) {
      if (sel.where === 'bag') {
        const cur = p.equip[it.slot];
        detail = `<div class="item">${itemHtml(it)}</div>
          ${cur ? `<div class="item cmp"><small class="cap">Most viselt</small>${itemHtml(cur)}</div>` : ''}
          <div class="actions"><button data-act="equip" data-key="${it.id}">Felvesz</button><button class="ghost" data-act="sell" data-key="${it.id}">Elad (${sellValue(it)} arany)</button></div>`;
      } else {
        detail = `<div class="item">${itemHtml(it)}</div>
          <div class="actions"><button data-act="unequip" data-key="${sel.key}" ${p.bag.length >= BAG_MAX ? 'disabled' : ''}>Levesz</button></div>`;
      }
    }
  }
  const canBuy = p.gold >= POTION_PRICE && p.potions < MAX_POTIONS;
  return `${head('Felszerelés')}
  <div class="pbody scroll two">
    <div>
      <div class="slots">${slots}</div>
      <p class="cap">Táska (${p.bag.length} / ${BAG_MAX})</p>
      <div class="bag">${bag}</div>
    </div>
    <div>
      <div class="detail">${detail}</div>
      <div class="purse">
        <span>Arany: <b>${p.gold}</b></span><span>Életerő ital: <b>${p.potions} / ${MAX_POTIONS}</b></span><span>Mana ital: <b>${p.manaPotions} / ${MAX_POTIONS}</b></span>
        <button data-act="buy" ${canBuy ? '' : 'disabled'}>Életerő ital vásárlása (${POTION_PRICE} arany)</button>
      </div>
    </div>
  </div>`;
}

const HELP = `<ul class="help">
  <li><b>Mozgás:</b> bal hüvelykujj bárhol a képernyő bal felén (gépen: WASD)</li>
  <li><b>Tűzcsóva:</b> a nagy gomb nyomva tartva; húzd el az ujjad a kézi célzáshoz (gépen: egér)</li>
  <li><b>Varázslatok:</b> a három íves gomb (gépen: 1, 2, 3)</li>
  <li><b>Kitérés / Italok:</b> jobb szélső gombok (gépen: Szóköz / Q / Z)</li>
  <li><b>Interakció:</b> a középen megjelenő gomb – láda, NPC, barlang (gépen: E)</li>
  <li><b>Térkép:</b> koppints a jobb felső minitérképre (gépen: M) · <b>Küldetésnapló:</b> J</li>
</ul>`;

function tplPause() {
  return `${head('Szünet')}
  <div class="pbody scroll">
    <div class="menu">
      <button data-act="close">Folytatás</button>
      <button data-act="save">Játék mentése</button>
      <button data-act="mute">Hang: ${G.settings.muted ? 'kikapcsolva' : 'bekapcsolva'}</button>
      <button data-act="fullscreen">Teljes képernyő</button>
      <button class="ghost" data-act="debug">Tesztmód: ${G.settings.debug ? 'bekapcsolva' : 'kikapcsolva'}</button>
      ${G.settings.debug ? '<button data-act="cheat">+1000 Arany &amp; +1 Szint</button>' : ''}
      <button class="ghost" data-act="title">Vissza a főmenübe</button>
    </div>
    <p class="note">${note || 'A játék automatikusan is ment: szintlépéskor, küldetéseknél, ládanyitáskor és menük bezárásakor.'}</p>
    ${HELP}
  </div>`;
}

function tplTitle() {
  const save = hasSave();
  return `<div class="title">
    <p class="eyebrow">Sötét fantasy akció-RPG</p>
    <h1>Kies Puszta</h1>
    <p class="sub">I. fejezet – Az égi jel öröksége. Az Ezüstláng Rendjének utolsó, négykezű varázslója a Menedéktáborból indul a démonok járta pusztára.</p>
    <div class="menu">
      ${save ? '<button data-act="continue">Folytatás</button>' : ''}
      <button class="${save ? 'ghost' : ''}" data-act="new">${confirmNew ? 'Biztos? A mentés törlődik – koppints újra' : 'Új játék'}</button>
    </div>
    ${HELP}
  </div>`;
}

function tplDeath() {
  const p = G.player;
  return `<div class="title death">
    <h1>Elestél</h1>
    <p class="sub">A puszta hamuja betakar… de a négy kéz még nem pihenhet.</p>
    <ul class="derived">
      <li><span>Elért szint</span><b>${p.level}</b></li>
      <li><span>Legyőzött szörnyek</span><b>${G.run.kills}</b></li>
      <li><span>Legyőzött főellenségek</span><b>${G.run.bossKills}</b></li>
      <li><span>Teljesített küldetések</span><b>${QUEST_ORDER.filter((q) => qState(q) === 'done').length} / ${QUEST_ORDER.length}</b></li>
      <li><span>Összegyűjtött arany</span><b>${p.gold}</b></li>
    </ul>
    <div class="menu"><button data-act="respawn">Újraéledés a Menedéktáborban</button></div>
    <p class="note">A szinted, a felszerelésed és a küldetéseid megmaradnak.</p>
  </div>`;
}

function tplQuests() {
  const card = (id) => {
    const Q = QUESTS[id], s = qState(id), done = s === 'done';
    const obj = done ? '' : `<ul class="objs">${questObjectives(id).map((o) => `<li class="${o.ok ? 'ok' : ''}">${o.ok ? '✔' : '•'} ${esc(o.t)}</li>`).join('')}</ul>`;
    const state = done ? '<span class="tag">Teljesítve</span>' : s === 'ready' ? `<span class="tag ready">Leadható: ${NPCS[Q.giver].name}</span>` : '<span class="tag">Folyamatban</span>';
    return `<div class="card quest ${done ? 'done' : ''}" style="--c:${Q.main ? '#e3c27a' : '#8fb8e0'}">
      <div class="chead"><b>${Q.name}</b>${state}</div>
      <small>${Q.main ? 'Fő küldetés' : 'Mellékküldetés'} · ${NPCS[Q.giver].name}</small>
      <p>${Q.summary}</p>${obj}
      <p class="reward">Jutalom: ${rewardLines(id).join(' · ')}</p>
    </div>`;
  };
  const active = QUEST_ORDER.filter((q) => ['active', 'ready'].includes(qState(q)));
  const done = QUEST_ORDER.filter((q) => qState(q) === 'done');
  const avail = QUEST_ORDER.filter((q) => qState(q) === 'available');
  return `${head('Küldetésnapló')}
  <div class="pbody scroll">
    <p class="cap">Aktív küldetések (${active.length})</p>
    <div class="cards">${active.map(card).join('') || '<p class="muted">Nincs aktív küldetésed.</p>'}</div>
    ${avail.length ? `<p class="note left">Új küldetés vár a táborban: ${avail.map((q) => `${NPCS[QUESTS[q].giver].name} – ${QUESTS[q].name}`).join(' · ')}</p>` : ''}
    <p class="cap">Teljesített küldetések (${done.length})</p>
    <div class="cards">${done.map(card).join('') || '<p class="muted">Még nem teljesítettél küldetést.</p>'}</div>
  </div>`;
}

function tplPet() {
  const id = G.pet.active, d = G.pet.owned[id], P = PETS[id], st = petStats(id), p = G.player;
  const cost = statCost(d);
  const STATN = { atk: ['Támadás', Math.round(st.atk)], hp: ['Életerő', st.maxHp], spd: ['Sebesség', Math.round(st.spd)] };
  const rows = Object.keys(STATN).map((k) => {
    const maxed = d.up[k] >= MAX_UP;
    const can = !maxed && (d.pts > 0 || p.gold >= cost);
    return `<div class="row">
      <div class="rinfo"><b>${STATN[k][0]}</b><span class="val">${STATN[k][1]}</span><small>Fejlesztés: ${d.up[k]} / ${MAX_UP}</small></div>
      <button data-act="petstat" data-k="${k}" ${can ? '' : 'disabled'}>${maxed ? 'Max' : d.pts > 0 ? '+ (1 pont)' : `+ (${cost} arany)`}</button>
    </div>`;
  }).join('');
  const skill = (k, kind) => {
    const S = P[k], lvl = d[k], locked = d.lvl < S.req, maxed = lvl >= MAX_PSKILL;
    const pips = Array.from({ length: MAX_PSKILL }, (_, i) => `<i class="${i < lvl ? 'on' : ''}"></i>`).join('');
    let btn;
    if (maxed) btn = '<span class="tag">Maximális szint</span>';
    else if (locked) btn = `<span class="tag lock">Feloldás: a társ ${S.req}. szintjén</span>`;
    else btn = `<button data-act="petskill" data-k="${k}" ${d.sp > 0 ? '' : 'disabled'}>${lvl === 0 ? 'Megtanul' : 'Fejleszt'} (1 képességpont)</button>`;
    return `<div class="card ${lvl === 0 ? 'unlearned' : ''}" style="--c:${P.color}">
      <div class="chead"><b>${S.name}</b><span class="pips">${pips}</span></div>
      <small>${kind}${k === 'act' ? ` · töltési idő ${S.cd} mp` : ''}</small>
      <p>${S.desc(Math.max(1, lvl))}</p>
      ${!maxed && lvl > 0 ? `<p class="next">Következő szint: ${S.desc(lvl + 1)}</p>` : ''}
      <div class="cfoot">${btn}</div>
    </div>`;
  };
  const others = PET_IDS.filter((o) => G.pet.owned[o]).map((o) => `<button class="${o === id ? 'sel' : 'ghost'}" data-act="petswitch" data-id="${o}" ${o === id ? 'disabled' : ''}>${PETS[o].name} (${G.pet.owned[o].lvl}.)</button>`).join('');
  return `${head('Varázsállat')}
  <div class="pbody scroll two">
    <div>
      <p class="lead"><b style="color:${P.color}">${P.name}</b> · ${P.role} · ${d.lvl}. szint · XP ${d.xp} / ${petXpFor(d.lvl)}</p>
      <p class="muted">${P.desc}</p>
      <p class="points ${d.pts ? 'has' : ''}">Fejlesztési pont: <b>${d.pts}</b> · Képességpont: <b>${d.sp}</b> · Arany: <b>${p.gold}</b></p>
      ${rows}
      <p class="cap">Társaid</p>
      <div class="actions">${others}</div>
      <p class="note left">Új társat Míránál vásárolhatsz a táborban. Ha a társad elesik, 15 mp múlva újraéled.</p>
    </div>
    <div class="stack">
      <div class="card" style="--c:${P.color}"><div class="chead"><b>Alaptámadás</b></div><p>${P.basic}</p></div>
      ${skill('aura', 'Passzív aura a hősnek')}
      ${skill('act', 'Aktív képesség')}
      <button class="ghost" data-act="petauto">Aktív képesség: ${G.pet.auto ? 'automatikus használat' : 'kézi (HUD-gomb / R)'}</button>
    </div>
  </div>`;
}

function tplPetshop() {
  const p = G.player;
  const cards = PET_IDS.map((id) => {
    const P = PETS[id], own = G.pet.owned[id];
    let btn;
    if (own) btn = id === G.pet.active ? '<span class="tag">Aktív társad</span>' : `<button data-act="petswitch" data-id="${id}">Legyen ő a társam</button>`;
    else btn = `<button data-act="petbuy" data-id="${id}" ${p.gold >= P.price ? '' : 'disabled'}>Megveszem (${P.price} arany)</button>`;
    return `<div class="card" style="--c:${P.color}">
      <div class="chead"><b>${P.name}</b><small>${P.role}</small></div>
      <p>${P.desc}</p>
      <ul class="objs"><li>• ${P.basic}</li><li>• ${P.aura.name}: ${P.aura.desc(1)}</li><li>• ${P.act.name}: ${P.act.desc(1)}</li></ul>
      <div class="cfoot">${btn}</div>
    </div>`;
  }).join('');
  return `${head('Míra lényei')}
  <div class="pbody scroll">
    <p class="points has">Aranyad: <b>${p.gold}</b> <span class="muted">· Egyszerre egy társ lehet aktív, a többit bármikor előhívhatod.</span></p>
    <div class="cards three">${cards}</div>
  </div>`;
}

function tplDialog() {
  const N = NPCS[dlg.npc], n = dlg.node;
  return `${head(`${N.name} <small>${N.title}</small>`)}
  <div class="pbody scroll dialog">
    ${n.text.map((t) => `<p>${esc(t)}</p>`).join('')}
    ${n.rewards ? `<p class="reward">Jutalom: ${n.rewards.join(' · ')}</p>` : ''}
    <div class="menu wide">${n.options.map((o, i) => `<button class="${o.cls || ''}" data-act="dlg" data-i="${i}">${esc(o.label)}</button>`).join('')}</div>
  </div>`;
}

function tplShop() {
  const p = G.player;
  const bag = p.bag.map((it) => `<button class="bagitem" data-act="sell" data-key="${it.id}" style="--c:${RARITY[it.rarity].color}">
      <small>${SLOT_NAMES[it.slot]} · elad: ${sellValue(it)} arany</small><span>${esc(it.name)}</span>
    </button>`).join('') || '<p class="muted">Nincs eladható tárgy a táskádban.</p>';
  return `${head('Kovács Gábor műhelye')}
  <div class="pbody scroll two">
    <div>
      <p class="points has">Aranyad: <b>${p.gold}</b></p>
      <div class="row"><div class="rinfo"><b>Életerő ital</b><span class="val">${p.potions} / ${MAX_POTIONS}</span><small>Visszaadja az életerőd 45%-át.</small></div>
        <button data-act="buy" ${p.gold >= POTION_PRICE && p.potions < MAX_POTIONS ? '' : 'disabled'}>${POTION_PRICE} arany</button></div>
      <div class="row"><div class="rinfo"><b>Mana ital</b><span class="val">${p.manaPotions} / ${MAX_POTIONS}</span><small>Visszaadja a manád 60%-át.</small></div>
        <button data-act="buymana" ${p.gold >= MANA_POTION_PRICE && p.manaPotions < MAX_POTIONS ? '' : 'disabled'}>${MANA_POTION_PRICE} arany</button></div>
      <p class="note left">„Jó vasat adok jó aranyért. A felesleges csecsebecséidet is megveszem.”</p>
    </div>
    <div>
      <p class="cap">Eladás – koppints a tárgyra (${p.bag.length} / ${BAG_MAX})</p>
      <div class="bag">${bag}</div>
    </div>
  </div>`;
}

function tplStory() {
  const S = STORY[story.id], last = story.page >= S.pages.length - 1;
  return `<div class="title story">
    <p class="eyebrow">${story.id === 'intro' ? 'Prológus' : 'Az I. fejezet vége'} · ${story.page + 1} / ${S.pages.length}</p>
    <h2>${S.title}</h2>
    <p class="storytext">${esc(S.pages[story.page])}</p>
    <div class="menu">
      <button data-act="storynext">${last ? S.button : 'Tovább'}</button>
      ${last ? '' : '<button class="ghost" data-act="close">Átugrás</button>'}
    </div>
  </div>`;
}

const TPL = { stats: tplStats, spells: tplSpells, equip: tplEquip, pause: tplPause, title: tplTitle, death: tplDeath, quests: tplQuests, pet: tplPet, petshop: tplPetshop, dialog: tplDialog, shop: tplShop, story: tplStory };

function render() {
  if (!current) return;
  const scroller = panel.querySelector('.scroll');
  const top = scroller ? scroller.scrollTop : 0;
  panel.className = `panel panel-${current}`;
  panel.innerHTML = TPL[current]();
  const ns = panel.querySelector('.scroll');
  if (ns) ns.scrollTop = top;
  refreshTopbar();
}

// ---------- actions ----------

function onClick(e) {
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled) return;
  if (fromCanvas && performance.now() - openedAt < 400) return; // ghost click of the tap that opened the menu
  initAudio();
  sfx('click');
  const p = G.player;
  const act = b.dataset.act;
  switch (act) {
    case 'close': closeMenu(); return;
    case 'stat':
      if (p.statPoints > 0) { p.base[b.dataset.k]++; p.statPoints--; recalc(p); }
      break;
    case 'skill': {
      const id = b.dataset.id;
      if (p.skillPoints > 0 && p.skills[id] < MAX_SKILL && p.level >= SPELLS[id].req) { p.skills[id]++; p.skillPoints--; sfx('item'); }
      break;
    }
    case 'pick':
      sel = { where: b.dataset.where, key: b.dataset.key };
      break;
    case 'equip': {
      const i = p.bag.findIndex((it) => it.id === b.dataset.key);
      if (i >= 0) {
        const it = p.bag[i], old = p.equip[it.slot];
        p.equip[it.slot] = it;
        if (old) p.bag[i] = old; else p.bag.splice(i, 1);
        recalc(p);
        sel = { where: 'equip', key: it.slot };
        sfx('item');
      }
      break;
    }
    case 'unequip': {
      const it = p.equip[b.dataset.key];
      if (it && p.bag.length < BAG_MAX) { p.bag.push(it); p.equip[b.dataset.key] = null; recalc(p); sel = { where: 'bag', key: it.id }; }
      break;
    }
    case 'sell': {
      const i = p.bag.findIndex((it) => it.id === b.dataset.key);
      if (i >= 0) { p.gold += sellValue(p.bag[i]); p.bag.splice(i, 1); sel = null; sfx('gold'); }
      break;
    }
    case 'buy':
      if (p.gold >= POTION_PRICE && p.potions < MAX_POTIONS) { p.gold -= POTION_PRICE; p.potions++; sfx('potion'); }
      break;
    case 'buymana':
      if (p.gold >= MANA_POTION_PRICE && p.manaPotions < MAX_POTIONS) { p.gold -= MANA_POTION_PRICE; p.manaPotions++; sfx('potion'); }
      break;
    case 'dlg': {
      const next = dlg.node.options[+b.dataset.i].run();
      if (!next) { closeMenu(); return; }
      if (typeof next === 'string') { openMenu(next); return; }
      dlg.node = next;
      const sc = panel.querySelector('.scroll'); if (sc) sc.scrollTop = 0;
      break;
    }
    case 'storynext':
      if (story.page >= STORY[story.id].pages.length - 1) { closeMenu(); return; }
      story.page++;
      break;
    case 'petbuy':
      if (buyPet(b.dataset.id)) { openMenu('pet'); return; }
      break;
    case 'petswitch': setActivePet(b.dataset.id); sfx('item'); break;
    case 'petstat': if (upgradeStat(b.dataset.k)) sfx('item'); break;
    case 'petskill': if (upgradeSkill(b.dataset.k)) sfx('level'); break;
    case 'petauto': G.pet.auto = !G.pet.auto; break;
    case 'debug': G.settings.debug = !G.settings.debug; break;
    case 'cheat':
      p.gold += 1000;
      gainXp(xpForLevel(p.level) - p.xp);
      note = `Tesztmód: +1000 arany, ${p.level}. szint.`;
      break;
    case 'save':
      note = saveGame() ? 'A játék elmentve.' : 'A mentés nem sikerült: a böngésző tárhelye nem érhető el.';
      break;
    case 'mute': toggleMute(); return;
    case 'fullscreen': {
      const el = document.documentElement;
      try {
        if (document.fullscreenElement) document.exitFullscreen();
        else if (el.requestFullscreen) {
          el.requestFullscreen().then(() => {
            if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {});
          }).catch(() => { note = 'A teljes képernyő itt nem érhető el.'; render(); });
        } else note = 'A teljes képernyő itt nem érhető el.';
      } catch (err) { note = 'A teljes képernyő itt nem érhető el.'; }
      break;
    }
    case 'title': saveGame(); H.toTitle(); return;
    case 'continue': H.continueGame(); return;
    case 'new':
      if (hasSave() && !confirmNew) { confirmNew = true; break; }
      H.newGame(); return;
    case 'respawn': H.respawn(); return;
    default: break;
  }
  if (current && current !== 'title' && current !== 'death') saveGame();
  if (current === 'pet' && !G.pet.active) { closeMenu(); return; }
  render();
}
