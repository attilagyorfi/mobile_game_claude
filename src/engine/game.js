// Game orchestrator: delta-time loop, camera, area transitions and the render
// pipeline (ground -> y-sorted actors -> lightmap darkness -> glows -> HUD).
import { G, banner, toast } from './state.js';
import { clamp, makeCanvas } from './utils.js';
import { initInput, input } from './input.js';
import { updateParticles, drawParticles, clearParticles, drawGlow } from './particles.js';
import { updateInteract } from './interact.js';
import { initWorld, world, areas, setArea, zoneAt, surfaceOf, drawGround, drawProp, drawAreaGlow, emitAreaFx, lightOn, inCamp } from '../world/world.js';
import { STORY } from '../story/story.js';
import { createPlayer, updatePlayer, respawnPlayer } from '../player/player.js';
import { drawPlayer } from '../player/playerRender.js';
import { updateSpells, drawSpellGround, drawSpellAir, clearSpells, applyGuildSpells } from '../spells/spells.js';
import { updateEnemies, updateProjectiles, drawEnemy, drawEnemyGround, drawProjectile } from '../enemies/enemies.js';
import { populateArea, updateSpawns } from '../enemies/spawns.js';
import { updateDrops, drawDrop } from '../loot/drops.js';
import { drawChest } from '../chests/chests.js';
import { drawNpc } from '../npcs/npcs.js';
import { spawnPet, updatePet, drawPet, drawPetGlow, petToPlayer } from '../pet/pet.js';
import { spawnComp, updateComp, drawComp, drawCompGlow, compToPlayer } from '../guild/companion.js';
import { hasGuild, guild } from '../guild/guilds.js';
import { initFog, revealFog } from '../minimap/minimap.js';
import { questEvent } from '../quests/quests.js';
import { drawHUD } from '../ui/hud.js';
import { initMenus, openMenu, closeMenu, refreshTopbar, currentMenu } from '../ui/menus.js';
import { saveGame, loadGame, clearSave } from '../save/save.js';
import { updateAudio, setMuted, setAmbientOn, setAmbience, setMusic, setMusicOn, sfx } from '../audio/audio.js';
import { updateHazards, drawHazards, clearHazards } from '../elites/elites.js';
import { drawComboFx } from '../combos/combos.js';
import { Q, loadPrefs, haptic, watchFrame, QUALITY_NAMES } from './quality.js';
import { updateFx, drawFxGround, drawFxAir, eachFxLight, clearFx } from '../fx/fx.js';
import { updateAtmosphere, drawAtmosphere, skyLight } from '../fx/atmosphere.js';
import { drawTitleScene } from '../ui/titleScene.js';
import { drawTownPortal } from '../world/townPortal.js';
import { updateDungeon } from '../dungeon/dungeon.js';

let canvas, ctx, stage;
let last = 0;
let autosaveT = 0;
let uiT = 0;
let fogT = 0;
let maxDpr = 2; // lowered automatically on slow devices (adaptive resolution)
let perfT = 0;
let perfN = 0;
let lightCv = null, lightCtx = null; // low-resolution darkness / light map
let lightScale = 0.5; // follows the graphics quality (0.25 on low)
const sortList = [];
const motes = [];

function resize() {
  const v = G.view;
  v.w = Math.max(200, stage.clientWidth);
  v.h = Math.max(200, stage.clientHeight);
  v.dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
  canvas.width = Math.floor(v.w * v.dpr);
  canvas.height = Math.floor(v.h * v.dpr);
  const m = Math.min(v.w, v.h);
  v.zoom = clamp(m / 480, 0.7, 1.3);
  v.ui = clamp(m / 400, 0.8, 1.35);
  lightScale = Q().light;
  lightCv = makeCanvas(Math.ceil(v.w * lightScale), Math.ceil(v.h * lightScale));
  lightCtx = lightCv.getContext('2d');
}

function snapCamera() {
  const p = G.player;
  G.cam.x = p.x; G.cam.y = p.y - 20;
  clampCamera();
}

function clampCamera() {
  const v = G.view, c = G.cam;
  const hw = v.w / v.zoom / 2, hh = v.h / v.zoom / 2;
  c.x = hw * 2 >= world.w ? world.w / 2 : clamp(c.x, hw, world.w - hw);
  c.y = hh * 2 >= world.h ? world.h / 2 : clamp(c.y, hh, world.h - hh);
}

/** Apply a (normalised) save or start a fresh chapter. Always begins in the camp. */
function startGame(saved) {
  G.texts.length = 0;
  G.boss = null; G.banner = null; G.toast = null; G.fade = null; G.interact = null; G.pendingStory = null;
  clearParticles(); clearSpells(); clearHazards(); clearFx();
  G.quests = saved ? saved.quests : {};
  G.flags = saved ? saved.flags : {};
  G.chestsOpened = saved ? saved.chestsOpened : {};
  G.riftsClosed = saved ? saved.riftsClosed : {};
  G.pet = saved ? saved.pet : { active: null, owned: {}, auto: true, comp: { up: { atk: 0, hp: 0, spd: 0 }, auto: true } };
  applyGuildSpells();
  G.run = saved ? saved.run : { kills: 0, bossKills: 0, deaths: 0, elites: 0, minis: 0 };
  if (saved) { G.settings.debug = saved.settings.debug; G.settings.trackerHidden = saved.settings.trackerHidden; if (!G.settings.soundTouched) applySound(saved.settings); }
  else { G.settings.debug = false; G.settings.trackerHidden = false; }
  for (const id in areas) {
    const a = areas[id];
    a.enemies.length = 0; a.drops.length = 0; a.projectiles.length = 0; a.populated = false;
    for (const c of a.chests) c.openAt = undefined;
  }
  initFog(saved ? saved.fog : null);
  // continue in the camp of the chapter the hero was last in
  const last = G.flags.lastSurface;
  setArea(last && areas[last] && areas[last].kind !== 'cave' ? last : 'waste');
  populateArea(); world.populated = true;
  G.player = createPlayer(saved ? saved.player : null);
  G.player.x = world.start.x; G.player.y = world.start.y;
  spawnPet();
  spawnComp();
  G.zone = '';
  revealFog(G.player.x, G.player.y);
  snapCamera();
  closeMenu();
  G.mode = 'play';
  // a new hero (or a save from before the guilds) first swears to one of the five orders
  if (!hasGuild()) openMenu('guild');
  else if (!G.flags.introSeen) openMenu('story', 'intro');
  else if (saved && saved.migrated) banner('Üdv újra a pusztán', 'A régi mentésed betöltve – Aldrik a Menedéktáborban vár', 4.5);
}

function applySound(st) {
  G.settings.sfx = st.sfx !== false; G.settings.ambient = st.ambient !== false;
  setMuted(!G.settings.sfx); setAmbientOn(G.settings.ambient);
}

/** Fade out, switch area, fade in. */
function travel(to, x, y, keep = false) {
  if (G.fade) return;
  sfx('portal');
  G.fade = { t: 0, dur: 0.9, done: false, to, x, y, keep };
}

function switchArea(to, x, y, keep) {
  const p = G.player;
  clearSpells(); clearParticles(); clearHazards(); clearFx();
  G.texts.length = 0;
  setArea(to);
  // caves are repopulated on every visit - except when the hero steps back through a town portal
  if (world.kind === 'cave' && !(keep && world.enemies.length)) { world.drops.length = 0; if (world.prepare) world.prepare(); populateArea(); }
  else if (!world.populated) { populateArea(); world.populated = true; }
  p.x = x; p.y = y; p.dashT = 0; p.cast = null; p.iframes = 1;
  petToPlayer();
  compToPlayer();
  G.zone = '';
  G.interact = null;
  revealFog(p.x, p.y);
  snapCamera();
  if (world.kind === 'cave') banner(world.name, world.enterText || '', 3);
  else {
    G.flags.lastSurface = to;
    if (world.chapter > 1) G.flags[`ch${world.chapter}`] = true;
    const intro = `intro${world.chapter}`;
    if (STORY[intro] && !G.flags[STORY[intro].flag]) G.pendingStory = { id: intro, t: 0.7 };
    else banner(world.name, world.zones[0].name, 3);
  }
  questEvent('area', to);
  saveGame();
}

function respawn() {
  const home = surfaceOf();
  if (world !== home) setArea(home.id);
  if (!world.populated) { populateArea(); world.populated = true; }
  // everything that was hunting the hero walks home and recovers
  for (const e of G.enemies) if (e.mode === 'aggro') { e.mode = 'return'; e.returnT = 0; e.tele.length = 0; }
  G.boss = null; G.fade = null; G.zone = '';
  clearSpells(); clearHazards();
  respawnPlayer();
  petToPlayer();
  compToPlayer();
  snapCamera();
  closeMenu();
  banner(world.zones[0].name, 'A tűz mellett tértél magadhoz', 3);
  saveGame();
}

function toggleMap() {
  if (G.mode === 'play' && !G.fade) { G.mode = 'map'; input.joy.active = false; input.attack = false; }
  else if (G.mode === 'map') G.mode = 'play';
  document.getElementById('topbar').classList.toggle('hidden', G.mode === 'map');
}

export function initGame() {
  canvas = document.getElementById('game');
  stage = document.getElementById('stage');
  ctx = canvas.getContext('2d', { alpha: false });
  initWorld();
  G.hooks.onQuality = () => { if (canvas) resize(); };
  G.hooks.haptic = haptic;
  loadPrefs();
  G.hooks.onAutoQuality = (id, up) => toast(`Grafikai minőség: ${QUALITY_NAMES[id]} (${up ? 'a játék simán fut' : 'a simább játékért'})`, 3);
  setMusicOn(G.settings.music);
  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 200));
  initInput(canvas);

  const saved = loadGame();
  if (saved) applySound(saved.settings);
  initFog(null);
  populateArea(); // living backdrop behind the title screen
  G.player = createPlayer(saved ? saved.player : null);
  snapCamera();

  G.hooks.travel = travel;
  G.hooks.openMenu = openMenu;
  initMenus({
    newGame: () => { clearSave(); startGame(null); saveGame(); },
    continueGame: () => startGame(loadGame()),
    respawn,
    toTitle: () => { G.boss = null; G.petEnt = null; G.compEnt = null; openMenu('title'); },
  });
  input.onKey = (code) => {
    if (code === 'KeyM' || (code === 'Escape' && G.mode === 'map')) { toggleMap(); return; }
    const map = { KeyC: 'stats', KeyK: 'spells', KeyB: 'spells', KeyI: 'equip', KeyJ: 'quests', KeyT: 'pet', Escape: 'pause', KeyP: 'pause' };
    if (!map[code]) return;
    if (G.mode === 'play' && !G.fade) openMenu(map[code]);
    else if (G.mode === 'menu' && currentMenu() !== 'story' && currentMenu() !== 'guild' && (code === 'Escape' || currentMenu() === map[code])) closeMenu();
  };
  input.onTap = (what) => {
    if (what === 'map' || what === 'mapclose') { sfx('click'); toggleMap(); }
    else if (what === 'tracker') { G.settings.trackerHidden = !G.settings.trackerHidden; sfx('click'); }
  };
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return;
    if (G.mode === 'map') toggleMap();
    if (G.mode === 'play') { saveGame(); if (!G.fade) openMenu('pause'); }
  });
  for (let i = 0; i < 44; i++) motes.push({ x: Math.random(), y: Math.random(), s: 0.6 + Math.random() * 1.8, vx: 0.004 + Math.random() * 0.012, vy: -0.002 - Math.random() * 0.008, ph: Math.random() * 6 });

  openMenu('title');
  requestAnimationFrame((t) => { last = t; requestAnimationFrame(frame); });
}

function common(dt) {
  updateParticles(dt);
  updateFx(dt);
  for (let i = G.texts.length - 1; i >= 0; i--) {
    const t = G.texts[i];
    t.t += dt; t.y += t.vy * dt; t.vy *= 1 - 2.2 * dt;
    if (t.t >= t.life) G.texts.splice(i, 1);
  }
  if (G.banner && (G.banner.t += dt) >= G.banner.life) G.banner = null;
  if (G.toast && (G.toast.t += dt) >= G.toast.life) G.toast = null;
  if (G.flash > 0) G.flash = Math.max(0, G.flash - dt * 1.6);

  // smooth camera follow with a slight look-ahead and decaying shake
  const p = G.player, c = G.cam;
  const tx = p.x + Math.cos(p.aim) * 26, ty = p.y - 20 + Math.sin(p.aim) * 18;
  const k = 1 - Math.exp(-dt * 7);
  c.x += (tx - c.x) * k; c.y += (ty - c.y) * k;
  clampCamera();
  if (c.shake > 0.05) {
    c.sx = (Math.random() - 0.5) * 2 * c.shake;
    c.sy = (Math.random() - 0.5) * 2 * c.shake;
    c.shake *= Math.exp(-dt * 9);
  } else { c.shake = 0; c.sx = 0; c.sy = 0; }
}

function viewBounds() {
  const { w, h, zoom } = G.view;
  const cx = G.cam.x, cy = G.cam.y;
  return [cx - w / zoom / 2, cy - h / zoom / 2, cx + w / zoom / 2, cy + h / zoom / 2];
}

/** Zone names, fog of war and story beats; cheap, runs a few times a second. */
function explore(dt) {
  const p = G.player;
  fogT += dt;
  if (fogT < 0.2) return;
  fogT = 0;
  revealFog(p.x, p.y);
  const z = zoneAt(p.x, p.y);
  const id = world.kind === 'cave' ? world.id : z ? z.id : '';
  if (id !== G.zone) {
    G.zone = id;
    if (z && !G.banner) banner(z.name, z.id === 'camp' || z.safe ? 'Biztonságos hely – itt nem támadnak rád' : '', 2.4);
    if (id) questEvent('zone', id);
  }
}

function update(dt) {
  for (const m of motes) {
    m.x += (m.vx + Math.sin(G.time * 0.7 + m.ph) * 0.004) * dt;
    m.y += m.vy * dt;
    if (m.x > 1.05) m.x = -0.05;
    if (m.y < -0.05) m.y = 1.05;
  }
  setAmbience(G.mode === 'title' ? 'surface' : world.ambient || 'surface');
  setMusic(G.mode === 'title' ? 'surface' : G.boss && !G.boss.dead ? 'boss' : G.player && inCamp(G.player.x, G.player.y) ? 'camp' : world.ambient || 'surface');
  if (G.mode === 'play') {
    // hit-stop: a few frozen frames sell the weight of a combo
    if (G.hitStop > 0) { G.hitStop -= dt; updateAudio(dt, G.player.flameOn); return; }
    G.time += dt;
    const f = G.fade;
    if (f) {
      // frozen while the screen fades between areas
      f.t += dt;
      if (!f.done && f.t >= f.dur / 2) { f.done = true; switchArea(f.to, f.x, f.y, f.keep); }
      if (f.t >= f.dur) G.fade = null;
      common(dt);
      updateAudio(dt, false);
      return;
    }
    updatePlayer(dt);
    if (G.mode !== 'play' && G.mode !== 'dying') return; // an interaction opened a menu
    updateSpells(dt);
    updateEnemies(dt);
    updateProjectiles(dt);
    updateDungeon(dt, world);
    updateHazards(dt);
    updatePet(dt);
    updateComp(dt);
    updateDrops(dt);
    updateSpawns(dt);
    updateInteract();
    explore(dt);
    const [x0, y0, x1, y1] = viewBounds();
    emitAreaFx(dt, x0, y0, x1, y1);
    updateAtmosphere(dt, x0, y0, x1, y1);
    common(dt);
    updateAudio(dt, G.player.flameOn);
    if (G.pendingStory && G.mode === 'play') {
      G.pendingStory.t -= dt;
      if (G.pendingStory.t <= 0) { const id = G.pendingStory.id; G.pendingStory = null; if (!G.flags[STORY[id].flag]) { saveGame(); openMenu('story', id); } }
    }
    autosaveT += dt;
    if (autosaveT > 30) { autosaveT = 0; saveGame(); }
    G.run.time = (G.run.time || 0) + dt;
    uiT += dt;
    if (uiT > 0.3) { uiT = 0; refreshTopbar(); }
  } else if (G.mode === 'dying') {
    const sdt = dt * 0.45; // slow motion on death
    G.time += sdt;
    common(sdt);
    updateAudio(dt, false);
    G.dyingT -= dt;
    if (G.dyingT <= 0) { saveGame(); openMenu('death'); }
  } else {
    if (G.mode === 'title') G.time += dt;
    updateAudio(dt, false);
  }
}

/** Darkness with holes punched by the hero's light and every visible light source. */
function drawDarkness(cx, cy, time) {
  const { w, h, zoom } = G.view, p = G.player, g = lightCtx, k = lightScale, q = Q();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over';
  g.clearRect(0, 0, lightCv.width, lightCv.height);
  const sky = skyLight();
  g.fillStyle = `rgba(6,5,4,${world.dark * sky.dark})`;
  g.fillRect(0, 0, lightCv.width, lightCv.height);
  g.globalCompositeOperation = 'destination-out';
  const hole = (wx, wy, r, strength) => {
    const x = ((wx - cx) * zoom + w / 2) * k, y = ((wy - cy) * zoom + h / 2) * k, R = r * zoom * k;
    if (x < -R || y < -R || x > lightCv.width + R || y > lightCv.height + R) return;
    const gr = g.createRadialGradient(x, y, R * 0.08, x, y, R);
    gr.addColorStop(0, `rgba(0,0,0,${strength})`);
    gr.addColorStop(0.5, `rgba(0,0,0,${strength * 0.5})`);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(x - R, y - R, R * 2, R * 2);
  };
  const flick = 1 + Math.sin(time * 9) * 0.012 + Math.sin(time * 23.7) * 0.008;
  hole(p.x, p.y - 26, world.lightR * sky.reach * flick * (p.flameOn ? 1.1 : 1), 1);
  for (const l of world.lights) {
    if (!lightOn(l)) continue;
    if (q.flicker && (l.kind === 'fire' || l.kind === 'torch')) {
      // organic flicker: three incommensurate sines per light, on radius and brightness
      const n = Math.sin(time * 7.3 + l.x) * 0.035 + Math.sin(time * 13.1 + l.y * 0.7) * 0.025 + Math.sin(time * 31 + l.x * 0.3) * 0.012;
      hole(l.x, l.y - l.h * 0.5, l.r * (1 + n), 0.9 + n * 1.4);
    } else hole(l.x, l.y - l.h * 0.5, l.r * (1 + Math.sin(time * 8 + l.x) * 0.04), l.kind === 'rift' ? 0.75 : 0.95);
  }
  if (q.dynLights) {
    // the flame jet, flying bolts, the companion and spell impacts light up their surroundings
    if (p.flameOn) hole(p.x + Math.cos(p.aim) * 95, p.y - 22 + Math.sin(p.aim) * 80, 190 + Math.sin(time * 37) * 10, 0.7);
    if (p.ascendT > 0) hole(p.x, p.y - 26, 300, 0.8);
    for (const b of G.projectiles) hole(b.x, b.y - 14, 95, 0.55);
    const pet = G.petEnt;
    if (pet && pet.hp > 0) hole(pet.x, pet.y - 18, 150, 0.45);
    const comp = G.compEnt;
    if (comp && comp.hp > 0) hole(comp.x, comp.y - 18, 150, 0.45);
    eachFxLight((x, y, r, s) => hole(x, y, r, s));
  }
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(lightCv, 0, 0, w, h);
}

function render() {
  const { w, h, zoom, dpr } = G.view;
  const p = G.player, cam = G.cam, time = G.time;
  const cx = cam.x + cam.sx, cy = cam.y + cam.sy;
  const setScreen = () => ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const setWorld = () => ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, dpr * (w / 2 - cx * zoom), dpr * (h / 2 - cy * zoom));

  setScreen();
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#060504';
  ctx.fillRect(0, 0, w, h);
  if (G.mode === 'title') { drawTitleScene(ctx, w, h, time); return; } // animated main menu backdrop

  // --- world: ground layer ---
  setWorld();
  const x0 = cx - w / zoom / 2, x1 = cx + w / zoom / 2, y0 = cy - h / zoom / 2, y1 = cy + h / zoom / 2;
  drawGround(ctx, x0, y0, x1, y1);
  drawFxGround(ctx);
  drawSpellGround(ctx);
  drawEnemyGround(ctx);
  drawHazards(ctx);

  // --- world: y-sorted actors and props ---
  sortList.length = 0;
  for (const o of world.props) if (o.x > x0 - 170 && o.x < x1 + 170 && o.y > y0 - 20 && o.y < y1 + 300) sortList.push({ y: o.y, k: 0, o });
  for (const o of G.enemies) if (o.x > x0 - 120 && o.x < x1 + 120 && o.y > y0 - 40 && o.y < y1 + 140) sortList.push({ y: o.y, k: 1, o });
  for (const o of G.drops) if (o.x > x0 - 60 && o.x < x1 + 60 && o.y > y0 - 20 && o.y < y1 + 160) sortList.push({ y: o.y, k: 2, o });
  for (const o of G.projectiles) sortList.push({ y: o.y, k: 3, o });
  if (G.mode !== 'title') sortList.push({ y: p.y, k: 4, o: p });
  for (const o of world.chests) if (o.x > x0 - 40 && o.x < x1 + 40 && o.y > y0 - 10 && o.y < y1 + 60) sortList.push({ y: o.y, k: 5, o });
  for (const o of world.npcs) if ((!o.when || o.when(G.flags)) && o.x > x0 - 40 && o.x < x1 + 40 && o.y > y0 - 30 && o.y < y1 + 110) sortList.push({ y: o.y, k: 6, o });
  if (G.petEnt && G.mode !== 'title') sortList.push({ y: G.petEnt.y, k: 7, o: G.petEnt });
  if (G.compEnt && G.mode !== 'title') sortList.push({ y: G.compEnt.y, k: 8, o: G.compEnt });
  sortList.sort((a, b) => a.y - b.y);
  // soft cast shadows, all falling the same way (lower right)
  if (Q().shadows) {
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    for (const it of sortList) {
      const o = it.o;
      if (it.k === 0) { if (SHADOW_KINDS[o.kind]) castShadow(o.x, o.y, o.img.width * o.scale * SHADOW_KINDS[o.kind]); }
      else if (it.k === 1) { if (!o.dead && o.spawnT <= 0) castShadow(o.x, o.y, o.r * 1.5); }
      else if (it.k === 5 || it.k === 6) castShadow(o.x, o.y, 22);
    }
  }
  const sway = Q().sway;
  for (const it of sortList) {
    if (it.k === 0) { if (sway && it.o.kind === 'tree') drawTreeSway(it.o, time); else drawProp(ctx, it.o); }
    else if (it.k === 1) drawEnemy(ctx, it.o, time);
    else if (it.k === 2) drawDrop(ctx, it.o, time);
    else if (it.k === 3) drawProjectile(ctx, it.o);
    else if (it.k === 4) drawPlayer(ctx, it.o, time);
    else if (it.k === 5) drawChest(ctx, it.o, time);
    else if (it.k === 6) drawNpc(ctx, it.o, time);
    else if (it.k === 7) drawPet(ctx, time);
    else drawComp(ctx, time);
  }
  drawParticles(ctx, false);

  // --- darkness: hero light radius + fires, torches, rifts, portals ---
  setScreen();
  const px = (p.x - cx) * zoom + w / 2, py = (p.y - 26 - cy) * zoom + h / 2;
  const R = world.lightR * zoom * (p.flameOn ? 1.1 : 1);
  drawDarkness(cx, cy, time);

  ctx.globalCompositeOperation = 'lighter';
  const wg = ctx.createRadialGradient(px, py, 0, px, py, R * 0.55);
  // the hero's own light carries the colour of the guild
  const lightRgb = guild().rgb[0];
  wg.addColorStop(0, `rgba(${lightRgb},${p.flameOn ? 0.16 : 0.09})`);
  wg.addColorStop(1, `rgba(${lightRgb},0)`);
  ctx.fillStyle = wg;
  ctx.fillRect(0, 0, w, h);

  // --- additive glows (unaffected by darkness) ---
  setWorld();
  drawAreaGlow(ctx, x0, y0, x1, y1);
  drawPetGlow(ctx);
  drawCompGlow(ctx);
  drawTownPortal(ctx, time);
  drawParticles(ctx, true);
  drawFxAir(ctx);
  drawSpellAir(ctx);
  drawComboFx(ctx, frameDt);
  if (p.levelFx > 0) {
    const k = 1 - p.levelFx / 1.6;
    ctx.strokeStyle = `rgba(255,220,120,${1 - k})`;
    ctx.lineWidth = 8 * (1 - k) + 1;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, 20 + k * 220, (20 + k * 220) * 0.8, 0, 0, Math.PI * 2); ctx.stroke();
    drawGlow(ctx, 'gold', p.x, p.y - 40, 120, (1 - k) * 0.8);
  }

  // --- screen space overlays ---
  setScreen();
  if (G.mode !== 'title') drawAtmosphere(ctx, w, h, time, cx, cy);
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0, n = Math.min(motes.length, Q().motes); i < n; i++) { const m = motes[i]; drawGlow(ctx, 'gold', m.x * w, m.y * h, m.s * 2.2, 0.16 + Math.sin(time * 1.5 + m.ph) * 0.08); }
  ctx.globalCompositeOperation = 'source-over';
  const diag = Math.hypot(w, h) / 2;
  const vg = ctx.createRadialGradient(w / 2, h / 2, diag * 0.55, w / 2, h / 2, diag);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.82)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, w, h);

  // blood-red warning when hurt / at low health
  const low = G.mode === 'play' && p.hp < p.d.maxHp * 0.25 ? 0.3 + Math.sin(time * 5) * 0.12 : 0; // pulsing warning under 25% HP
  const hurt = Math.max(low, p.hurt * 1.4);
  if (hurt > 0.01) {
    const hg = ctx.createRadialGradient(w / 2, h / 2, diag * 0.4, w / 2, h / 2, diag);
    hg.addColorStop(0, 'rgba(160,0,0,0)');
    hg.addColorStop(1, `rgba(160,0,0,${Math.min(0.6, hurt)})`);
    ctx.fillStyle = hg;
    ctx.fillRect(0, 0, w, h);
  }
  if (G.flash > 0) {
    ctx.fillStyle = `rgba(255,236,190,${Math.min(0.45, G.flash * 0.6)})`;
    ctx.fillRect(0, 0, w, h);
  }

  drawHUD(ctx, time);

  // area transition fade
  if (G.fade) {
    const f = G.fade, k = f.t / f.dur;
    ctx.fillStyle = `rgba(4,3,2,${clamp(k < 0.5 ? k * 2.4 : (1 - k) * 2.4, 0, 1)})`;
    ctx.fillRect(0, 0, w, h);
  }
}

const SHADOW_KINDS = { tree: 0.26, rock: 0.42, ruin: 0.4, column: 0.5, statue: 0.45, tower: 0.5, wall: 0.5, tent: 0.45, spike: 0.4, stake: 0.5, tomb: 0.45, pillar: 0.5, anvil: 0.5, banner: 0.4, cave: 0.3 };
function castShadow(x, y, r) {
  ctx.beginPath(); ctx.ellipse(x + r * 0.55, y + r * 0.1, r, r * 0.3, -0.18, 0, Math.PI * 2); ctx.fill();
}

/** Trees bend in the wind: the sprite is sheared around its foot. */
function drawTreeSway(p, time) {
  const s = p.scale, k = Math.sin(time * 1.1 + p.x * 0.013) * 0.028 + Math.sin(time * 2.3 + p.y * 0.02) * 0.012;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.transform(1, 0, -k, 1, 0, 0);
  ctx.scale(p.flip ? -s : s, s);
  ctx.drawImage(p.img, -p.ox, -p.oy);
  ctx.restore();
}

let frameDt = 0;
function frame(t) {
  const raw = Math.max(0, (t - last) / 1000);
  const dt = Math.min(0.05, raw);
  last = t;
  // adaptive resolution: if the average frame rate stays under ~45 FPS,
  // render at a lower pixel density to keep the game fluid
  if (raw < 0.25) { perfT += raw; perfN++; }
  if (perfT >= 2) {
    if (perfN / perfT < 45 && maxDpr > 1 && G.view.dpr > 1) { maxDpr = Math.max(1, maxDpr - 0.5); resize(); }
    perfT = 0; perfN = 0;
  }
  frameDt = dt;
  if (G.mode === 'play' && !G.fade) watchFrame(raw);
  update(dt);
  render();
  requestAnimationFrame(frame);
}
