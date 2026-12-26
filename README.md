# Kies Puszta

Offline, single-player 2D action RPG (MVP) for phones in landscape. HTML5 Canvas + modular ES6 JavaScript + Vite, packaged as a PWA. All art is drawn procedurally and all sound is synthesised with the Web Audio API, so there are no external assets.

## Run

```bash
npm install
npm run dev        # development server, also reachable on the local network
npm run build      # production build into dist/ (with the offline service worker)
npm run preview    # serves dist/ on the local network
```

## Test on a phone

- **Quick test on Wi-Fi:** run `npm run dev` (or `npm run build && npm run preview`), then open the `Network:` address Vite prints (e.g. `http://192.168.1.20:5173`) on a phone on the same Wi-Fi.
- **Installable, fully offline PWA:** service workers need HTTPS or `localhost`. Either
  - upload the `dist/` folder to any static HTTPS host (Netlify, Vercel, GitHub Pages…), open it on the phone and choose "Add to Home screen" / "Install app", or
  - on Android with USB debugging: `npm run build && npm run preview`, then `adb reverse tcp:4173 tcp:4173` and open `http://localhost:4173` in Chrome on the phone.

## Play online

Every push to `main` is built and published by `.github/workflows/pages.yml` to GitHub Pages:
https://attilagyorfi.github.io/mobile_game_claude/ (repository Settings → Pages → Source must be set to "GitHub Actions").

## Structure

```
src/
  main.js            entry point, service worker registration
  engine/            state, game loop + render pipeline (lightmap), input, interaction, particles, utils
  player/            hero state, stats, procedural four-armed character rendering
  spells/            spell definitions, scaling, casting, effects
  enemies/           enemy AI (aggro / leash), rendering, bosses; spawns.js = hand-placed packs
  world/             areas, overworld (4800x4800) generation, collision, ground rendering, sprites
  dungeon/           the enterable caves: floor plans (layouts.js), carver (carve.js), furnishing
  quests/            main chain + side quests, tracker, quest targets
  npcs/              camp NPCs, dialogue trees
  pet/               Míra companions: AI, levelling, upgrades, abilities
  guild/             guild data (spells, combos, looks) and the starter companion
  chests/            loot chests
  skills/            skill tree (paths, talents), damage elements and monster resistances
  minigames/         lock puzzles of the runed chests
  minimap/           fog of war, minimap, full map
  story/             prologue and chapter ending texts
  loot/              item generation, ground drops
  ui/                canvas HUD, touch layout, DOM menus (Hungarian)
  audio/             Web Audio synthesised sound effects
  save/              localStorage persistence (v2 format, migrates v1 saves)
public/              manifest.json, sw.js, icons
```

## Chapter I content (v2)

Open world with a safe camp, burnt village, dead forest, dimension crater and ritual clearing; two caves
(Ősi Katakomba, A Hasadék Barlangja); three camp NPCs; a four-part main quest ending with the boss Malakor,
plus three side quests; 11 chests; three buyable companions from hero level 10.

Testing shortcut: Pause menu -> "Tesztmód" enables a `+1000 Arany & +1 Szint` button.

Desktop controls for testing: WASD move, mouse aim + hold left button (or F) for the flame, 1/2/3 spells,
Space dash, Q / Z potions, E interact, R companion ability, M map, J quest log, T companion, C/K/I/Esc menus.

## Combat depth, legendaries and crafting (v3)

- **Elemental combos** (`src/combos`): a spell marks its target for 3 s; a second element triggers
  Gőzrobbanás (frost + fire), Szilánk-sokk (frost + lightning) or Plazmakisülés (fire + lightning)
  with a 35 ms hit-stop. Burning / frozen / shocked pips are drawn above enemies.
- **Elites** (`src/elites`): 2.5× health, blue or gold aura, name plate with 1–2 traits
  (Gyors, Vámpír, Tűzgyűrűs, Rúnapajzsos, Osztódó) and telegraphed ground hazards.
- **Legendaries** (`src/legendaries`): six orange items with spell-changing effects, light pillar,
  minimap icon and chime.
- **Inventory** (`src/inventory`): 20-slot bag grid, comparison card with green/red differences.
- **Crafting** (`src/crafting`): Alamahn sells, salvages (Rúnapor, Sötét Érc), upgrades to +5 and
  sockets runes (Parázsrúna, Jégrúna, Vérkő, Éterrúna) into Rare / Legendary items.
- **Audio**: procedural surface wind + drone, echoing cave ambience; separate *Háttérhang* and
  *Hangeffektek* switches in the pause menu.
- **Test mode** adds "Legendás tárgy dobása" and "+50 Rúnapor & Érc".

## Chapter II – Az Árnyékláp (v4)

- **Waypoints**: a rune stone in every camp. The second one opens after Malakor falls; the caravan (Aldrik, Míra, Alamahn) travels with the hero.
- **Map** `marsh` (5200×5200): Őrtorony Tábora, Elátkozott Lápvidék (swamp pools slow by 20%, dash ignores them), Megtört Bástya, Szakadt Horgonyok Mezeje, Obszidián Udvar. 12 chests, own fog, minimap and ambience.
- **Dungeons**: A Rend Rejtett Szentélye (first meeting with Vaelen) and the Elárasztott Kripta.
- **Quests**: main chain `n1`–`n5` ending with the two-phase boss Vorgath (guaranteed legendary); side quests `k3` (upgrades up to +8) and `p2` (pet awakening: +35% stats, shorter cooldown, new look).
- **Spell 5 – Dimenzió-örvény** (taught by Vaelen): pulls enemies together and deals shadow damage. Vaelen also resets stat/skill points for gold.
- **Enemies**: Lápi dögvész (poison cloud on death), Megszállott lovag (shield charge), Árnyékidéző (summons shades), Dimenzió-vadász (blinks behind the hero).
- Code: `src/chapters/` (map specs, generic outdoor builder, quests), `src/enemies/types2.js`, `src/world/sprites2.js`. Areas, zones, quests and quest targets are data-driven, so later chapters only add specs.
- Debug buttons: "2. Fejezet Útpont feloldása", "+5 Szint".

## Chapter III and the finale (v5)

- **Map** `capital` – A Bukott Főváros (5600×5600): Menekültek Udvara, Elhagyott Piactér, Hamvadó Katedrális-negyed, Fekete Citadella, Királyi Sétány, Az Űr Trónterme. 14 chests, city ambience.
- **Dungeons**: A Rend Ősi Levéltára (the Codex of the Four Hands) and Az Űr Kohója (the void core that feeds the three seals).
- **Quests**: final chain `o1`–`o5`; side quests `k4` (upgrades up to +10 and an Ancient Legendary) and `p3` (soul bond: the pet strikes with the element of the hero's last spell and takes part in elemental combos).
- **Spell 6 – A Négy Kéz Felemelkedése** (ultimate): bonus spell damage, free casting and alternating elemental novas for a few seconds.
- **Enemies**: Űrszülött, Bukott paladin, Csillagfaló, Űrhasító. **Final boss** Xar'Thul with three phases (66% / 33%).
- **Epilogue**: four animated cards, the last one with the statistics of the run (level, kills, elites, bosses, deaths, quests, legendaries, play time).
- **Endgame**: the rift gate in the last camp opens the endless Dimenzió-hasadékok (re-rolled packs and guardian on every level, deeper levels scale up) and the Kín (Torment) difficulty I–III for the whole world.
- Debug buttons: "3. Fejezet Útpont feloldása", "Teleport Xar'Thul elé", "+10 Szint", "Debug mód elrejtése" (five taps on the "Szünet" title bring the toggle back).
- Particles are pooled and capped (360 / 720 / 1100 by quality), off-screen props and enemies are culled; the service worker cache name changes with every build.

## Visual & gothic UI polish (v6)

Presentation only: no balance, damage, loot, hitbox, quest, AI or save-schema changes.

- **Hero**: layered drawing with a cape on a three-segment chain, hood, glowing eyes (dim and flicker under 30% HP), real four-arm poses per spell (braced flame, spread arms with a rune circle, all four raised with one element per palm), rarity glow of the equipped wand, dash afterimages, hit flash with squash & stretch, footstep dust / water splashes / ash.
- **Pets**: ember, rune-sparkle and dust trails; a pulsing double rune ring and orbiting motes for the awakened form.
- **Spells**: white-hot flame core, sparks and scorch decals; branching three-layer lightning; crystalline frost ring with cracked ground; meteors with a growing shadow, sky streak, shockwave and glowing crater; vortex event horizon with infalling light and a distorted rune ring; ribbon trails for the ultimate. Distinct combo explosions, arcing damage numbers with gold-outlined crits, death dissolve, high-contrast filling boss telegraphs.
- **Lighting & atmosphere**: half-resolution lightmap with flickering fires and dynamic lights (flame jet, bolts, impacts, pet), uniform soft cast shadows, swaying trees, per-chapter ambience (dust, fog banks, spores and water glints, embers and ash, throne-room pulse, dust in cave torch light).
- **UI**: `#121015`–`#1c1821` panels with bronze-gold frames and SVG corner flourishes, serif titles over a sans-serif body, 170 ms open/close transitions, rarity glow and legendary/ancient shimmer in the bag, glass HP/Mana orbs with waves and bubbles, rune-ring joystick with direction arrow and fade-out, metal-framed buttons with pie cooldown and a gold "ready" flash, floating rune-framed interact button plus a highlight ring on its target, octagonal minimap frame with a north marker, pulsing red edge under 25% HP, animated main menu (Folytatás / Új játék / Beállítások).
- **Settings** (main menu and pause): graphics quality `Alacsony` / `Közepes` (default) / `Magas`, haptics on/off (`navigator.vibrate` on crits, combos, level-ups, legendary drops, boss phases and the ultimate), sound toggles. The two new options are stored under their own key `kiesPuszta.prefs.v1`; the save format is unchanged.
- New modules: `src/engine/quality.js`, `src/fx/fx.js` (decals, rings, transient lights, death puffs), `src/fx/atmosphere.js`, `src/ui/titleScene.js`. Reworked: `src/player/playerRender.js`, `src/ui/hud.js`, `src/style.css`, plus render hooks in `game.js`, `spells.js`, `combos.js`, `enemies.js`, `pet.js`, `minimap.js`, `menus.js`.

## Guilds, companions and mobile HUD (v7)

No changes to quest content or order, bosses, balance numbers or the save key.

- **Five guilds**, chosen once on a new game (old saves without a guild get the chooser on first load): Parázsláng (Bátorság, Parázs a Tűzróka), Holdszövő (Bölcsesség, Luna), Suttogó Árnyak (Ravaszság, Éjfél), Kőszív (Kitartás, Bazalt), Életfonó (Együttérzés, Harmat). Each has a start bonus, a passive, its own colours and an animated portrait in the chooser; the guild card is shown in the Character panel.
- **Guild spells**: six spells per guild on the same six slots (unlock at level 1 / 3 / 5 / 7 / 10 / 14) with identical strength per slot – only name, element, colours, particles and pitch differ. Three guild combos per guild (3 s marks, ×1.7 / ×1.8 / ×1.9, 35 ms hit-stop). Buttons, the spellbook and the combo help follow the guild.
- **Starter companion** from the prologue: levels with the hero, attack / health / speed upgrades (one point per level, max 10 each), its own aura and active ability (HUD button or `G`), follows into caves, returns 15 s after falling. A second companion from Míra (level 10+) fights alongside it; both have their own tab („1. társhely" / „2. társhely") and HUD portrait.
- **Hero redesign**: every guild's hero has four separately animated arms with guild-coloured power in all four hands, a tattered swaying cloak with gold rune embroidery, glowing eyes, pointed ears, and a rune vortex above the head while casting; guild variations (hood and beaded beard, moon circlet, mask and daggers, helm and stone armour, leaf crown).
- **Mobile HUD**: spell buttons sit in the bottom row in line with the health orb, the minimap is a fixed 92 px in the top-right corner, toasts moved to the top centre; no HUD element overlaps another from 568×320 up to 932×430.
- **Text**: all Hungarian UI and story text was proofread and unified (e.g. „társhely", „Felébresztés", „Életital", „Manaital").
- **Save**: key `kiesPuszta.save.v1` and schema version are unchanged; the guild is the flag `flags.guild`, companion upgrades live in the new `pet.comp` object, both filled with defaults when missing.
- New modules: `src/guild/guilds.js`, `src/guild/companion.js`.

## Challenge, loot depth and variety (v8)

Quest content and order are unchanged; balance was reworked on purpose.

- **Scaling engine** (`src/engine/balance.js`): monster health and damage grow exponentially with level, every area keeps pace with the hero (packs trail a few levels behind in old regions, bosses and champions never fall below the hero's level), monsters far below the hero give less experience, and the experience curve is steeper (`80 · L^1.65`).
- **Item comparison**: every item has a power score; bag cells, ground labels and pickup texts show ▲ (stronger than the worn item) / ▼ (weaker) / =, the detail panel shows the verdict, the stat differences and the full card of the worn item, equipped slots are tagged „viselve".
- **Unique items and rare runes**: a new teal „Egyedi" rarity with eight fixed items that each change a rule (thorns, phoenix revive, life leech, stronger potions, more gold, more experience, executioner damage, faster dash) and four rare runes (Vihar, Szél, Szív, Űr). They drop rarely, mostly from champions, bosses and solved puzzle chests.
- **Hazatérés tekercse**: a scroll (button on the right, key `V`) opens a gate to the camp after a short channel; the gate in the camp leads back to the exact spot, caves keep their state. Found as loot, sold by scribes and the smith.
- **Champions (mini-bosses)**: three named champions per region and one in every cave, each with its own kit of telegraphed abilities (quake, mortar, volley, ring, summon, leap, cross, frenzy), a boss bar, better loot and a bounty paid once by the bounty NPC of the region.
- **Six cave guardians** with their own look, two phases and mechanics: Csontőr (orbiting bone storm), Hasadékőr (orbs, seekers, blinking), the fallen paladin of the sanctum (dashes, cross volleys, pillars), the drowned lord (poison pools, tidal walls), the Archivist (flying books, page spirals, safe seals), the Forge Lord (anvil slams, lava vents, burning trail).
- **Caves**: seven hand-authored floor plans with different room shapes (round, cross, cavern, pillared library…), winding or wide passages, side chambers, black water, erupting floor vents and a champion's hall; none is a copy of another. `carve.js` guarantees that every room is reachable.
- **Lock puzzles**: runed chests are opened through one of three mini-games – Rúnasor (repeat a sequence), Fényrács (lights-out grid), Rúnazár (deduce a four-rune code). Solving opens a hidden compartment with extra loot; a mistake stings and re-arms the lock; the chest can always be forced open without the bonus.
- **Camps and locals**: the marsh camp (stilts, reed huts, lanterns) and the capital camp (ruined guard post, banners, barricades) look different from the waste camp, and each region has its own residents next to the travelling cast: herbalists (potions), bounty keepers and scribes (scrolls).
- **Save**: key and schema version unchanged; new fields (`player.scrolls`, `run.minis`, flags `mb_*`, `bp_*`, `tp`) are filled with defaults when missing.
- New modules: `src/engine/balance.js`, `src/loot/uniques.js`, `src/world/townPortal.js`, `src/enemies/champions.js`, `src/enemies/bosses.js`, `src/dungeon/carve.js`, `src/dungeon/layouts.js`, `src/minigames/puzzles.js`.

## Skill tree and elemental resistances (v9)

- **Skill tree** (the spellbook): five paths – A Láng Útja (Tűz), A Dér Útja (Fagy), A Vihar Útja (Villám), Az Árny Útja (Árny), A Négy Kéz Útja (survival and the ultimate). Each path holds its spells and six talents in three tiers: tier II opens after 3 points in the path, tier III after 8, and the two capstones of a path exclude each other. One skill point per level pays for spell ranks and talents alike, so not everything fits – builds differ. Vaelen's respec refunds talents too.
- **Elements**: every damaging spell belongs to one of four elements whatever the guild calls it (shown on the spell card). Monster types resist some elements and are weak to others; squares (resistance) and wedges (weakness) beside the health bar, the boss bar and floating „Ellenáll" / „Gyenge pont" texts show it. Combo damage ignores resistances.
- **Save**: talent ranks are the new `player.talents` object (empty when missing).
- New module: `src/skills/talents.js`.

## Skill board and paper-doll inventory (v10)

- The skill tree is drawn as a stone board of icon nodes joined by arrows (spells on top, three tiers below, the two capstones side by side), with the five paths as tabs on the right and a detail card for the selected node.
- The equipment screen shows the four slots around the hero's four-armed silhouette, and the bag is an icon grid; the stronger / weaker markers are unchanged.
- All icons are original inline SVG line art (`src/ui/icons.js`).


## New item types and painted item art (v11)

- **Six new item types**: Süveg (helm), Köntös (armor), Gömb (orb), Kesztyű (gloves), Öv (belt) and Csizma (boots) join the wand, cloak, ring and amulet. Each leans towards its own affixes and rolls slightly lower values than the four original slots; monster scaling was raised a little to compensate for the extra gear.
- **Ten-slot paper doll** and a 30-slot bag (was 20). Old saves load unchanged; the new slots simply start empty.
- **Shaded item pictures**: every item type has its own gradient-shaded SVG picture tinted by rarity, replacing the line glyphs.
- **Phone-size check**: the skill board and the inventory were run through emulated iPhone SE, iPhone 13, Pixel 7, Galaxy S9+ and iPhone 14 Pro Max landscape profiles with touch input; narrow screens keep the doll and the bag side by side and move the path tabs above the board.

## Worn gear on the hero (v12)

- Every equipped item is now painted on the hero sprite in the colour of its rarity: staff with a gemmed head in the leading hand (the shade's daggers get coloured guards instead), hovering orb, circlet, shoulder guards and collar, amulet, glove cuffs, ring, studded belt, cuffed boots and a cloak border. The portraits on the character sheet and the guild chooser show the same gear (a display set on the chooser while the hero wears nothing yet). Purely cosmetic; nothing in the save changes.

## Balance, Torment IV–VI and item sets (v13)

- **Measured balance**: a simulation of heroes with no, ordinary and full gear showed that equipment multiplied the hero's damage about eightfold by level 40 while monsters barely followed. Monster health and damage now ramp up over the first twenty levels (`src/engine/balance.js`), so an average pack monster lasts about two seconds at every level with ordinary gear.
- **Torment IV–VI**: three more difficulty levels at the rift gate, unlocked by clearing depth 4, 8 and 12 of the endless rift.
- **Item sets** (`src/loot/sets.js`): three five-piece sets (A Hamvak Zarándoka, Az Őrző Hagyatéka, A Viharjáró) with bonuses at 2, 3 and 5 worn pieces. Set pieces drop from champions, guardians, elites and solved puzzle chests, more often on higher Torment.

## Item management (v14)

- **Lock** an item so it cannot be discarded, sold or salvaged; **sort** the bag by slot and strength.
- **Bulk actions**: sell every weaker magic item at the merchant, salvage every weaker common and magic item at the forge (locked items are always kept).
- **Loot filter** in the settings: pick up everything, magic and better, or rare and better.
- Picking a bag item scrolls its sheet into view.

## Music, weather and day/night (v15)

- **Generated music** (`src/audio/audio.js`): every region has its own mode, root and tempo; a random walk on the scale is plucked over a held bass, so the tune never loops. Camps are gentler, guardians and champions bring a driving pulse. It has its own switch in the settings.
- **Weather** (`src/fx/atmosphere.js`): rain with thunder on the marsh, dust storms on the waste, ash fall over the capital; each comes and goes on its own.
- **Day and night**: under the open sky the darkness thins by day and closes in at night on an eight-minute cycle, with a warm glow at dawn and dusk. All of it is cosmetic.

## Automatic quality (v16)

- With **Automatikus minőség** on (the default for new installs) the game watches its frame rate, steps the graphics preset down when it stutters and back up after a long smooth stretch. Choosing a preset by hand turns it off.

## Chapter IV: A Dermedt Orom (v17)

- **New region** (`src/chapters/peak.js`): the frozen mountain where the order first sealed the Void. It opens on the waypoint after Xar'Thul falls. Five zones (pinewood, the silent watch-house, the starfall crater, the roaring glacier, the summit), its own camp, twelve chests, three champions with bounties, snowstorms and its own music.
- **Five main quests** (`v1`–`v5`) and two side quests (`w1`, `w2`), appended after the existing chain; nothing earlier changes. The story follows Ilvar, the first Grand Master, who became the seal of the First Rift.
- **New enemies** (`src/enemies/types4.js`), levels 23–27: Dérszülött (swarm), Jégszarvú (telegraphed straight charge), Dérlátó (homing shards and closing frost patches), Gleccserőr (ground lance), all weak to fire.
- **Boss**: Ilvar, a Megfagyott Nagymester, in three phases (shard fans and a lance; blizzard spirals with three lances; four lances and a closing cage of frost).
- Saves only grow: new quest ids, flags (`ch4`, `ilvar`, `ilvar1`–`3`, `peakwarden`, `starice`), rift ids `f1`–`f4` and chest ids `pk1`–`pk12`.
