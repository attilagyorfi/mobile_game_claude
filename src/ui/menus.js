// DOM menus (Hungarian UI): title, character sheet, spellbook, equipment,
// quest log, companions, NPC dialogue, shop, story pages, pause and death
// screens. Opening any of them pauses the game.
import { G, banner } from '../engine/state.js';
import { resetInput } from '../engine/input.js';
import { STAT_KEYS, STAT_INFO, recalc, xpForLevel } from '../player/stats.js';
import { MAX_POTIONS, POTION_PRICE, MANA_POTION_PRICE, gainXp } from '../player/player.js';
import { populateArea } from '../enemies/spawns.js';
import { QUESTS, QUEST_ORDER, qState, questObjectives, rewardLines } from '../quests/quests.js';
import { NPCS, dialogFor } from '../npcs/npcs.js';
import { petName, PETS, PET_IDS, PET_MIN_LEVEL, MAX_UP, MAX_PSKILL, petXpFor, petStats, statCost, buyPet, setActivePet, upgradeStat, upgradeSkill } from '../pet/pet.js';
import { STORY } from '../story/story.js';
import { WAYPOINTS } from '../chapters/maps.js';
import { world, areas, surfaceOf } from '../world/world.js';
import { SPELLS, SPELL_IDS, MAX_SKILL, spellLines, spellUnlocked, spellLockText, applyGuildSpells } from '../spells/spells.js';
import { GUILDS, GUILD_IDS, guild, guildId, hasGuild, COMBO_MULT, COMBO_KEYS } from '../guild/guilds.js';
import { COMPS, COMP_MAX_UP, COMP_REVIVE, compInfo, compStats, compData, compPoints, compLevel, compCd, upgradeComp, spawnComp, drawCompSprite } from '../guild/companion.js';
import { drawHeroPortrait } from '../player/playerRender.js';
import { SLOTS, SLOT_NAMES, RARITY, BAG_MAX, maxUpgrade, describeAffix, affixLabel, itemName, sellValue, generateItem } from '../loot/items.js';
import { dropItem } from '../loot/drops.js';
import { LEGENDARIES } from '../legendaries/legendaries.js';
import { UNIQUES } from '../loot/uniques.js';
import { toggleWeather } from '../fx/atmosphere.js';
import { SETS, setCounts } from '../loot/sets.js';
import { icon, itemArt, SKILL_ICON, DOLL } from './icons.js';
import { PATHS, PATH_IDS, TIER_NEED, ELEMENTS, SPELL_ELEMENT, talent, talentLock, learnTalent, pathPoints } from '../skills/talents.js';
import { openChest } from '../chests/chests.js';
import { startPuzzle, stopPuzzle, puzzleAct, puzzleChest, tplPuzzle, setPuzzleRender, forceNote } from '../minigames/puzzles.js';
import { SCROLL_PRICE } from '../world/townPortal.js';
import { MAX_SCROLLS } from '../loot/drops.js';
import { bagFull, findItem, equipFromBag, unequip, discard, compareItems, itemScore, itemVerdict, toggleLock, sortBag } from '../inventory/inventory.js';
import { RUNES, runeName, salvageYield, salvage, upgradeCost, canUpgrade, upgradeItem, canSocket, socketCost, ownedRunes, socketRune, sellWhere, salvageWhere } from '../crafting/crafting.js';
import { saveGame, hasSave } from '../save/save.js';
import { initAudio, sfx, setMuted, setAmbientOn, setMusicOn } from '../audio/audio.js';
import { QUALITY_IDS, QUALITY_NAMES, setQuality, setAutoQuality, savePrefs, haptic } from '../engine/quality.js';

let overlay, panel, topbar;
let current = null;
let H = {};
let sel = null; // selected item: { where: 'bag' | 'equip', key }
let reveal = false; // scroll the item sheet into view on the next render
let confirmNew = false;
let confirmDrop = null; // bag item id awaiting a second tap on 'Eldobás'
let shopTab = 'trade'; // 'trade' | 'forge' | 'runes'
let note = '';
let openedAt = 0;
let dbgTaps = 0;
let fromCanvas = false; // menu opened by a canvas tap (interaction button)
let dlg = null; // { npc, node } while talking to an NPC
let story = null; // { id, page } while a story screen is shown
let guildSel = 'ember'; // guild highlighted in the chooser
let treeTab = 'fire'; // path shown in the skill tree
let treeSel = 'flame'; // node shown in its detail card
let petTab = 'comp'; // companion panel: 'comp' (guild companion) | 'pet' (bought from Míra)
let portraitRaf = 0;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const head = (title) => `<div class="phead"><h2>${title}</h2><button class="x" data-act="close" aria-label="Bezárás">✕</button></div>`;

export function initMenus(handlers) {
  H = handlers;
  setPuzzleRender(() => { if (current === 'puzzle') render(); });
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
    if (e.target === overlay && !(fromCanvas && performance.now() - openedAt < 400) && current && current !== 'title' && current !== 'death' && current !== 'story' && current !== 'guild') closeMenu();
  });
  refreshTopbar();
}

export const currentMenu = () => current;

let closeTimer = 0;
/** Fade/scale the overlay in; closing plays the reverse before the element is hidden. */
function showOverlay() {
  clearTimeout(closeTimer);
  const fresh = overlay.classList.contains('hidden') || overlay.classList.contains('closing');
  overlay.classList.remove('hidden', 'closing');
  if (fresh) { overlay.classList.remove('opening'); void overlay.offsetWidth; overlay.classList.add('opening'); }
}
function hideOverlay() {
  clearTimeout(closeTimer);
  overlay.classList.remove('opening');
  overlay.classList.add('closing');
  closeTimer = setTimeout(() => { overlay.classList.add('hidden'); overlay.classList.remove('closing'); panel.innerHTML = ''; }, 170);
}

export function openMenu(id, arg) {
  const gameMenu = id !== 'title' && id !== 'death';
  if (gameMenu && G.mode !== 'play' && G.mode !== 'menu') return;
  if (id === 'pet' && !G.pet.active && !hasGuild()) return;
  if (id === 'pet') petTab = arg === 'pet' && G.pet.active ? 'pet' : 'comp';
  if (id === 'guild') guildSel = guildId();
  if (!current) { openedAt = performance.now(); fromCanvas = id === 'dialog' || id === 'waypoint' || id === 'riftgate' || id === 'puzzle'; }
  current = id;
  sel = null; confirmNew = false; confirmDrop = null; note = ''; showSettings = false;
  if (id === 'shop') shopTab = 'trade';
  if (id === 'puzzle') startPuzzle(arg); else stopPuzzle();
  dlg = id === 'dialog' ? { npc: arg, node: dialogFor(arg) } : null;
  story = id === 'story' ? { id: arg, page: 0 } : null;
  G.mode = id === 'title' ? 'title' : id === 'death' ? 'dead' : 'menu';
  resetInput();
  topbar.classList.toggle('hidden', !gameMenu);
  overlay.classList.toggle('on-title', id === 'title');
  showOverlay();
  render();
}

export function closeMenu() {
  if (!current) return;
  if (current === 'story' && story) finishStory();
  stopPuzzle();
  current = null; dlg = null; story = null;
  hideOverlay();
  topbar.classList.remove('hidden');
  G.mode = 'play';
  resetInput();
  saveGame();
  refreshTopbar();
}

/** Pulse the buttons when there are points to spend. */
export function refreshTopbar() {
  const p = G.player;
  if (!topbar || !p) return;
  topbar.querySelector('[data-menu="stats"]').classList.toggle('pulse', p.statPoints > 0);
  const canSkill = p.skillPoints > 0 && SPELL_IDS.some((id) => p.skills[id] < MAX_SKILL && spellUnlocked(id));
  topbar.querySelector('[data-menu="spells"]').classList.toggle('pulse', canSkill);
  const pet = G.pet.active && G.pet.owned[G.pet.active];
  const pb = topbar.querySelector('[data-menu="pet"]');
  pb.classList.toggle('hidden', !pet && !hasGuild());
  pb.classList.toggle('pulse', (hasGuild() && compPoints() > 0) || !!pet && (pet.pts > 0 || (pet.sp > 0 && ['aura', 'act'].some((k) => pet[k] < MAX_PSKILL && pet.lvl >= PETS[G.pet.active][k].req))));
  topbar.querySelector('[data-menu="quests"]').classList.toggle('pulse', QUEST_ORDER.some((q) => qState(q) === 'ready'));
}

function finishStory() {
  const S = STORY[story.id];
  G.flags[S.flag] = true;
  if (S.after) G.banner = { text: S.after[0], sub: S.after[1], t: 0, life: 5, color: '#ffd84a' };
  else if (world.zones) G.banner = { text: world.name, sub: world.zones[0].name, t: 0, life: 3, color: '#e3c27a' };
}

const TORMENT = ['Normál', 'Kín I', 'Kín II', 'Kín III', 'Kín IV', 'Kín V', 'Kín VI'];
/** Rift depth that has to be cleared before a Torment level can be chosen (I–III are open from the start). */
const tormentNeed = (i) => (i > 3 ? (i - 3) * 4 : 0);

/** Endgame hub: endless rifts and the Torment difficulty. */
function tplRiftgate() {
  const best = G.flags.riftBest || 0, tor = G.flags.torment || 0;
  const tb = TORMENT.map((n, i) => (best >= tormentNeed(i)
    ? `<button class="${i === tor ? 'sel' : 'ghost'}" data-act="torment" data-l="${i}" ${i === tor ? 'disabled' : ''}>${n}</button>`
    : `<button class="ghost lock" disabled>${n}<small>${tormentNeed(i)}. mélység után</small></button>`)).join('');
  return `${head('Dimenzió-hasadékok')}
  <div class="pbody scroll">
    <p class="lead">Az Űr Ura elbukott, de a hasadékok még nyitva állnak. Minden mélység erősebb szörnyeket, új Őrt és gazdagabb zsákmányt rejt – a végük ismeretlen.</p>
    <div class="cards">
      <div class="card" style="--c:#b04cff">
        <div class="chead"><b>Végtelen hasadék</b><small>Legmélyebb megtisztított szint: ${best || '–'}</small></div>
        <p>Minden belépéskor más szörnyek és más Őr vár. Az Őr legyőzése után a túlsó portál egy szinttel mélyebbre visz. Az Őrök gyakran Legendás tárgyat dobnak.</p>
        <div class="cfoot"><button data-act="riftenter" data-d="1">Belépés: 1. mélység</button>${best >= 2 ? `<button data-act="riftenter" data-d="${best}">Folytatás: ${best}. mélység</button>` : ''}</div>
      </div>
      <div class="card" style="--c:#ff5a6e">
        <div class="chead"><b>Kín</b><small>Jelenleg: ${TORMENT[tor]}</small></div>
        <p>A világ minden szörnye erősebb lesz: szintenként +60% életerő és +30% sebzés. Cserébe +50% tapasztalat és arany, jóval több ritka és Legendás zsákmány, és gyakrabban esnek Készlettárgyak. A IV–VI. fokozat a Végtelen hasadék 4., 8. és 12. mélységének megtisztítása után nyílik meg.</p>
        <div class="cfoot tfoot">${tb}</div>
      </div>
    </div>
    <p class="note">${note || 'A Kín a teljes világra érvényes, és bármikor visszaállítható ennél a kapunál.'}</p>
  </div>`;
}

function tplWaypoint() {
  const rows = WAYPOINTS.map((W, i) => {
    const open = W.open(G.flags), here = world.id === W.area || world.exitTo === W.area;
    return `<div class="card ${open ? '' : 'unlearned'}" style="--c:${open ? '#8fd8ff' : '#4a4034'}">
      <div class="chead"><b>${W.name}</b><small>${W.chapter}</small></div>
      <p>${open ? W.camp : W.lock}</p>
      <div class="cfoot">${here ? '<span class="tag">Itt vagy</span>' : open ? `<button data-act="wptravel" data-i="${i}">Utazás</button>` : '<span class="tag lock">Lezárva</span>'}</div>
    </div>`;
  }).join('');
  return `${head('Útpont')}
  <div class="pbody scroll">
    <p class="muted">A rend rúnakövei összekötik a fejezetek táborait. A karaván – Aldrik, Míra és Alamahn – követ téged.</p>
    <div class="cards three wp">${rows}</div>
  </div>`;
}

// ---------- templates ----------

/** The hero's guild on the character sheet: portrait, virtue, starting bonus and passive. */
function guildCard() {
  if (!hasGuild()) return '';
  const g = guild(), C = compInfo();
  return `<div class="gcard" style="--c:${g.color}">
    <canvas class="gmini gbig" data-guild="${guildId()}" data-gear="1" width="264" height="300"></canvas>
    <div>
      <b style="color:${g.color}">${g.name}</b>
      <small>Erény: ${g.trait} · Társ: ${C.name}, ${C.title}</small>
      <small>Kezdő bónusz: ${g.bonus}</small>
      <small>${g.passive[0]}: ${g.passive[1]}</small>
    </div>
  </div>`;
}

/** Guild chooser: shown once for a new hero and for saves made before the guilds existed. */
function tplGuild() {
  const g = GUILDS[guildSel], C = COMPS[g.comp];
  const tabs = GUILD_IDS.map((id) => `<button class="gtab ${id === guildSel ? 'on' : ''}" style="--c:${GUILDS[id].color}" data-act="guildsel" data-id="${id}"><b>${GUILDS[id].name}</b><small>${GUILDS[id].trait}</small></button>`).join('');
  const spells = SPELL_IDS.map((id) => `<span style="color:${g.spells[id].color}">${g.spells[id].name}</span>`).join(' · ');
  const combos = COMBO_KEYS.map((k) => `<span style="color:${g.combos[k].color}">${comboName(g.combos[k].name)}</span>`).join(' · ');
  return `<div class="phead"><h2>Válassz rendet</h2></div>
  <div class="pbody scroll guild">
    <div class="gbody" style="--c:${g.color}">
      <canvas class="gport" data-guild="${guildSel}" data-gear="show" data-comp="1" width="340" height="300"></canvas>
      <div class="ginfo">
        <div class="gtabs">${tabs}</div>
        <h3 style="color:${g.color}">${g.name}</h3>
        <p class="gtrait">Erény: <b>${g.trait}</b></p>
        <p>${g.desc}</p>
        <ul class="objs">
          <li>• Kezdő bónusz: <b>${g.bonus}</b></li>
          <li>• Passzív – ${g.passive[0]}: ${g.passive[1]}</li>
          <li>• Társ: <b style="color:${C.color}">${C.name}, ${C.title}</b> (${C.role.toLowerCase()})</li>
          <li>• Aura – ${C.aura[0]}: ${C.aura[1]}</li>
          <li>• Képesség – ${C.act[0]}: ${C.act[1]}</li>
        </ul>
        <p class="gspells"><b>Varázslatok:</b> ${spells}</p>
        <p class="gspells"><b>Kombók:</b> ${combos}</p>
        <div class="menu wide"><button data-act="guildpick">Felesküszöm: ${g.name}</button></div>
        <p class="note left">Öt rend, öt erény. Amelyiknek most felesküszöl, azé maradsz: az adja a köpenyed színét, a kezed tüzét és a társat, aki melléd szegődik. A varázslatok ereje minden rendben ugyanaz – csak a színük, a hangjuk és a nevük más.</p>
      </div>
    </div>
  </div>`;
}

const comboName = (n) => n.charAt(0) + n.slice(1).toLowerCase().replace('!', '');

/** Spellbook help: the marks left by each spell and the three combos of the guild. */
function comboHelp() {
  const g = guild(), S = g.spells;
  const cards = COMBO_KEYS.map((k) => {
    const [a, b] = k.split('+'), C = g.combos[k];
    return `<div class="card" style="--c:${C.color}">
      <div class="chead"><b>${comboName(C.name)}</b><small>×${String(COMBO_MULT[k]).replace('.', ',')} kombósebzés</small></div>
      <small>${g.marks[a]} + ${g.marks[b]}</small>
      <p>${C.desc}</p>
    </div>`;
  }).join('');
  return `<p class="cap">Kombók</p>
    <p class="note left">Minden találat 3 másodpercre jelet hagy az ellenfélen. ${S.flame.name} és ${S.hellfire.name}: <b>${g.marks.fire}</b> · ${S.frost.name}: <b>${g.marks.frost}</b> · ${S.lightning.name}: <b>${g.marks.shock}</b>. Sújts a megjelöltre egy másik jelű varázslattal, és a két jel összecsap – a világ egy szívdobbanásra megáll.</p>
    <div class="cards three">${cards}</div>`;
}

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
      ${guildCard()}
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

/** One spell of a path: ranks, numbers now and at the next rank, its element. */
function spellCard(id) {
  const p = G.player, S = SPELLS[id], lvl = p.skills[id];
  const lockedByLevel = !spellUnlocked(id);
  const maxed = lvl >= MAX_SKILL;
  const now = lvl > 0 ? spellLines(id, lvl).map((l) => `<li>${l}</li>`).join('') : '';
  const next = !maxed ? spellLines(id, lvl + 1).map((l) => `<li>${l}</li>`).join('') : '';
  let btn;
  if (maxed) btn = '<span class="tag">Maximális szint</span>';
  else if (lockedByLevel) btn = `<span class="tag lock">${spellLockText(id)}</span>`;
  else btn = `<button data-act="skill" data-id="${id}" ${p.skillPoints > 0 ? '' : 'disabled'}>${lvl === 0 ? 'Megtanul' : 'Fejleszt'} (1 pont)</button>`;
  const pips = Array.from({ length: MAX_SKILL }, (_, i) => `<i class="${i < lvl ? 'on' : ''}"></i>`).join('');
  const el = ELEMENTS[SPELL_ELEMENT[id]];
  return `<div class="card ${lvl === 0 ? 'unlearned' : ''}" style="--c:${S.color}">
    <div class="chead"><b>${S.name}</b><span class="pips">${pips}</span></div>
    <p>${el ? `<span class="elem" style="--e:${el.color}">${el.name}-sebzés</span> ` : ''}${S.desc}</p>
    <div class="cols">
      ${now ? `<ul><li class="cap">Jelenleg (${lvl}. szint)</li>${now}</ul>` : ''}
      ${next ? `<ul class="next"><li class="cap">${lvl === 0 ? 'Megtanulva' : 'Következő szint'}</li>${next}</ul>` : ''}
    </div>
    <div class="cfoot">${btn}</div>
  </div>`;
}

/** One talent of a path: rank pips, effect now → next, and why it cannot be raised (if so). */
function talentCard(n, color) {
  const r = talent(n.id), lock = talentLock(n.id);
  const pips = Array.from({ length: n.max }, (_, i) => `<i class="${i < r ? 'on' : ''}"></i>`).join('');
  const fx = r >= n.max ? n.fx(r) : r > 0 ? `${n.fx(r)} <span class="arrow">→</span> <b>${n.fx(r + 1)}</b>` : n.fx(1);
  let foot;
  if (!lock) foot = `<button data-act="talent" data-id="${n.id}">${r ? 'Fejleszt' : 'Megtanul'} (1 pont)</button>`;
  else if (r >= n.max) foot = '<span class="tag">Maximális</span>';
  else foot = `<span class="tag lock">${lock}</span>`;
  return `<div class="tnode ${r ? 'on' : ''} ${lock && r < n.max && lock !== 'Nincs képességpontod' ? 'locked' : ''}" style="--c:${color}">
    <div class="chead"><b>${n.name}</b><span class="pips">${pips}</span></div>
    <p>${fx}</p>
    <div class="cfoot">${foot}</div>
  </div>`;
}

// ---------- skill tree: a board of icon nodes joined by arrows, paths as tabs on the right ----------
const COLX = [40, 120, 200], ROWY = [32, 100, 168, 236];

/** Where every node of a path sits on the board: spells on top, then the three tiers. */
function treeLayout(P) {
  const pos = {}, edges = [];
  const two = P.spells.length === 2;
  P.spells.forEach((id, i) => { pos[id] = [two ? COLX[i * 2] : COLX[1], ROWY[0]]; });
  const tier = (t) => P.nodes.filter((n) => n.tier === t);
  [1, 2, 3].forEach((t) => tier(t).forEach((n, i) => { pos[n.id] = [COLX[i * 2], ROWY[t]]; }));
  tier(1).forEach((n, i) => edges.push([two ? P.spells[i] : P.spells[0], n.id]));
  tier(2).forEach((n, i) => edges.push([tier(1)[i].id, n.id]));
  tier(3).forEach((n, i) => edges.push([tier(2)[i].id, n.id]));
  return { pos, edges };
}

function treeBoard(pid) {
  const P = PATHS[pid], p = G.player, { pos, edges } = treeLayout(P);
  const rank = (id) => (SPELLS[id] ? p.skills[id] : talent(id));
  const lines = edges.map(([a, b]) => {
    const [x1, y1] = pos[a], [x2, y2] = pos[b];
    const d = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / d, uy = (y2 - y1) / d;
    return `<line class="${rank(b) > 0 ? 'lit' : ''}" x1="${x1 + ux * 26}" y1="${y1 + uy * 26}" x2="${x2 - ux * 30}" y2="${y2 - uy * 30}" marker-end="url(#arr${rank(b) > 0 ? 'L' : ''})"/>`;
  }).join('');
  const nodes = Object.keys(pos).map((id) => {
    const isSpell = !!SPELLS[id], n = isSpell ? null : P.nodes.find((o) => o.id === id);
    const r = rank(id), max = isSpell ? MAX_SKILL : n.max;
    const lock = isSpell ? (!spellUnlocked(id) ? 'x' : null) : talentLock(id);
    const can = isSpell ? !lock && r < max && p.skillPoints > 0 : !lock;
    const dim = r === 0 && !can && !(lock === 'Nincs képességpontod');
    const name = isSpell ? SPELLS[id].name : n.name;
    return `<button class="tn ${isSpell ? 'spell' : ''} ${r > 0 ? 'on' : ''} ${dim ? 'dim' : ''} ${can ? 'can' : ''} ${treeSel === id ? 'sel' : ''}" style="left:${pos[id][0]}px;top:${pos[id][1]}px" data-act="treesel" data-id="${id}" aria-label="${esc(name)}, ${r} / ${max}">
      ${icon(SKILL_ICON[id])}<i>${r}/${max}</i></button>`;
  }).join('');
  const [ax, ay] = pos[P.nodes.filter((n) => n.tier === 3)[0].id];
  return `<div class="tboard" style="--c:${P.color}">
    <svg viewBox="0 0 240 268" aria-hidden="true"><defs>
      <marker id="arr" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0l10 5-10 5z" fill="#0c0a0d"/></marker>
      <marker id="arrL" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0l10 5-10 5z" fill="${P.color}"/></marker>
    </defs>${lines}</svg>
    <span class="tor" style="left:${COLX[1]}px;top:${ay}px">vagy</span>
    ${nodes}
  </div>`;
}

function tplSpells() {
  const p = G.player, P = PATHS[treeTab];
  if (!SPELLS[treeSel] && !P.nodes.some((n) => n.id === treeSel)) treeSel = P.spells[0];
  if (SPELLS[treeSel] && !P.spells.includes(treeSel)) treeSel = P.spells[0];
  const spent = pathPoints(treeTab);
  const tabs = PATH_IDS.map((id) => `<button class="ttab ${id === treeTab ? 'on' : ''}" style="--c:${PATHS[id].color}" data-act="treetab" data-id="${id}"><b>${PATHS[id].name}</b><small>${PATHS[id].element ? ELEMENTS[PATHS[id].element].name : 'Oltalom'} · ${pathPoints(id)} pont</small></button>`).join('');
  const node = P.nodes.find((n) => n.id === treeSel);
  const detail = node
    ? `<p class="cap">${['', 'I. kör – alapok', `II. kör – ${TIER_NEED[2]} pont után nyílik`, `III. kör – ${TIER_NEED[3]} pont után · a kettő közül csak az egyik`][node.tier]}</p>${talentCard(node, P.color)}`
    : `<p class="cap">Varázslat</p>${spellCard(treeSel)}`;
  return `${head('Varázskönyv – Képességfa')}
  <div class="pbody scroll tree">
    <div class="twrap">
      ${treeBoard(treeTab)}
      <div class="tdetail">
        <p class="points ${p.skillPoints ? 'has' : ''}">Képességpont: <b>${p.skillPoints}</b> <small>· ebben az útban: ${spent}</small></p>
        ${detail}
        <p class="muted lore">${P.lore}</p>
      </div>
      <div class="ttabs">${tabs}</div>
    </div>
    <p class="muted lore">Koppints egy ikonra a részletekért. Szintenként 1 pont jár, minden nem fér bele – válassz. Az ellenfelek egy része ellenáll bizonyos elemeknek, másokra érzékeny: a négyzet ellenállást, a lefelé mutató ék gyenge pontot jelöl az életcsíkjuk mellett, a főellenségekét a nevük alatt olvashatod. A kombók sebzését az ellenállás nem csökkenti.</p>
    ${comboHelp()}
  </div>`;
}

const MATS = () => `Rúnapor: <b>${G.player.mats.dust}</b> · Sötét Érc: <b>${G.player.mats.ore}</b>`;

function itemHtml(it) {
  if (!it) return '';
  const leg = it.leg && LEGENDARIES[it.leg];
  return `<b style="color:${RARITY[it.rarity].color}">${esc(itemName(it))}</b>
    <small>${RARITY[it.rarity].name} ${SLOT_NAMES[it.slot].toLowerCase()} · ${it.ilvl}. tárgyszint${it.up ? ` · +${it.up} fejlesztés` : ''}</small>
    <ul>${it.affixes.map((a) => `<li>${describeAffix(a, it)}</li>`).join('')}
    ${it.rune ? `<li style="color:${RUNES[it.rune.k].color}">◆ ${runeName(it.rune)}: ${RUNES[it.rune.k].desc(it.rune.lv)}</li>` : canSocket(it) ? '<li class="muted">◇ Üres rúnafoglalat</li>' : ''}
    </ul>
    ${leg ? `<p class="legfx">★ ${leg.desc}</p>` : ''}${it.uq && UNIQUES[it.uq] ? `<p class="legfx uq">✦ ${UNIQUES[it.uq].desc}</p>` : ''}${setHtml(it)}`;
}

/** Set block of an item: the pieces (worn ones lit) and the bonuses that are active. */
function setHtml(it) {
  const S = it.set && SETS[it.set];
  if (!S) return '';
  const eq = G.player.equip, n = setCounts()[it.set] || 0;
  const pieces = Object.keys(S.pieces).map((sl) => `<span class="${eq[sl] && eq[sl].set === it.set ? 'on' : ''}">${S.pieces[sl]}</span>`).join(' · ');
  return `<div class="setfx"><b>❖ ${S.name} (${n} / ${Object.keys(S.pieces).length})</b><p>${pieces}</p>
    <ul>${S.bonuses.map((b) => `<li class="${n >= b.n ? 'on' : ''}">${b.n} darab: ${b.text}</li>`).join('')}</ul></div>`;
}

/** One line per set the hero wears pieces of (inventory screen). */
function setSummary() {
  const n = setCounts(), ids = Object.keys(n);
  if (!ids.length) return '';
  return `<p class="setsum">${ids.map((id) => `<span style="color:${SETS[id].color}">❖ ${SETS[id].name} ${n[id]} / 5</span>`).join(' · ')}</p>`;
}

/** Green "+" / red "−" lines for swapping the worn item for this one. */
function compareHtml(next, cur) {
  const rows = compareItems(next, cur);
  if (!rows.length) return '<li class="muted">Azonos értékek</li>';
  return rows.map((r) => `<li class="${r.d > 0 ? 'up' : 'down'}">${r.d > 0 ? '+' : '−'}${affixLabel(r.k, Math.abs(r.d))}</li>`).join('');
}

/** One square of the bag grid. */
const VERDICT = { 1: ['up', '▲', 'erősebb a viseltnél'], 0: ['eq', '=', 'nagyjából ugyanolyan erős'], [-1]: ['down', '▼', 'gyengébb a viseltnél'] };
function cellHtml(it, on, act = 'pick') {
  const v = VERDICT[itemVerdict(it)];
  return `<button class="cell r-${it.rarity}${it.ancient ? ' r-ancient' : ''} ${on ? 'sel' : ''}" data-act="${act}" data-where="bag" data-key="${it.id}" style="--c:${RARITY[it.rarity].color}" aria-label="${esc(itemName(it))}, ${v[2]}">
    ${itemArt(it.slot)}<i class="vd ${v[0]}">${v[1]}</i>${it.up ? `<i class="up">+${it.up}</i>` : ''}${it.rune ? `<i class="rn" style="background:${RUNES[it.rune.k].color}"></i>` : ''}${it.leg ? '<i class="st">★</i>' : it.uq ? '<i class="st uq">✦</i>' : it.set ? '<i class="st set">❖</i>' : ''}${it.lock ? '<i class="lk"></i>' : ''}
  </button>`;
}

function bagGrid(act) {
  const p = G.player;
  let h = '';
  for (let i = 0; i < BAG_MAX; i++) {
    const it = p.bag[i];
    h += it ? cellHtml(it, sel && sel.where === 'bag' && sel.key === it.id, act) : '<span class="cell empty"></span>';
  }
  return `<div class="grid">${h}</div>`;
}

const lockBtn = (it) => `<button class="ghost" data-act="lock">${it.lock ? 'Zár feloldása' : 'Zárolás'}</button>`;
// bulk actions only ever touch unlocked items that are weaker than what the hero wears
const weakerOf = (...rar) => (it) => rar.includes(it.rarity) && itemVerdict(it) < 0;
const isCommon = (it) => it.rarity === 'common';
const pickCount = (pred) => G.player.bag.filter((it) => !it.lock && pred(it));

function tplEquip() {
  const p = G.player, d = p.d;
  const slots = SLOTS.map((s) => {
    const it = p.equip[s];
    const on = sel && sel.where === 'equip' && sel.key === s;
    return `<button class="dslot ds-${s} ${it ? `r-${it.rarity}${it.ancient ? ' r-ancient' : ''}` : 'empty'} ${on ? 'sel' : ''}" style="--c:${it ? RARITY[it.rarity].color : '#4a4034'}" data-act="pick" data-where="equip" data-key="${s}" ${it ? '' : 'disabled'} aria-label="${SLOT_NAMES[s]}: ${it ? esc(itemName(it)) : 'üres'}">
      ${itemArt(s)}<small>${SLOT_NAMES[s]}</small>${it && it.up ? `<i class="up">+${it.up}</i>` : ''}${it && it.rune ? `<i class="rn" style="background:${RUNES[it.rune.k].color}"></i>` : ''}
    </button>`;
  }).join('');

  let detail = '<p class="muted">Koppints egy tárgyra: összehasonlítjuk azzal, amit éppen viselsz.</p>';
  const it = sel && findItem(sel.where, sel.key);
  if (it) {
    if (sel.where === 'bag') {
      const cur = p.equip[it.slot];
      const v = VERDICT[itemVerdict(it)];
      detail = `<p class="verdict ${v[0]}">${v[1]} ${cur ? `Ez a tárgy ${v[2]}` : 'Erre a helyre még nem viselsz semmit'} <small>(erő: ${itemScore(it)}${cur ? ` ↔ viselt: ${itemScore(cur)}` : ''})</small></p>
        <div class="item">${itemHtml(it)}</div>
        <div class="item cmp"><small class="cap">${cur ? `Csere erről: ${esc(itemName(cur))}` : 'Üres helyre kerül'}</small><ul class="diff">${compareHtml(it, cur)}</ul></div>
        ${cur ? `<div class="item wornitem"><small class="cap">Jelenleg viselve</small>${itemHtml(cur)}</div>` : ''}
        <div class="actions"><button data-act="equip" data-key="${it.id}">Felszerelés</button>${lockBtn(it)}<button class="ghost danger" data-act="discard" data-key="${it.id}" ${it.lock ? 'disabled' : ''}>${confirmDrop === it.id ? 'Biztosan eldobod?' : 'Eldobás'}</button></div>`;
    } else {
      detail = `<p class="verdict eq">Ezt a tárgyat most viseled <small>(erő: ${itemScore(it)})</small></p><div class="item">${itemHtml(it)}</div>
        <div class="actions"><button data-act="unequip" data-key="${sel.key}" ${bagFull() ? 'disabled' : ''}>Levesz</button>${lockBtn(it)}</div>`;
    }
  }
  const li = (a, b) => `<li><span>${a}</span><b>${b}</b></li>`;
  return `${head('Felszerelés')}
  <div class="pbody scroll two inv">
    <div>
      <div class="dollrow"><div class="doll">${DOLL}${slots}</div>
      <ul class="derived compact">
        ${li('Max HP', d.maxHp)}${li('Max Mana', d.maxMana)}
        ${li('Varázssebzés', '+' + Math.round((d.spellMult - 1) * 100) + '%')}${li('Kritikus esély', Math.round(d.crit * 100) + '%')}
        ${li('Sebzéscsökkentés', Math.round(d.dr * 100) + '%')}${li('Sebesség', Math.round(d.speed))}
      </ul></div>
      <div class="purse"><span>Arany: <b>${p.gold}</b></span><span>${MATS()}</span><span>Italok: <b>${p.potions}</b> élet · <b>${p.manaPotions}</b> mana</span><span>Hazatérés tekercse: <b>${p.scrolls}</b></span></div>
      ${setSummary()}
      <p class="legend"><i class="vd up">▲</i> erősebb a viseltnél · <i class="vd down">▼</i> gyengébb · <i class="vd eq">=</i> hasonló</p>
    </div>
    <div>
      <p class="cap capbar">Táska (${p.bag.length} / ${BAG_MAX})<button class="mini" data-act="sortbag" ${p.bag.length > 1 ? '' : 'disabled'}>Rendezés</button></p>
      ${bagGrid('pick')}
      <div class="detail">${detail}</div>
    </div>
  </div>`;
}

const help = () => `<ul class="help">
  <li><b>Mozgás:</b> bal hüvelykujj bárhol a képernyő bal felén (gépen: WASD)</li>
  <li><b>${SPELLS.flame.name}:</b> a nagy gomb nyomva tartva; húzd el az ujjad a kézi célzáshoz (gépen: egér)</li>
  <li><b>Varázslatok:</b> az alsó sor gombjai az élet- és a managömb között (gépen: 1–5)</li>
  <li><b>Kitérés / Italok:</b> a második sor jobb szélén (gépen: Szóköz / Q / Z)</li>
  <li><b>Társak:</b> a mancsos gombok a második sorban (gépen: G és R)</li>
  <li><b>Hazatérés tekercse:</b> a tekercses gomb a jobb oldalon – kaput nyit a táborba, onnan vissza is léphetsz (gépen: V)</li>
  <li><b>Interakció:</b> a középen megjelenő gomb – láda, NPC, barlang (gépen: E)</li>
  <li><b>Térkép:</b> koppints a jobb felső minitérképre (gépen: M) · <b>Küldetésnapló:</b> J</li>
</ul>`;

let showSettings = false;
const onOff = (v) => (v ? 'bekapcsolva' : 'kikapcsolva');

/** Graphics, haptics and sound; shared by the main menu and the pause menu. */
function tplSettings() {
  const q = G.settings.graphicsQuality || 'medium';
  const canBuzz = typeof navigator !== 'undefined' && !!navigator.vibrate;
  return `<div class="phead"><h2>Beállítások</h2><button class="x" data-act="setback" aria-label="Vissza">✕</button></div>
  <div class="pbody scroll">
    <p class="cap">Grafikai minőség</p>
    <div class="seg">${QUALITY_IDS.map((id) => `<button class="${id === q ? 'on' : ''}" data-act="quality" data-q="${id}">${QUALITY_NAMES[id]}</button>`).join('')}</div>
    <div class="menu wide"><button data-act="autoq">Automatikus minőség: ${onOff(!!G.settings.autoQuality)}</button></div>
    <p class="note left">Automatikus módban a játék figyeli a képkockaszámot: ha akadozik, lejjebb veszi a minőséget, ha tartósan simán fut, visszaemeli. Ha kézzel választasz minőséget, az automatika kikapcsol.</p>
    <p class="note left">${{ low: 'Alacsony: kevesebb részecske, egyszerűsített fények, nincsenek égésnyomok és ködrétegek – gyengébb telefonokra.', medium: 'Közepes: teljes dinamikus megvilágítás fél felbontáson, kiegyensúlyozott részecskeszám.', high: 'Magas: a legtöbb részecske és további légköri rétegek – erős készülékekre.' }[q]}</p>
    <p class="cap">Tárgyfelvétel</p>
    <div class="seg">${['Minden tárgy', 'Mágikustól', 'Ritkától'].map((n, i) => `<button class="${(G.settings.lootMin || 0) === i ? 'on' : ''}" data-act="lootmin" data-v="${i}">${n}</button>`).join('')}</div>
    <p class="note left">A hős csak a kiválasztott ritkaságú vagy annál jobb tárgyakat veszi fel; a többi a földön marad.</p>
    <p class="cap">Visszajelzés és hang</p>
    <div class="menu wide">
      <button data-act="haptics" ${canBuzz ? '' : 'disabled'}>Rezgés: ${canBuzz ? onOff(G.settings.hapticsEnabled) : 'ezen az eszközön nem érhető el'}</button>
      <button data-act="music">Zene: ${onOff(G.settings.music !== false)}</button>
      <button data-act="ambient">Háttérhang: ${onOff(G.settings.ambient)}</button>
      <button data-act="sfxtoggle">Hangeffektek: ${onOff(G.settings.sfx)}</button>
      <button data-act="fullscreen">Teljes képernyő</button>
      <button class="ghost" data-act="setback">Vissza</button>
    </div>
    ${note ? `<p class="note">${note}</p>` : ''}
  </div>`;
}

function tplPause() {
  if (showSettings) return tplSettings();
  return `<div class="phead"><h2 data-act="dbgtap">Szünet</h2><button class="x" data-act="close" aria-label="Bezárás">✕</button></div>
  <div class="pbody scroll">
    <div class="menu">
      <button data-act="close">Folytatás</button>
      <button data-act="save">Játék mentése</button>
      <button data-act="settings">Beállítások</button>
      ${G.settings.debugHidden ? '' : `<button class="ghost" data-act="debug">Tesztmód: ${G.settings.debug ? 'bekapcsolva' : 'kikapcsolva'}</button>`}
      ${G.settings.debug ? `<button data-act="cheat">+1000 Arany &amp; +1 Szint</button>
      <button data-act="cheatleg">Legendás tárgy dobása</button>
      <button data-act="cheatmats">+50 Rúnapor &amp; Érc</button>
      <button data-act="cheatweather">Időjárás váltása</button>
      <button data-act="cheatday">Napszak léptetése (+2 perc)</button>
      <button data-act="cheatwp2">2. Fejezet Útpont feloldása</button>
      <button data-act="cheatlvl5">+5 Szint</button>
      <button data-act="cheatwp3">3. Fejezet Útpont feloldása</button>
      <button data-act="cheatwp4">4. Fejezet Útpont feloldása</button>
      <button data-act="cheatxar">Teleport Xar'Thul elé</button>
      <button data-act="cheatlvl10">+10 Szint</button>
      <button class="ghost" data-act="debughide">Debug mód elrejtése</button>` : ''}
      <button class="ghost" data-act="title">Vissza a főmenübe</button>
    </div>
    <p class="note">${note || 'A játék automatikusan is ment: szintlépéskor, küldetéseknél, ládanyitáskor és menük bezárásakor.'}</p>
    ${help()}
  </div>`;
}

function tplTitle() {
  if (showSettings) return tplSettings();
  const save = hasSave();
  return `<div class="title">
    <p class="eyebrow">Sötét fantasy akció-RPG</p>
    <h1>Kies Puszta</h1>
    <p class="sub">Az égi jel öröksége. Az Ezüstláng Rendjének utolsó, négykezű varázslója a Menedéktáborból indul – a Kies Pusztán át az Árnyéklápig, a két világ közti hasadék nyomában.</p>
    <div class="menu">
      ${save ? '<button data-act="continue">Folytatás</button>' : ''}
      <button class="${save ? 'ghost' : ''}" data-act="new">${confirmNew ? 'Biztos? A mentés törlődik – koppints újra' : 'Új játék'}</button>
      <button class="ghost" data-act="settings">Beállítások</button>
    </div>
    ${help()}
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
    <div class="menu"><button data-act="respawn">Újraéledés: ${(surfaceOf().zones.find((z) => z.id === 'camp' || z.safe) || surfaceOf().zones[0]).name}</button></div>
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

function petBody() {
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
  return `<div class="pbody scroll two">
    <div>
      <p class="lead"><b style="color:${P.color}">${petName(id)}</b> · ${P.role} · ${d.lvl}. szint · XP ${d.xp} / ${petXpFor(d.lvl)}</p>
      <p class="muted">${P.desc}</p>
      ${G.flags.petEvo ? '<p class="note left">Felébresztve: +35% életerő és sebzés, 25%-kal rövidebb töltési idő.</p>' : ''}${G.flags.petSyn ? '<p class="note left">Lélekkötés: a társ minden találata a hős utolsó varázslatának elemével sújt.</p>' : ''}
      <p class="points ${d.pts ? 'has' : ''}">Fejlesztési pont: <b>${d.pts}</b> · Képességpont: <b>${d.sp}</b> · Arany: <b>${p.gold}</b></p>
      ${rows}
      <p class="cap">Míra lényei</p>
      <div class="actions">${others}</div>
      <p class="note left">A második társhelyre Míra lényei közül hívhatsz egyet; a többi a táborban vár. Ha elesik, 15 mp múlva visszatér.</p>
    </div>
    <div class="stack">
      <div class="card" style="--c:${P.color}"><div class="chead"><b>Alaptámadás</b></div><p>${P.basic}</p></div>
      ${skill('aura', 'Passzív aura a hősnek')}
      ${skill('act', 'Aktív képesség')}
      <button class="ghost" data-act="petauto">Aktív képesség: ${G.pet.auto ? 'automatikus használat' : 'kézi (HUD-gomb / R)'}</button>
    </div>
  </div>`;
}

/** The guild companion: level follows the hero, three upgradable stats, aura and active ability. */
function compBody() {
  const C = compInfo(), st = compStats(), d = compData(), pts = compPoints();
  const STATN = { atk: ['Támadás', Math.round(st.atk)], hp: ['Életerő', st.maxHp], spd: ['Sebesség', Math.round(st.spd)] };
  const rows = Object.keys(STATN).map((k) => {
    const maxed = d.up[k] >= COMP_MAX_UP;
    return `<div class="row">
      <div class="rinfo"><b>${STATN[k][0]}</b><span class="val">${STATN[k][1]}</span><small>Fejlesztés: ${d.up[k]} / ${COMP_MAX_UP}</small></div>
      <button data-act="compstat" data-k="${k}" ${!maxed && pts > 0 ? '' : 'disabled'}>${maxed ? 'Max' : '+ (1 pont)'}</button>
    </div>`;
  }).join('');
  return `<div class="pbody scroll two">
    <div>
      <div class="gcard" style="--c:${C.color}">
        <canvas class="gmini" data-guild="${guildId()}" data-only="comp" width="132" height="120"></canvas>
        <div>
          <b style="color:${C.color}">${C.name}, ${C.title}</b>
          <small>${C.role} · ${compLevel()}. szint – veled együtt lép szintet</small>
          <small>${C.desc}</small>
        </div>
      </div>
      ${G.flags.petEvo ? '<p class="note left">Felébresztve: +35% életerő és sebzés, 25%-kal rövidebb töltési idő.</p>' : ''}${G.flags.petSyn ? '<p class="note left">Lélekkötés: minden találata az utolsó varázslatod elemével sújt.</p>' : ''}
      <p class="points ${pts ? 'has' : ''}">Fejlesztési pont: <b>${pts}</b> <span class="muted">· szintenként egy jár</span></p>
      ${rows}
      <p class="note left">${C.name} a prológus óta veled van, és a barlangokba is követ. Ha elesik, ${COMP_REVIVE} mp múlva visszatér. ${G.pet.active ? 'A második társhelyen Míra lénye harcol mellette.' : 'A második társhely a 10. szinttől tölthető be Míra lényeivel.'}</p>
    </div>
    <div class="stack">
      <div class="card" style="--c:${C.color}"><div class="chead"><b>${C.aura[0]}</b></div><small>Állandó aura</small><p>${C.aura[1]}</p></div>
      <div class="card" style="--c:${C.color}"><div class="chead"><b>${C.act[0]}</b></div><small>Aktív képesség · töltési idő ${compCd().toFixed(1).replace('.0', '').replace('.', ',')} mp</small><p>${C.act[1]}</p></div>
      <button class="ghost" data-act="compauto">Aktív képesség: ${d.auto ? 'automatikus használat' : 'kézi (HUD-gomb / G)'}</button>
    </div>
  </div>`;
}

/** Companion panel with the two companion slots as tabs. */
function tplPet() {
  const pet = G.pet.active;
  if (!hasGuild() || (petTab === 'pet' && !pet)) petTab = hasGuild() ? 'comp' : 'pet';
  const tabs = hasGuild() ? `<div class="seg ptabs">
    <button class="${petTab === 'comp' ? 'on' : ''}" data-act="pettab" data-id="comp">1. társhely · ${compInfo().name}</button>
    <button class="${petTab === 'pet' ? 'on' : ''}" data-act="pettab" data-id="pet" ${pet ? '' : 'disabled'}>2. társhely · ${pet ? PETS[pet].name : 'üres'}</button>
  </div>` : '';
  return `${head('Társak')}${tabs}${petTab === 'pet' ? petBody() : compBody()}`;
}

function tplPetshop() {
  const p = G.player;
  const cards = PET_IDS.map((id) => {
    const P = PETS[id], own = G.pet.owned[id];
    let btn;
    if (own) btn = id === G.pet.active ? '<span class="tag">A második társhelyen áll</span>' : `<button data-act="petswitch" data-id="${id}">Álljon ő mellém</button>`;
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
    <p class="points has">Aranyad: <b>${p.gold}</b> <span class="muted">· A második társhelyre egyszerre egy lény állhat${hasGuild() ? `; ${compInfo().name} közben végig veled marad` : ''}.</span></p>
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

/** Every item the smith can work on: worn pieces first, then the bag. */
function forgeList(filter) {
  const p = G.player, out = [];
  for (const s of SLOTS) if (p.equip[s] && (!filter || filter(p.equip[s]))) out.push({ it: p.equip[s], where: 'equip', key: s });
  for (const it of p.bag) if (!filter || filter(it)) out.push({ it, where: 'bag', key: it.id });
  return out;
}

function forgeItems(filter, empty) {
  return forgeList(filter).map(({ it, where, key }) => {
    const on = sel && sel.where === where && sel.key === key;
    return `<button class="bagitem ${on ? 'sel' : ''}" data-act="pick" data-where="${where}" data-key="${key}" style="--c:${RARITY[it.rarity].color}">
      <small>${SLOT_NAMES[it.slot]}${where === 'equip' ? ' · viselt' : ''}${it.rune ? ' · ◆' : ''}</small><span>${esc(itemName(it))}</span>
    </button>`;
  }).join('') || `<p class="muted">${empty}</p>`;
}

function shopTrade() {
  const p = G.player;
  const bag = p.bag.map((it) => `<button class="bagitem" data-act="sell" data-key="${it.id}" style="--c:${RARITY[it.rarity].color}" ${it.lock ? 'disabled' : ''}>
      <small>${it.lock ? 'Zárolva · ' : ''}${SLOT_NAMES[it.slot]} · elad: ${sellValue(it)} arany · <i class="vd ${VERDICT[itemVerdict(it)][0]}">${VERDICT[itemVerdict(it)][1]}</i> ${VERDICT[itemVerdict(it)][2]}</small><span>${esc(itemName(it))}</span>
    </button>`).join('') || '<p class="muted">Nincs eladható tárgy a táskádban.</p>';
  const commons = pickCount(isCommon);
  const cg = commons.reduce((a, it) => a + sellValue(it), 0);
  const weak = pickCount(weakerOf('magic')), wg = weak.reduce((a, it) => a + sellValue(it), 0);
  return `<div>
      <div class="row"><div class="rinfo"><b>Életital</b><span class="val">${p.potions} / ${MAX_POTIONS}</span><small>Visszaadja az életerőd 45%-át.</small></div>
        <button data-act="buy" ${p.gold >= POTION_PRICE && p.potions < MAX_POTIONS ? '' : 'disabled'}>${POTION_PRICE} arany</button></div>
      <div class="row"><div class="rinfo"><b>Manaital</b><span class="val">${p.manaPotions} / ${MAX_POTIONS}</span><small>Visszaadja a manád 60%-át.</small></div>
        <button data-act="buymana" ${p.gold >= MANA_POTION_PRICE && p.manaPotions < MAX_POTIONS ? '' : 'disabled'}>${MANA_POTION_PRICE} arany</button></div>
      <div class="row"><div class="rinfo"><b>Hazatérés tekercse</b><span class="val">${p.scrolls} / ${MAX_SCROLLS}</span><small>Kaput nyit a táborba, és vissza is hoz oda, ahonnan jöttél.</small></div>
        <button data-act="buyscroll" ${p.gold >= SCROLL_PRICE && p.scrolls < MAX_SCROLLS ? '' : 'disabled'}>${SCROLL_PRICE} arany</button></div>
      <button class="wide" data-act="sellcommon" ${commons.length ? '' : 'disabled'}>Minden közönséges (fehér) tárgy eladása${commons.length ? ` (${commons.length} db · ${cg} arany)` : ''}</button>
      <button class="wide" data-act="sellweak" ${weak.length ? '' : 'disabled'}>Minden gyengébb (▼) mágikus tárgy eladása${weak.length ? ` (${weak.length} db · ${wg} arany)` : ''}</button>
      <p class="note left">${note || '„Jó vasat adok jó aranyért. A felesleges csecsebecséidet is megveszem.”'}</p>
    </div>
    <div>
      <p class="cap">Eladás – koppints a tárgyra (${p.bag.length} / ${BAG_MAX})</p>
      <div class="bag">${bag}</div>
    </div>`;
}

function shopForge() {
  const p = G.player;
  const it = sel && findItem(sel.where, sel.key);
  let detail = '<p class="muted">Válassz tárgyat a fejlesztéshez vagy a szétbontáshoz.</p>';
  if (it) {
    const maxed = (it.up || 0) >= maxUpgrade(), c = upgradeCost(it), y = salvageYield(it);
    const need = (have, n, label) => `<span class="${have >= n ? '' : 'lack'}">${n} ${label}</span>`;
    detail = `<div class="item">${itemHtml(it)}</div>
      ${maxed ? `<p class="note left">Ez a tárgy elérte a jelenleg elérhető legmagasabb (+${maxUpgrade()}) fejlesztést.${maxUpgrade() < 8 ? ' Alamahn a Megtört Bástya terveiből tanulhatna többet.' : maxUpgrade() < 10 ? ' A Bukott Főváros ősi kohója még ennél is többre képes.' : ''}</p>` : `<p class="cost">+${(it.up || 0) + 1} ára: ${need(p.gold, c.gold, 'arany')} · ${need(p.mats.dust, c.dust, 'Rúnapor')}${c.ore ? ` · ${need(p.mats.ore, c.ore, 'Sötét Érc')}` : ''} <small>(minden érték +10%)</small></p>`}
      <div class="actions">
        <button data-act="upgrade" ${canUpgrade(it) ? '' : 'disabled'}>${maxed ? 'Maximális' : `Fejlesztés +${(it.up || 0) + 1}`}</button>
        ${sel.where === 'bag' ? `<button class="ghost danger" data-act="salvage" data-key="${it.id}" ${it.lock ? 'disabled' : ''}>${it.lock ? 'Zárolva – ' : ''}Szétbontás (+${y.dust} por${y.ore ? `, +${y.ore} érc` : ''})</button>` : ''}
      </div>`;
  }
  return `<div>
      <p class="cap">Tárgyaid</p>
      <div class="bag">${forgeItems(null, 'Nincs egyetlen tárgyad sem.')}</div>
      <button class="wide" data-act="salvweak" ${pickCount(weakerOf('common', 'magic')).length ? '' : 'disabled'}>Minden gyengébb (▼) fehér és kék tárgy szétbontása${pickCount(weakerOf('common', 'magic')).length ? ` (${pickCount(weakerOf('common', 'magic')).length} db)` : ''}</button>
    </div>
    <div>
      <div class="detail">${detail}</div>
      <p class="note left">${note || 'A szétbontott tárgyból Rúnapor és Sötét Érc lesz; a beleillesztett rúnát visszakapod. Viselt tárgyat nem lehet szétbontani.'}</p>
    </div>`;
}

function shopRunes() {
  const p = G.player;
  const it = sel && findItem(sel.where, sel.key);
  const runes = ownedRunes();
  let detail = '<p class="muted">Válassz egy Ritka vagy Legendás tárgyat a rúna beillesztéséhez.</p>';
  if (it && canSocket(it)) {
    const list = runes.map((r) => `<div class="row">
        <div class="rinfo"><b style="color:${RUNES[r.k].color}">${runeName(r)}</b><span class="val">${r.n} db</span><small>${RUNES[r.k].desc(r.lv)}</small></div>
        <button data-act="socket" data-k="${r.k}" data-lv="${r.lv}" ${p.gold >= socketCost(r.lv) ? '' : 'disabled'}>${socketCost(r.lv)} arany</button>
      </div>`).join('') || '<p class="muted">Nincs rúnaköved. Elit szörnyek, főellenségek és rúnás ládák rejtik őket.</p>';
    detail = `<div class="item">${itemHtml(it)}</div>
      ${it.rune ? '<p class="note left">Az új rúna felülírja a régit – a régi rúna elvész.</p>' : ''}
      ${list}`;
  }
  const own = runes.map((r) => `<li><span style="color:${RUNES[r.k].color}">◆ ${runeName(r)}</span><b>${r.n} db</b></li>`).join('');
  return `<div>
      <p class="cap">Ritka és Legendás tárgyaid</p>
      <div class="bag">${forgeItems(canSocket, 'Rúnát csak Ritka (sárga) vagy Legendás (narancs) tárgyba lehet illeszteni.')}</div>
      ${own ? `<p class="cap">Rúnaköveid</p><ul class="derived compact">${own}</ul>` : ''}
    </div>
    <div>
      <div class="detail">${detail}</div>
      ${note ? `<p class="note left">${note}</p>` : ''}
    </div>`;
}

function tplShop() {
  const p = G.player;
  const tab = (id, label) => `<button class="${shopTab === id ? 'on' : ''}" data-act="shoptab" data-id="${id}">${label}</button>`;
  const body = shopTab === 'forge' ? shopForge() : shopTab === 'runes' ? shopRunes() : shopTrade();
  return `${head('Alamahn műhelye')}
  <div class="tabs">${tab('trade', 'Kereskedés')}${tab('forge', 'Bontás és Kovácsolás')}${tab('runes', 'Rúnakövek')}
    <span class="res">Arany: <b>${p.gold}</b> · ${MATS()}</span></div>
  <div class="pbody scroll two">${body}</div>`;
}

function epilogueStats() {
  const p = G.player, t = Math.floor(G.run.time || 0);
  const legs = [...Object.values(p.equip), ...p.bag].filter((it) => it && it.rarity === 'legendary').length;
  const rows = [
    ['Elért szint', p.level],
    ['Legyőzött szörnyek', G.run.kills],
    ['Legyőzött elitek', G.run.elites || 0],
    ['Legyőzött főellenségek', G.run.bossKills],
    ['Halálok száma', G.run.deaths || 0],
    ['Teljesített küldetések', `${QUEST_ORDER.filter((q) => qState(q) === 'done').length} / ${QUEST_ORDER.length}`],
    ['Legendás tárgyak', legs],
    ['Játékidő', `${Math.floor(t / 3600)} ó ${Math.floor((t % 3600) / 60)} p`],
  ];
  return `<ul class="derived epistats">${rows.map(([k, v], i) => `<li style="animation-delay:${0.25 + i * 0.12}s"><span>${k}</span><b>${v}</b></li>`).join('')}</ul>`;
}

function tplStory() {
  const S = STORY[story.id], last = story.page >= S.pages.length - 1;
  const page = esc(S.pages[story.page]).replace('{társ}', `${compInfo().name}, ${compInfo().title}`);
  if (S.epilogue) {
    const card = S.cards[story.page];
    return `<div class="title story epi" data-page="${story.page}">
    <div class="sigil sigil-${card.sigil}"><i></i><i></i><i></i><i></i></div>
    <p class="eyebrow">${S.eyebrow} · ${story.page + 1} / ${S.pages.length}</p>
    <h2>${card.title}</h2>
    <p class="storytext">${page}</p>
    ${last ? epilogueStats() : ''}
    <div class="menu"><button data-act="storynext">${last ? S.button : 'Tovább'}</button></div>
    <p class="epidots">${S.cards.map((_, i) => `<i class="${i === story.page ? 'on' : ''}"></i>`).join('')}</p>
  </div>`;
  }
  return `<div class="title story">
    <p class="eyebrow">${S.eyebrow} · ${story.page + 1} / ${S.pages.length}</p>
    <h2>${S.title}</h2>
    <p class="storytext">${page}</p>
    <div class="menu">
      <button data-act="storynext">${last ? S.button : 'Tovább'}</button>
      ${last ? '' : '<button class="ghost" data-act="close">Átugrás</button>'}
    </div>
  </div>`;
}

const TPL = { stats: tplStats, spells: tplSpells, equip: tplEquip, pause: tplPause, title: tplTitle, death: tplDeath, quests: tplQuests, pet: tplPet, petshop: tplPetshop, guild: tplGuild, dialog: tplDialog, shop: tplShop, story: tplStory, waypoint: tplWaypoint, riftgate: tplRiftgate, puzzle: tplPuzzle };

function render() {
  if (!current) return;
  const scroller = panel.querySelector('.scroll');
  const top = scroller ? scroller.scrollTop : 0;
  panel.className = `panel panel-${current}`;
  panel.innerHTML = TPL[current]();
  const ns = panel.querySelector('.scroll');
  if (ns) ns.scrollTop = top;
  if (reveal && ns) {
    // a freshly picked bag item: bring its sheet into view (it sits under the 30-cell grid)
    const d = panel.querySelector('.detail');
    if (d) { const dr = d.getBoundingClientRect(), sr = ns.getBoundingClientRect(); if (dr.top > sr.bottom - 90) ns.scrollTop += dr.top - sr.top - 6; }
  }
  reveal = false;
  refreshTopbar();
  if (!portraitRaf && panel.querySelector('canvas[data-guild]')) portraitRaf = requestAnimationFrame(paintPortraits);
}

// gear shown on the guild chooser while the hero wears nothing yet: a full set, so the look of worn items can be judged
const SHOW_GEAR = Object.fromEntries(SLOTS.map((sl, i) => [sl, { rarity: ['rare', 'magic', 'rare', 'legendary', 'magic'][i % 5] }]));
const portraitGear = (showcase) => (showcase && !SLOTS.some((sl) => G.player.equip[sl]) ? SHOW_GEAR : G.player.equip);

const STILL_COMP = { face: -1, moving: false, ph: 0, bite: 0 };

/** Animate the procedural portraits (hero and companion) of the open menu. */
function paintPortraits(ts) {
  portraitRaf = 0;
  const list = current ? panel.querySelectorAll('canvas[data-guild]') : [];
  if (!list.length) return;
  const t = ts / 1000;
  for (const cv of list) {
    const c = cv.getContext('2d'), w = cv.width, h = cv.height, id = cv.dataset.guild, g = GUILDS[id];
    c.clearRect(0, 0, w, h);
    const gr = c.createRadialGradient(w / 2, h * 0.6, 8, w / 2, h * 0.6, w * 0.7);
    gr.addColorStop(0, `rgba(${g.rgb[2]},0.5)`); gr.addColorStop(1, 'rgba(8,6,10,0)');
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
    if (cv.dataset.only === 'comp') {
      const sc = h / (22 - COMPS[g.comp].top);
      c.save(); c.translate(w * 0.5, h * 0.9); c.scale(sc, sc); drawCompSprite(c, g.comp, STILL_COMP, t); c.restore();
      continue;
    }
    const gear = cv.dataset.gear === '1', sc = h / (gear ? 94 : 120), both = !!cv.dataset.comp; // the character sheet portrait is framed tighter
    // the chooser shows the hero mid-cast every few seconds, so the rune vortex is seen
    drawHeroPortrait(c, id, w * (both ? 0.31 : 0.5), h * (gear ? 0.95 : 0.92), sc, t, both && t % 5 > 2.6, cv.dataset.gear ? portraitGear(cv.dataset.gear === 'show') : null);
    if (both) { c.save(); c.translate(w * 0.8, h * 0.92); c.scale(sc * 0.82, sc * 0.82); drawCompSprite(c, g.comp, STILL_COMP, t); c.restore(); }
  }
  portraitRaf = requestAnimationFrame(paintPortraits);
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
      if (p.skillPoints > 0 && p.skills[id] < MAX_SKILL && spellUnlocked(id)) { p.skills[id]++; p.skillPoints--; sfx('item'); }
      break;
    }
    case 'treesel': treeSel = b.dataset.id; break;
    case 'treetab': treeTab = b.dataset.id; treeSel = PATHS[treeTab].spells[0]; { const sc = panel.querySelector('.scroll'); if (sc) sc.scrollTop = 0; } break;
    case 'talent':
      if (learnTalent(b.dataset.id)) { recalc(p); sfx('item'); }
      break;
    case 'pick':
      sel = { where: b.dataset.where, key: b.dataset.key };
      confirmDrop = null; note = '';
      reveal = current === 'equip' && sel.where === 'bag';
      break;
    case 'equip': {
      const it = equipFromBag(b.dataset.key);
      if (it) { sel = { where: 'equip', key: it.slot }; sfx('item'); }
      break;
    }
    case 'unequip': {
      const it = unequip(b.dataset.key);
      if (it) sel = { where: 'bag', key: it.id };
      break;
    }
    case 'discard':
      if (confirmDrop !== b.dataset.key) { confirmDrop = b.dataset.key; break; }
      discard(b.dataset.key); confirmDrop = null; sel = null;
      break;
    case 'sell': {
      const i = p.bag.findIndex((it) => it.id === b.dataset.key);
      if (i >= 0) { p.gold += sellValue(p.bag[i]); p.bag.splice(i, 1); sel = null; sfx('gold'); }
      break;
    }
    case 'sellcommon': {
      const g = sellWhere(isCommon);
      if (g > 0) { note = `Eladva: +${g} arany.`; sfx('gold'); }
      break;
    }
    case 'sellweak': {
      const g = sellWhere(weakerOf('magic'));
      if (g > 0) { note = `Eladva: +${g} arany.`; sfx('gold'); }
      break;
    }
    case 'salvweak': {
      const y = salvageWhere(weakerOf('common', 'magic'));
      if (y) { note = `Szétbontva ${y.n} tárgy: +${y.dust} Rúnapor${y.ore ? `, +${y.ore} Sötét Érc` : ''}.`; sel = null; sfx('forge'); }
      break;
    }
    case 'lock': if (sel) toggleLock(sel.where, sel.key); confirmDrop = null; break;
    case 'sortbag': sortBag(); sfx('item'); break;
    case 'lootmin': G.settings.lootMin = +b.dataset.v || 0; savePrefs(); break;
    case 'shoptab': shopTab = b.dataset.id; sel = null; note = ''; break;
    case 'upgrade': {
      const it = sel && findItem(sel.where, sel.key);
      if (it && upgradeItem(it)) { note = `${itemName(it)} – a fejlesztés sikerült.`; sfx('forge'); }
      break;
    }
    case 'salvage': {
      const y = salvage(b.dataset.key);
      if (y) { note = `Szétbontva: +${y.dust} Rúnapor${y.ore ? `, +${y.ore} Sötét Érc` : ''}.`; sel = null; sfx('forge'); }
      break;
    }
    case 'socket': {
      const it = sel && findItem(sel.where, sel.key);
      if (it && socketRune(it, b.dataset.k, +b.dataset.lv)) { note = `${runeName(it.rune)} beillesztve.`; sfx('rune'); }
      break;
    }
    case 'buy':
      if (p.gold >= POTION_PRICE && p.potions < MAX_POTIONS) { p.gold -= POTION_PRICE; p.potions++; sfx('potion'); }
      break;
    case 'buymana':
      if (p.gold >= MANA_POTION_PRICE && p.manaPotions < MAX_POTIONS) { p.gold -= MANA_POTION_PRICE; p.manaPotions++; sfx('potion'); }
      break;
    case 'buyscroll':
      if (p.gold >= SCROLL_PRICE && p.scrolls < MAX_SCROLLS) { p.gold -= SCROLL_PRICE; p.scrolls++; sfx('item'); }
      break;
    case 'pz': {
      const chest = puzzleChest(), r = puzzleAct(b.dataset);
      if (r) { closeMenu(); openChest(chest, r === 'open'); if (r === 'force') forceNote(); return; }
      break;
    }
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
      if (buyPet(b.dataset.id)) { openMenu('pet', 'pet'); return; }
      break;
    case 'petswitch': setActivePet(b.dataset.id); sfx('item'); break;
    case 'petstat': if (upgradeStat(b.dataset.k)) sfx('item'); break;
    case 'petskill': if (upgradeSkill(b.dataset.k)) sfx('level'); break;
    case 'petauto': G.pet.auto = !G.pet.auto; break;
    case 'pettab': petTab = b.dataset.id; break;
    case 'compstat': if (upgradeComp(b.dataset.k)) sfx('item'); break;
    case 'compauto': compData().auto = !compData().auto; break;
    case 'guildsel': guildSel = b.dataset.id; { const sc = panel.querySelector('.scroll'); if (sc) sc.scrollTop = 0; } break;
    case 'guildpick': {
      // the oath: guild look, bonus, spells and the starter companion all take effect at once
      G.flags.guild = guildSel;
      applyGuildSpells();
      recalc(p);
      p.hp = p.d.maxHp; p.mana = p.d.maxMana;
      spawnComp();
      sfx('level');
      saveGame();
      const g = guild(), C = compInfo();
      if (!G.flags.introSeen) { openMenu('story', 'intro'); return; }
      closeMenu();
      banner(g.name, `${C.name}, ${C.title} melléd szegődött`, 4.5, g.color);
      return;
    }
    case 'debug': G.settings.debug = !G.settings.debug; break;
    case 'cheat':
      p.gold += 1000;
      gainXp(xpForLevel(p.level) - p.xp);
      note = `Tesztmód: +1000 arany, ${p.level}. szint.`;
      break;
    case 'save':
      note = saveGame() ? 'A játék elmentve.' : 'A mentés nem sikerült: a böngésző tárhelye nem érhető el.';
      break;
    case 'cheatleg':
      dropItem(p.x + 46, p.y + 10, generateItem(Math.max(1, p.level), 'legendary'));
      closeMenu();
      return;
    case 'cheatmats':
      p.mats.dust += 50; p.mats.ore += 50;
      note = `Tesztmód: +50 Rúnapor és +50 Sötét Érc (összesen ${p.mats.dust} / ${p.mats.ore}).`;
      break;
    case 'cheatwp2': G.flags.wp2 = true; note = 'Tesztmód: az Árnyékláp Útpontja feloldva – keresd a rúnakövet a táborban.'; break;
    case 'cheatlvl5':
    case 'cheatlvl10':
      for (let i = 0; i < (act === 'cheatlvl10' ? 10 : 5); i++) gainXp(xpForLevel(p.level) - p.xp);
      note = `Tesztmód: ${p.level}. szint.`;
      break;
    case 'cheatwp3': G.flags.wp2 = G.flags.wp3 = true; note = 'Tesztmód: a Bukott Főváros Útpontja feloldva – keresd a rúnakövet a táborban.'; break;
    case 'cheatwp4': G.flags.wp2 = G.flags.wp3 = G.flags.wp4 = true; note = 'Tesztmód: a Dermedt Orom Útpontja feloldva – keresd a rúnakövet a táborban.'; break;
    case 'cheatxar': {
      // finish everything before the final quest, then jump in front of the throne room
      for (const q of QUEST_ORDER) if (QUESTS[q].main && q !== 'o5' && (QUESTS[q].chapter || 1) < 4) G.quests[q] = { s: 'done', c: {} };
      Object.assign(G.flags, { malakor: true, catGuard: true, seal: true, introSeen: true, outroSeen: true, wp2: true, wp3: true, vaelenMet: true, vorgath: true, vortexTaught: true, codex: true, archivist: true, forgeLord: true, voidcore: true, story_intro2: true, story_outro2: true, story_intro3: true });
      for (const id of ['s1', 's2', 's3']) G.riftsClosed[id] = true;
      if (!G.quests.o5 || G.quests.o5.s !== 'done') G.quests.o5 = { s: 'active', c: {} };
      closeMenu();
      p.hp = p.d.maxHp; p.mana = p.d.maxMana;
      G.hooks.travel('capital', areas.capital.arena.x, areas.capital.arena.y + 300);
      return;
    }
    case 'dbgtap':
      // hidden gesture: five taps on the title bring the test mode toggle back
      dbgTaps = (dbgTaps || 0) + 1;
      if (dbgTaps >= 5 && G.settings.debugHidden) { dbgTaps = 0; G.settings.debugHidden = false; note = 'A tesztmód kapcsolója újra látható.'; break; }
      return;
    case 'debughide':
      G.settings.debug = false; G.settings.debugHidden = true;
      note = 'A tesztmód elrejtve. Visszahozható: koppints ötször a „Szünet” címre.';
      break;
    case 'riftenter':
      G.flags.riftDepth = Math.max(1, Math.min(+b.dataset.d || 1, G.flags.riftBest || 1));
      closeMenu();
      G.hooks.travel('endless', areas.endless.start.x, areas.endless.start.y);
      return;
    case 'torment':
      G.flags.torment = Math.max(0, Math.min(TORMENT.length - 1, +b.dataset.l || 0));
      if ((G.flags.riftBest || 0) < tormentNeed(G.flags.torment)) { G.flags.torment = 0; break; }
      // re-roll the world with the new difficulty (the hero stands in a safe camp)
      for (const k in areas) areas[k].populated = false;
      populateArea(); world.populated = true;
      note = G.flags.torment ? `${TORMENT[G.flags.torment]} bekapcsolva – a világ szörnyei megerősödtek.` : 'A Kín kikapcsolva – a világ visszatért a rendes kerékvágásba.';
      sfx(G.flags.torment ? 'boss' : 'item');
      saveGame();
      break;
    case 'wptravel': {
      const W = WAYPOINTS[+b.dataset.i], a = areas[W.area];
      if (!W.open(G.flags)) break;
      closeMenu();
      G.hooks.travel(W.area, a.start.x, a.start.y);
      return;
    }
    case 'settings': showSettings = true; note = ''; break;
    case 'setback': showSettings = false; note = ''; break;
    case 'quality': setQuality(b.dataset.q); setAutoQuality(false); savePrefs(); break;
    case 'autoq': setAutoQuality(!G.settings.autoQuality); savePrefs(); break;
    case 'haptics': G.settings.hapticsEnabled = !G.settings.hapticsEnabled; savePrefs(); haptic('combo'); break;
    case 'cheatweather': toggleWeather(); note = 'Az időjárás fordul.'; break;
    case 'cheatday': G.time += 120; note = 'Telik az idő.'; break;
    case 'music': G.settings.music = G.settings.music === false; setMusicOn(G.settings.music); savePrefs(); break;
    case 'ambient': G.settings.ambient = !G.settings.ambient; G.settings.soundTouched = true; setAmbientOn(G.settings.ambient); break;
    case 'sfxtoggle': G.settings.sfx = !G.settings.sfx; G.settings.soundTouched = true; setMuted(!G.settings.sfx); break;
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
  if (current === 'pet' && !G.pet.active && !hasGuild()) { closeMenu(); return; }
  render();
}
