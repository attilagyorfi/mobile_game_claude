// Camp NPCs: procedural portraits-in-the-world, quest markers and dialogue trees.
import { G } from '../engine/state.js';
import { TAU } from '../engine/utils.js';
import { drawGlow } from '../engine/particles.js';
import { QUESTS, QUEST_ORDER, qState, questObjectives, acceptQuest, turnInQuest, rewardLines, npcMarker } from '../quests/quests.js';
import { PET_MIN_LEVEL } from '../pet/pet.js';
import { respecCost, respec } from '../player/player.js';
import { questEvent } from '../quests/quests.js';
import { saveGame } from '../save/save.js';
import { sfx } from '../audio/audio.js';
import { MAX_POTIONS, POTION_PRICE, MANA_POTION_PRICE } from '../player/player.js';
import { BOUNTIES, bountyGold } from '../enemies/champions.js';
import { SCROLL_PRICE } from '../world/townPortal.js';
import { MAX_SCROLLS } from '../loot/drops.js';
import { surfaceOf } from '../world/world.js';

/** A small shop inside a dialogue: one node that re-renders itself after every purchase. */
function vendor(lines, goods, back) {
  const node = (said) => {
    const p = G.player;
    return {
      text: [...(said ? [said] : lines), `(Aranyad: ${p.gold})`],
      options: [
        ...goods.map((g) => {
          const full = p[g.key] >= g.max, poor = p.gold < g.price;
          return {
            label: `${g.name} – ${g.price} arany (${p[g.key]} / ${g.max})${full ? ' · tele' : poor ? ' · nincs elég aranyad' : ''}`,
            cls: full || poor ? 'ghost' : 'quest',
            run: () => {
              if (full || poor) { sfx('deny'); return node(full ? 'Többet már nem bírsz el belőle.' : 'Ehhez kevés az aranyad.'); }
              p.gold -= g.price; p[g.key]++; sfx(g.sfx); saveGame();
              return node(g.thanks);
            },
          };
        }),
        { label: 'Vissza', cls: 'ghost', run: back },
      ],
    };
  };
  return node();
}

/** Bounty board: the champions of the region, paid once each. */
function bounties(back) {
  const node = (said) => {
    const list = BOUNTIES[surfaceOf().id] || BOUNTIES.waste;
    const F = G.flags;
    const due = list.filter((c) => F[c.tag] && !F['bp_' + c.tag]);
    const text = [said || 'Ezekre a fejekre vérdíjat tűztek ki. Hozd a hírüket, hogy elestek, és fizetek.'];
    for (const c of list) text.push(`${F['bp_' + c.tag] ? '✔' : F[c.tag] ? '★' : '•'} ${c.name} (${c.L}. szinttől) – ${bountyGold(c)} arany${F['bp_' + c.tag] ? ' · kifizetve' : F[c.tag] ? ' · legyőzve, jár a díj' : ''}`);
    const options = [];
    if (due.length) {
      const sum = due.reduce((a, c) => a + bountyGold(c), 0);
      options.push({ label: `Vérdíj felvétele: ${sum} arany (${due.length} bajnok)`, cls: 'quest', run: () => {
        for (const c of due) F['bp_' + c.tag] = true;
        G.player.gold += sum; sfx('gold'); saveGame();
        return node(`Szép munka. Itt a ${sum} aranyad – megszolgáltad.`);
      } });
    }
    options.push({ label: 'Vissza', cls: 'ghost', run: back });
    return { text, options };
  };
  return node();
}

export const NPCS = {
  aldrik: {
    name: 'Aldrik', title: 'a Nevelőatya', color: '#e3c27a',
    greet: ['A tűznél mindig akad helyed, gyermekem. Mi járatban vagy?'],
    lore: [
      { label: 'Mesélj az Ezüstláng Rendjéről', text: [
        'A rend varázslói négy karral születtek – két kéz a tűznek, kettő a viharnak. Ők őrizték a világok közti átjárókat.',
        'Egyetlen éjszaka alatt vesztek oda mind. Csak téged találtalak a hamuban, az égi jel fényénél. Legalábbis… mindig így hittem.',
      ] },
      { label: 'Mi történt a királysággal?', text: [
        'Előbb a csillagok hunytak ki észak felől. Aztán jöttek a felderítők, a nyomukban a holtak, és a föld megrepedt a lábunk alatt.',
        'Ez a tábor az utolsó biztos hely a pusztán. A cölöpfalon belül nem esik bántódásod, és ha elbuksz, ide hozunk vissza.',
      ] },
    ],
  },
  mira: {
    name: 'Míra', title: 'a Bestiaőrző', color: '#8fe0a0',
    greet: ['Csitt, még megriasztod a kicsiket! Á, csak te vagy az, kiválasztott. A lényeim már rég kiszagoltak.'],
    lore: [
      { label: 'Miféle lényeket őrzöl?', text: [
        'Hármat, amely túlélte a rend bukását. A Parázsfarkas lánggal mar az ellenségbe, a Rúnabagoly messziről lő, és a manádat táplálja, a Kőgólem pedig magára vonja a csapásokat.',
        'Egyszerre csak egy tart veled, de bármikor válthatsz köztük. Ha elhullik a harcban, negyed perc múlva visszatér hozzád.',
      ] },
    ],
  },
  kovacs: {
    name: 'Alamahn', title: 'a Kovács', color: '#ffb070',
    greet: ['Hé, négykezű! Ital kell, vagy eladnál valamit? Jó helyen jársz. A vas türelmes. A démon nem.'],
    lore: [
      { label: 'Hogy kerültél a táborba?', text: [
        'A Felperzselt Faluban állt a műhelyem. Mire a harangot félreverték, már égett a tető.',
        'Aldrik fogadott be. Azóta itt kalapálok – már amikor van mivel.',
      ] },
    ],
  },
  vaelen: {
    name: 'Vaelen', title: 'az Árnyékmágus', color: '#c9a8ff',
    greet: ['Testvérem. Az árnyék megtanított várni – de rád megérte.'],
    lore: [
      { label: 'Hogyan élted túl a rend bukását?', text: [
        'Tízéves voltam. Amikor a szentély fala megrepedt, nem a lángok felé futottam, hanem a repedésbe. Húsz évig éltem a két világ közti árnyékban.',
        'Ott nincs se éjjel, se nappal, csak az Űr suttogása. Megtanultam hallani úgy, hogy ne feleljek neki. Te vagy az első élő négykezű, akit azóta látok.',
      ] },
      { label: 'Mi az az Űr?', text: [
        'Se nem démon, se nem isten. Éhség, amelynek neve van: Xar\'Thul. A rend egykor bezárta a világok közé – az égi jel, amely alatt születtél, a zár utolsó szikrája volt.',
        'Malakor a hírnöke volt, Vorgath a hadura. Ő maga pedig már itt ül valahol a királyság szívében.',
      ] },
    ],
  },
  // ---- local characters of the three camps; `services` lists what they offer ----
  // 'herb' = health and mana potions, 'bounty' = gold for slain champions, 'scribe' = town-portal scrolls
  borka: {
    name: 'Borka', title: 'a Füvesasszony', color: '#b8d47a', services: ['herb'],
    greet: ['Gyere közelebb, hadd nézzelek. Sápadt vagy, mint a puszta füve – nálam akad főzet sebre is, kimerültségre is.'],
    lore: [
      { label: 'Mi terem még meg a pusztán?', text: [
        'Kevés, de ami megmarad, az szívós. Az üröm a repedések szélén is kihajt, a vérfű pedig ott nő a legsűrűbben, ahol sokan elestek.',
        'A vörös főzet a sebet húzza össze, a kék a fejedet tisztítja ki, ha kiégett belőled a varázslat. Egyik sem csoda – csak gyökér, víz és türelem.',
      ] },
      { label: 'Te is a faluból menekültél?', text: [
        'A Felperzselt Faluból, igen. A kút mellett állt a házam, a gerendáin száradt a fél nyár gyűjtése. Egyetlen éjjel odaégett mind.',
        'Egy kosárral jöttem el, meg azzal, ami a fejemben van. Ha arra jársz, ne időzz a romok közt: akik ott maradtak, nem nyugszanak.',
      ] },
    ],
  },
  gergo: {
    name: 'Gergő', title: 'a Kapuőr', color: '#d9b48a', services: ['bounty'],
    greet: ['Megállj egy szóra, négykezű. Ezen a kapun túl már senki sem vigyáz rád – de ha odakint leterítesz egy bajnokot, nálam megvan az ára.'],
    lore: [
      { label: 'Kik azok a bajnokok?', text: [
        'A falka eleje. Nagyobbak és szívósabbak a többinél, a csürhe pedig köréjük gyűlik. Ha egy elesik, a környék napokra elcsendesedik.',
        'Ezért fizet értük a tábor. Amelyiket láttuk, azt felírom a táblára, te pedig elhozod a hírét, hogy nincs többé. Aranyat adok érte, nem hálát – azt Aldriktól kapsz.',
      ] },
      { label: 'Mit látni a kapuból?', text: [
        'Az utat a Felperzselt Faluig, tiszta időben azon túl is. Éjjel a holtak a romok közt járnak, hajnal felé a felderítők kerülgetik a tábor fényét.',
        'Keleten, a kráter fölött lilán dereng az ég alja. Amióta ott megrepedt a föld, egyetlen őrséget sem aludtam végig – igaz, az őrnek nem is az a dolga.',
      ] },
    ],
  },
  ilka: {
    name: 'Ilka', title: 'a Lápi Javasasszony', color: '#8fd4c0', services: ['herb'],
    greet: ['Lassan lépj, négykezű, a láp nem szereti a sietőket. Főzetért jöttél, ugye? Látom a szemed alján.'],
    lore: [
      { label: 'Mi lett a láp vizével?', text: [
        'Régen csak víz volt, béka meg sás. Amióta a bástya megrepedt, fekete, és húz lefelé – aki belegázol, annak elnehezül a lába, mintha kézzel fognák.',
        'Ami benne él, az éhes, és nem válogat. A gyökeret ezért a palló mellől szedem, a főzethez pedig esővizet fogok fel. A láp vizéből egy cseppet se igyál.',
      ] },
      { label: 'Miért maradtál a lápon?', text: [
        'Mert valakinek ismernie kell, amikor a többiek már csak félnek tőle. Anyám is itt gyógyított, és az ő anyja is, amikor az Ezüstláng erődje még állt.',
        'A rend varázslói hozzánk jártak le fűért, ha a maguk tudománya kevésnek bizonyult. Furcsa megint négy kezet látni a tűznél. Jó érzés, ne értsd félre.',
      ] },
    ],
  },
  zsombor: {
    name: 'Zsombor', title: 'a Lápjáró', color: '#a8c48a', services: ['bounty', 'scribe'],
    greet: ['Jókor jössz. Ismerek minden ösvényt a bástyáig, és tudom, melyik bajnok melyik zsombékon tanyázik. Ha pedig sietve kell hazajutnod, arra is van tekercsem.'],
    lore: [
      { label: 'Mit tudsz a horgonyokról?', text: [
        'Négy obszidiántüske áll az északkeleti síkon, láncokkal a földhöz verve. Körülöttük nem nő semmi, és a madár is kikerüli őket.',
        'Aki közel megy, annak zúgni kezd a füle, mintha a túloldalról szólna hozzá valaki. Én íjlövésnyinél közelebb nem merészkedem – neked talán több közöd van hozzájuk.',
      ] },
      { label: 'Mire való a Hazatérés tekercse?', text: [
        'A rend írnokainak mintája után másolom, betűről betűre. Érteni nem értem, de működik, és a lápon ennyi elég.',
        'Ha felolvasod, portál nyílik a tábor tüzéhez, és ugyanazon vissza is léphetsz oda, ahol megálltál. Tarts magadnál egyet-kettőt: itt a visszaút mindig hosszabb, mint az odaút.',
      ] },
    ],
  },
  orsolya: {
    name: 'Orsolya nővér', title: 'az Ispotályos', color: '#e8e2d0', services: ['herb'],
    greet: ['Halkan, kérlek – a sebesültek végre elaludtak. Ha főzet kell, adok: neked odakint nagyobb szükséged lesz rá, mint nekünk idebent.'],
    lore: [
      { label: 'Kik húzták meg magukat az udvarban?', text: [
        'Aki elért a déli falig, mielőtt a kapukat elnyelte a sötét. Piaci árusok, kőfaragók, két harangozó, egy sereg gyerek. Naponta megszámolom őket, és naponta félek az eredménytől.',
        'Nem kérdezem, ki kiben hitt azelőtt. Kötést cserélek, vizet forralok, és éjszakára égve hagyom a tüzet a kút medencéjében. A gyerekek azt mondják, amíg az ég, nem jön be semmi.',
      ] },
      { label: 'Mi lett a Katedrális-negyeddel?', text: [
        'Ott szolgáltam, amíg volt kit. Amikor a trónterem fölött beszakadt az ég, a harangok maguktól kondultak meg, aztán egyszerre mind elnémult.',
        'A negyed azóta is parázslik, pedig nincs már, ami égjen. A lovagok, akik a hajót őrizték, ma is ott állnak – csak már nem minket védenek. Ha arra visz az utad, ne a szemükbe nézz, hanem a kezükre.',
      ] },
    ],
  },
  todor: {
    name: 'Tódor', title: 'a Zsoldoskapitány', color: '#e09a86', services: ['bounty'],
    greet: ['Tódor vagyok, a Szürke Lándzsák kapitánya – már ami maradt belőlük. Egész életemben aranyért harcoltam, most én fizetek másnak. Hozd el egy bajnok hírét, és megkapod az árát.'],
    lore: [
      { label: 'Mit tudsz a Fekete Citadelláról?', text: [
        'Ott volt a szállásunk, a király zsoldján. Három torony, vastag fal, saját kovácsműhely – azt hittük, ostrommal bevehetetlen. Nem is ostromolta senki.',
        'Egyetlen éjszaka fekete üveg nőtt ki a kövezetből, és ami az embereimből maradt, az ma a tornyok közt járőrözik. Ha összeakadsz velük, ne kíméld őket. Ők sem fognak téged.',
      ] },
      { label: 'Miért fizetsz a bajnokokért?', text: [
        'Mert ez a fal egyetlen rohamot sem bírna ki. A legjobb védelem, ha odakint nincs, aki vezesse őket: a csürhe vezér nélkül szétszéled.',
        'Az arany a zsoldosláda alja. A holtaknak már nem kell, nálad pedig jobb helyen van, mint a föld alatt.',
      ] },
    ],
  },
  benedek: {
    name: 'Benedek', title: 'a Krónikás', color: '#c9b8e8', services: ['scribe'],
    greet: ['Á, a négykezű! Várj, ezt még leírom… Így. Hazatérés tekercséért jöttél, vagy hírt hoztál a krónikának? Mindkettőnek örülök.'],
    lore: [
      { label: 'Mit írsz a krónikádba?', text: [
        'Mindent, amire még emlékszik valaki. A Főváros nemzedékeken át vezette az évkönyveit, és most én vagyok az egyetlen, aki folytatja – egy felfordított ládán, kölcsöntintával.',
        'Beírtam Malakor bukását és a láp hadurának végét is. Az utolsó lapot üresen hagytam. Remélem, te diktálod majd, és nem az, aki a trónon ül.',
      ] },
      { label: 'Mi vár a trónteremben?', text: [
        'A Királyi Sétány végén áll, a régi királyok szobrain túl. A kapuját három pecsét zárja, és egyiket sem a mi királyaink tették oda.',
        'Aki odabent ül, azt a régi írások az Űr Urának nevezik: Xar\'Thul. Azt írják róla, nem pusztít, hanem elfogyaszt – ami egyszer az övé lett, annak a neve is kihull a könyvekből. Ezért írok ilyen sietve.',
      ] },
    ],
  },
};

// ---------- dialogue ----------
// A node is { text: [paragraphs], rewards?: [lines], options: [{ label, cls?, run }] }.
// run() returns the next node, a menu id ('shop' | 'petshop') or null to close.

export function dialogFor(id) {
  const N = NPCS[id];
  // first meeting with the other survivor of the order, deep in the hidden sanctum
  if (id === 'vaelen' && !G.flags.vaelenMet) {
    return {
      text: [
        'Állj. …Négy kéz. Hát igaz, amit a Katakomba hamuja súgott: nem én vagyok az utolsó.',
        'A nevem Vaelen. A rend Árnyékmágusnak nevelt volna, ha marad, aki neveljen. A pecsétet kerestem, amelyet te vittél el – jól tetted, nálad jobb helyen van.',
        'Az Őr, akit legyőztél, a mesterem volt valaha. Köszönöm, hogy nyugalmat adtál neki. Menj vissza a táborotokba, követlek. Sok mindent el kell mondanom arról, ami a ködön túl vár.',
      ],
      options: [{ label: 'A táborban találkozunk', run: () => { G.flags.vaelenMet = true; sfx('quest'); questEvent('talk', 'vaelen'); saveGame(); return null; } }],
    };
  }
  const root = () => {
    const options = [];
    for (const q of QUEST_ORDER) {
      const Q = QUESTS[q];
      if (Q.giver !== id) continue;
      const s = qState(q);
      if (s === 'ready') {
        options.push({ label: `? Küldetés leadása: ${Q.name}`, cls: 'quest', run: () => { const rewards = rewardLines(q); turnInQuest(q); return { text: Q.done, rewards, options: [{ label: 'Tovább', run: root }] }; } });
      } else if (s === 'available') {
        options.push({ label: `! Új küldetés: ${Q.name}`, cls: 'quest', run: () => ({
          text: Q.offer, rewards: rewardLines(q),
          options: [{ label: 'Vállalom', run: () => { acceptQuest(q); return null; } }, { label: 'Még nem', cls: 'ghost', run: root }],
        }) });
      } else if (s === 'active') {
        options.push({ label: `${Q.name} (folyamatban)`, run: () => ({ text: [Q.summary, ...questObjectives(q).map((o) => `${o.ok ? '✔' : '•'} ${o.t}`)], options: [{ label: 'Vissza', run: root }] }) });
      }
    }
    if (id === 'mira') {
      options.push({ label: 'Varázsállatok', run: () => (G.player.level >= PET_MIN_LEVEL ? 'petshop' : {
        text: [`A lényeim még nem bíznak benned. Gyere vissza, ha elérted a ${PET_MIN_LEVEL}. szintet – addig rajtad tartják a szemüket.`, `(Mostani szinted: ${G.player.level}.)`],
        options: [{ label: 'Vissza', run: root }],
      }) });
    }
    const sv = N.services || [];
    if (sv.includes('herb')) options.push({ label: 'Italok vásárlása', run: () => vendor(['Friss főzet, még meleg. Válassz.'], [
      { key: 'potions', name: 'Életital', price: POTION_PRICE, max: MAX_POTIONS, sfx: 'potion', thanks: 'Tessék. Idd, mielőtt késő.' },
      { key: 'manaPotions', name: 'Manaital', price: MANA_POTION_PRICE, max: MAX_POTIONS, sfx: 'potion', thanks: 'Kék, mint a hajnal. Egészségedre.' },
    ], root) });
    if (sv.includes('scribe')) options.push({ label: 'Hazatérés tekercse', run: () => vendor(['A tekercs kaput nyit a táborba, és a kapu megvár: vissza is hoz oda, ahonnan jöttél.'], [
      { key: 'scrolls', name: 'Hazatérés tekercse', price: SCROLL_PRICE, max: MAX_SCROLLS, sfx: 'item', thanks: 'Vigyázz rá, a tinta még friss.' },
    ], root) });
    if (sv.includes('bounty')) options.push({ label: 'Vérdíjak: a vidék bajnokai', cls: (BOUNTIES[surfaceOf().id] || []).some((c) => G.flags[c.tag] && !G.flags['bp_' + c.tag]) ? 'quest' : '', run: () => bounties(root) });
    if (id === 'kovacs') options.push({ label: 'Műhely: kereskedés, kovácsolás, rúnák', run: () => 'shop' });
    if (id === 'vaelen') {
      const cost = respecCost();
      options.push({ label: `Újraosztás: tulajdonság- és képességpontok visszaadása (${cost} arany)`, run: () => ({
        text: ['Az árnyékban megtanultam elfelejteni, amit a kezem tud. Ha kéred, a tiédet is megtanítom rá: minden elosztott pontodat visszakapod, és újra kioszthatod őket.', `Ára: ${cost} arany. (Aranyad: ${G.player.gold})`],
        options: [
          { label: G.player.gold >= cost ? 'Legyen – osszuk újra' : 'Nincs elég aranyad', cls: G.player.gold >= cost ? 'quest' : 'ghost', run: () => (respec() ? { text: ['Megvan. Négy kezed megint tiszta lap – oszd el bölcsen a pontjaidat a Karakterlapon és a Varázskönyvben.'], options: [{ label: 'Köszönöm', run: root }] } : root()) },
          { label: 'Még nem', cls: 'ghost', run: root },
        ],
      }) });
    }
    for (const l of N.lore) options.push({ label: l.label, run: () => ({ text: l.text, options: [{ label: 'Vissza', run: root }] }) });
    options.push({ label: 'Ég veled', cls: 'ghost', run: () => null });
    let text = N.greet;
    if (id === 'aldrik' && qState('m4') === 'done' && !G.flags.ch2) text = ['Malakor elbukott, és a tábor szélén felizzott a rend ősi Útpontja. Ha készen állsz, megbeszéljük, hová vezet.'];
    else if (id === 'aldrik' && qState('o5') === 'done' && !G.flags.ch4) text = ['Az Útpont megint világít, gyermekem – és észak felé húz, a Dermedt Orom felé. Ha kipihented a trónterem csatáját, beszélnünk kell róla.'];
    else if (id === 'aldrik' && G.flags.ch2) text = ['Vén csontjaimnak nem tesz jót ez az út, de ahol te jársz, gyermekem, ott a helyem. Mondd, mi kell?'];
    return { text, options };
  };
  return root();
}

// ---------- drawing ----------

function marker(ctx, mark, y, time) {
  const bob = Math.sin(time * 4) * 3;
  ctx.globalCompositeOperation = 'lighter';
  drawGlow(ctx, 'gold', 0, y + bob, 20, 0.7);
  ctx.globalCompositeOperation = 'source-over';
  ctx.font = '700 26px Georgia, serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 4; ctx.strokeStyle = '#1a0f04';
  ctx.strokeText(mark, 0, y + bob);
  ctx.fillStyle = mark === '?' ? '#9fe69a' : '#ffd84a';
  ctx.fillText(mark, 0, y + bob);
}

function body(ctx, robe, trim, wide) {
  ctx.fillStyle = robe; ctx.strokeStyle = '#0c0807'; ctx.lineWidth = 1.6; ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-wide, 0); ctx.lineTo(-wide * 0.72, -36); ctx.quadraticCurveTo(0, -46, wide * 0.72, -36); ctx.lineTo(wide, 0);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = trim; ctx.fillRect(-wide + 1, -4, wide * 2 - 2, 3);
}

// ---- local characters: each has its own silhouette, headwear and tool ----
const OUTL = '#0c0807';
const head = (ctx, x, y, r, skin) => { ctx.fillStyle = skin; ctx.strokeStyle = OUTL; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.stroke(); };
const eye = (ctx, x, y) => { ctx.fillStyle = '#1a1410'; ctx.fillRect(x, y, 2, 2); };
/** Outlined polyline (limbs, tool shafts). */
const limb = (ctx, col, w, ...p) => {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [c, lw] of [[OUTL, w + 2.2], [col, w]]) {
    ctx.strokeStyle = c; ctx.lineWidth = lw;
    ctx.beginPath(); ctx.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]); ctx.stroke();
  }
};
/** Outlined filled polygon. */
const poly = (ctx, fill, ...p) => {
  ctx.fillStyle = fill; ctx.strokeStyle = OUTL; ctx.lineWidth = 1.6; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]); ctx.closePath(); ctx.fill(); ctx.stroke();
};
const glow = (ctx, kind, x, y, r, a) => { ctx.globalCompositeOperation = 'lighter'; drawGlow(ctx, kind, x, y, r, a); ctx.globalCompositeOperation = 'source-over'; };

const LOCAL_ART = {
  // herbalist of the wastes: stooped, rust headscarf, apron, basket of herbs on her back
  borka(ctx) {
    poly(ctx, '#9a7a44', -20, -34, -8, -34, -9, -18, -19, -18);
    ctx.strokeStyle = '#5d7a3a'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (const [x, h] of [[-18, 8], [-14, 11], [-10, 7]]) { ctx.beginPath(); ctx.moveTo(x, -34); ctx.lineTo(x - 1, -34 - h); ctx.stroke(); }
    poly(ctx, '#6b4630', -15, 0, -10, -30, 9, -31, 15, 0);
    poly(ctx, '#cdbd90', 1, -29, 9, -30, 13, -3, 3, -3);
    poly(ctx, '#8a5a2e', -11, -29, -9, -40, 1, -46, 11, -40, 10, -29);
    limb(ctx, '#8a5a2e', 3.4, 6, -38, 14, -30);
    ctx.strokeStyle = '#6f8f3e'; ctx.lineWidth = 1.8;
    for (const dx of [-3, 0, 3]) { ctx.beginPath(); ctx.moveTo(15, -30); ctx.lineTo(15 + dx, -41 - Math.abs(dx)); ctx.stroke(); }
    head(ctx, 6, -45, 6.2, '#d2a884'); eye(ctx, 8, -46);
    ctx.fillStyle = '#b5622c'; ctx.strokeStyle = OUTL; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(10, -51); ctx.quadraticCurveTo(4, -56, -2, -50); ctx.quadraticCurveTo(-5, -42, -8, -34); ctx.lineTo(-1, -36); ctx.quadraticCurveTo(1, -44, 5, -49); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(4, -39); ctx.lineTo(8, -36); ctx.lineTo(5, -34); ctx.closePath(); ctx.fill(); ctx.stroke();
  },
  // gate guard: tall, kettle hat, quilted gambeson, round shield and a long spear
  gergo(ctx) {
    limb(ctx, '#3a2c20', 4.6, -5, -24, -6, -1); limb(ctx, '#3a2c20', 4.6, 5, -24, 6, -1);
    ctx.fillStyle = '#6a4c30'; ctx.strokeStyle = OUTL; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(-11, -31, 10.5, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#8a8d92'; ctx.beginPath(); ctx.arc(-11, -31, 3.2, 0, TAU); ctx.fill(); ctx.stroke();
    poly(ctx, '#8a7650', -10, -20, -12, -43, 12, -43, 10, -20);
    ctx.strokeStyle = 'rgba(12,8,7,0.4)'; ctx.lineWidth = 1;
    for (const x of [-6, -1, 4, 8]) { ctx.beginPath(); ctx.moveTo(x, -42); ctx.lineTo(x, -21); ctx.stroke(); }
    ctx.fillStyle = '#2c1d10'; ctx.fillRect(-11, -28, 22, 3);
    limb(ctx, '#5a4028', 2.6, 16, 0, 16, -68);
    poly(ctx, '#a8abb0', 16, -80, 19.5, -68, 12.5, -68);
    limb(ctx, '#8a7650', 4, 10, -40, 16, -33);
    head(ctx, 1, -50, 7, '#d8a880'); eye(ctx, 4, -51);
    ctx.fillStyle = '#3a2416'; ctx.fillRect(2, -47, 6, 2);
    ctx.fillStyle = '#8a8d92'; ctx.strokeStyle = OUTL; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(1, -54, 7.5, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(1, -54, 12.5, 2.8, 0, 0, TAU); ctx.fill(); ctx.stroke();
  },
  // swamp healer: shaggy reed cloak, wide cone hat, crooked staff with a firefly jar
  ilka(ctx, time) {
    limb(ctx, '#3a2c1c', 3, 17, 0, 16, -50, 21, -60);
    ctx.strokeStyle = '#1b1a1c'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(21, -60); ctx.lineTo(21, -53); ctx.stroke();
    ctx.fillStyle = 'rgba(190,255,170,0.85)'; ctx.strokeStyle = OUTL; ctx.lineWidth = 1.2; ctx.fillRect(18, -53, 6, 8); ctx.strokeRect(18, -53, 6, 8);
    poly(ctx, '#3f5a44', -16, 0, -12, -5, -9, 0, -5, -5, -1, 0, 3, -5, 7, 0, 11, -5, 15, 0, 10, -36, -9, -38);
    ctx.strokeStyle = '#7a8a4a'; ctx.lineWidth = 1.3;
    for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(i * 2.6, -36); ctx.lineTo(i * 4.2, -6); ctx.stroke(); }
    limb(ctx, '#3f5a44', 3.6, 7, -34, 16, -30);
    ctx.strokeStyle = '#cfd0c8'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(-2, -40); ctx.quadraticCurveTo(-7, -32, -5, -22); ctx.stroke();
    head(ctx, 3, -42, 6.2, '#c9b49a'); eye(ctx, 5, -42);
    poly(ctx, '#a8985a', -16, -44, 2, -63, 21, -44, 3, -47);
    ctx.strokeStyle = 'rgba(12,8,7,0.4)'; ctx.lineWidth = 1;
    for (const x of [-9, -3, 8, 14]) { ctx.beginPath(); ctx.moveTo(2, -62); ctx.lineTo(x, -45.5); ctx.stroke(); }
    glow(ctx, 'heal', 21, -49, 10, 0.75 + Math.sin(time * 2.6) * 0.2);
  },
  // marsh ranger: lean, tall wading boots, feathered cap, longbow on the back, a scroll in hand
  zsombor(ctx) {
    ctx.strokeStyle = OUTL; ctx.lineWidth = 4.4; ctx.beginPath(); ctx.arc(8, -32, 27, 2.05, 4.25); ctx.stroke();
    ctx.strokeStyle = '#7a5a34'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(8, -32, 27, 2.05, 4.25); ctx.stroke();
    ctx.strokeStyle = 'rgba(230,220,190,0.8)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(8 + Math.cos(2.05) * 27, -32 + Math.sin(2.05) * 27); ctx.lineTo(8 + Math.cos(4.25) * 27, -32 + Math.sin(4.25) * 27); ctx.stroke();
    limb(ctx, '#3a3020', 5, -4, -25, -7, -1); limb(ctx, '#3a3020', 5, 4, -25, 8, -1);
    poly(ctx, '#5a4a2a', -9, -36, -5, -38, -1, -22, -6, -20);
    ctx.fillStyle = '#d8d0b0'; ctx.fillRect(-10, -41, 2, 5); ctx.fillRect(-7, -42, 2, 5);
    poly(ctx, '#4f6040', -9, -22, -10, -42, 10, -42, 9, -22);
    ctx.fillStyle = '#2c1d10'; ctx.fillRect(-9, -28, 18, 2.6);
    poly(ctx, '#2f4a48', -11, -43, 11, -43, 12, -34, 0, -37, -12, -34);
    limb(ctx, '#4f6040', 3.6, 9, -39, 15, -31);
    ctx.save(); ctx.translate(16, -31); ctx.rotate(0.5);
    ctx.fillStyle = '#e0d2aa'; ctx.strokeStyle = OUTL; ctx.lineWidth = 1.2; ctx.fillRect(-2.5, -9, 5, 16); ctx.strokeRect(-2.5, -9, 5, 16);
    ctx.fillStyle = '#4a8fd0'; ctx.fillRect(-2.5, -2, 5, 2.4); ctx.restore();
    head(ctx, 1, -49, 6.4, '#d0a078'); eye(ctx, 4, -50);
    ctx.fillStyle = '#4a3422'; ctx.beginPath(); ctx.arc(1, -47, 6.4, 0.25, Math.PI - 0.5); ctx.fill();
    poly(ctx, '#5a4a2a', -7, -52, -1, -60, 6, -56, 13, -52, 4, -52.5);
    ctx.strokeStyle = '#e8e0c0'; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-3, -57); ctx.quadraticCurveTo(-8, -66, -15, -66); ctx.stroke();
  },
  // sister of the refugees: pale habit, dark veil, blue scapular, a small lamp
  orsolya(ctx, time) {
    body(ctx, '#d9d4c4', '#6f7fa0', 11);
    ctx.fillStyle = '#6f7fa0'; ctx.strokeStyle = OUTL; ctx.lineWidth = 1.2; ctx.fillRect(-4, -39, 8, 34); ctx.strokeRect(-4, -39, 8, 34);
    poly(ctx, '#3c4660', -10, -32, -10, -50, -4, -58, 5, -58, 10, -51, 10, -34, 5, -40, 0, -41, -5, -40);
    head(ctx, 1, -48, 6, '#dcb898'); eye(ctx, 3, -48);
    ctx.strokeStyle = '#f0ece0'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(1, -48, 6.6, Math.PI * 1.02, Math.PI * 1.98); ctx.stroke();
    limb(ctx, '#d9d4c4', 3.4, 7, -35, 13, -29);
    ctx.strokeStyle = '#1b1a1c'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(14, -27, 3.4, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#ffd890'; ctx.strokeStyle = OUTL; ctx.fillRect(11.5, -27, 5, 7); ctx.strokeRect(11.5, -27, 5, 7);
    glow(ctx, 'gold', 14, -24, 9, 0.6 + Math.sin(time * 3.4) * 0.12);
  },
  // mercenary captain: broad, steel cuirass, crimson cape, eye patch, greatsword planted before him
  todor(ctx) {
    poly(ctx, '#8a2430', -13, -45, -19, -5, -5, -9, -2, -40);
    limb(ctx, '#55585e', 5.4, -6, -22, -7, -1); limb(ctx, '#55585e', 5.4, 6, -22, 7, -1);
    poly(ctx, '#4a4d54', -12, -23, 12, -23, 10, -15, -10, -15);
    poly(ctx, '#8d9198', -13, -22, -15, -45, 15, -45, 13, -22);
    ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-8, -42); ctx.lineTo(-7, -25); ctx.stroke();
    ctx.strokeStyle = 'rgba(12,8,7,0.45)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(1, -44); ctx.lineTo(1, -23); ctx.stroke();
    ctx.fillStyle = '#7d8188'; ctx.strokeStyle = OUTL; ctx.lineWidth = 1.5;
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * 14, -43, 5.4, 0, TAU); ctx.fill(); ctx.stroke(); }
    poly(ctx, '#c9ccd2', 15, 0, 13, -4, 13, -40, 19, -40, 19, -4);
    ctx.fillStyle = '#6a5436'; ctx.strokeStyle = OUTL; ctx.lineWidth = 1.3; ctx.fillRect(9, -43, 14, 3.4); ctx.strokeRect(9, -43, 14, 3.4); ctx.fillRect(14.5, -53, 3, 10); ctx.strokeRect(14.5, -53, 3, 10);
    limb(ctx, '#8d9198', 4.4, 13, -42, 16, -50);
    head(ctx, 0, -52, 7.4, '#cf9c78'); eye(ctx, 3, -53);
    ctx.fillStyle = '#2a2018';
    ctx.beginPath(); ctx.arc(0, -50, 7.4, 0.15, Math.PI - 0.3); ctx.fill();
    ctx.beginPath(); ctx.arc(0, -54, 7.6, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
    ctx.strokeStyle = '#14100c'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-6, -57); ctx.lineTo(7, -51); ctx.stroke();
    ctx.fillStyle = '#14100c'; ctx.fillRect(1.5, -55, 4.5, 4.5);
  },
  // chronicler: thin, ink-blue gown, wine beret with a quill, spectacles, a huge open book
  benedek(ctx) {
    body(ctx, '#2f3a5a', '#c9b06a', 10);
    ctx.fillStyle = '#d8ccb0'; ctx.strokeStyle = OUTL; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(0, -39, 7.5, 3, 0, 0, TAU); ctx.fill(); ctx.stroke();
    limb(ctx, '#2f3a5a', 3.6, 5, -37, 10, -27);
    poly(ctx, '#5a2a22', 2, -31, 11, -26, 21, -32, 21, -24, 11, -18, 2, -23);
    poly(ctx, '#ece0bc', 3, -33, 11, -28, 11, -21, 3, -26);
    poly(ctx, '#ece0bc', 20, -34, 11, -28, 11, -21, 20, -27);
    head(ctx, 1, -47, 6.2, '#d6b090'); eye(ctx, 3, -48);
    poly(ctx, '#e4e2dc', -2, -43, 6, -43, 3, -34);
    ctx.strokeStyle = '#d8b04a'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.arc(4, -47, 2.6, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#6a2a30'; ctx.strokeStyle = OUTL; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(-1, -54, 10.5, 4.2, -0.15, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f0ece0'; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(-5, -55); ctx.quadraticCurveTo(-8, -66, -15, -71); ctx.quadraticCurveTo(-14, -62, -8, -55); ctx.closePath(); ctx.fill(); ctx.stroke();
  },
};

export function drawNpc(ctx, n, time) {
  const p = G.player;
  const face = p && p.x < n.x ? -1 : 1;
  const breathe = Math.sin(time * 1.8 + n.x) * 0.8;
  ctx.save();
  ctx.translate(n.x, n.y);
  ctx.save(); ctx.scale(1, 0.4); drawGlow(ctx, 'shadow', 0, 0, 22, 0.95); ctx.restore();
  ctx.save();
  ctx.scale(face, 1);
  ctx.translate(0, breathe * 0.5);
  if (n.id === 'aldrik') {
    // old mentor: grey robe, long beard, crooked staff with a faint light
    ctx.strokeStyle = '#4a3320'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(13, -58); ctx.quadraticCurveTo(13, -66, 19, -64); ctx.stroke();
    body(ctx, '#5b5348', '#c9a85a', 13);
    ctx.fillStyle = '#d8b08a'; ctx.beginPath(); ctx.arc(0, -48, 7.5, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#d9d6cf';
    ctx.beginPath(); ctx.moveTo(-6, -46); ctx.quadraticCurveTo(0, -22, 2, -26); ctx.quadraticCurveTo(7, -40, 7, -46); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(0, -51, 8, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#1a1410'; ctx.fillRect(2, -50, 2, 2);
    ctx.globalCompositeOperation = 'lighter'; drawGlow(ctx, 'gold', 18, -64, 12, 0.6 + Math.sin(time * 3) * 0.2); ctx.globalCompositeOperation = 'source-over';
  } else if (n.id === 'mira') {
    // beast keeper: green hooded cloak, a tiny glowing wisp on her hand
    body(ctx, '#2f4a34', '#8fe0a0', 12);
    ctx.fillStyle = '#d8b08a'; ctx.beginPath(); ctx.arc(1, -47, 6.5, 0, TAU); ctx.fill();
    ctx.fillStyle = '#23382a'; ctx.strokeStyle = '#0c0807';
    ctx.beginPath(); ctx.moveTo(-9, -40); ctx.quadraticCurveTo(-11, -60, 1, -58); ctx.quadraticCurveTo(9, -57, 8, -48); ctx.quadraticCurveTo(0, -56, -4, -40); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1a1410'; ctx.fillRect(3, -48, 2, 2);
    ctx.strokeStyle = '#d8b08a'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(8, -32); ctx.lineTo(17, -30); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    const wy = -38 + Math.sin(time * 3) * 3;
    drawGlow(ctx, 'heal', 19, wy, 9, 0.9); drawGlow(ctx, 'white', 19, wy, 3, 0.9);
    ctx.globalCompositeOperation = 'source-over';
  } else if (n.id === 'vaelen') {
    // shadow mage: tall dark robe, silver hair, four thin arms folded, violet eyes
    ctx.strokeStyle = '#2a2034'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-9, -36); ctx.lineTo(-17, -24); ctx.lineTo(-10, -18); ctx.moveTo(9, -36); ctx.lineTo(17, -24); ctx.lineTo(10, -18); ctx.stroke();
    body(ctx, '#2a2034', '#c9a8ff', 12);
    ctx.strokeStyle = '#3a2c48'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-8, -32); ctx.lineTo(4, -26); ctx.moveTo(8, -32); ctx.lineTo(-4, -24); ctx.stroke();
    ctx.fillStyle = '#c8b4a8'; ctx.strokeStyle = '#0c0807'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(0, -49, 7, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#d8d6e0';
    ctx.beginPath(); ctx.moveTo(-8, -46); ctx.quadraticCurveTo(-10, -60, 0, -58); ctx.quadraticCurveTo(9, -58, 7, -50); ctx.quadraticCurveTo(0, -56, -4, -44); ctx.closePath(); ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, 'dark', 3, -49, 3.2, 1); drawGlow(ctx, 'dark', 0, -30, 26, 0.25 + Math.sin(time * 2) * 0.08);
    ctx.globalCompositeOperation = 'source-over';
  } else if (LOCAL_ART[n.id]) {
    LOCAL_ART[n.id](ctx, time);
  } else {
    // blacksmith: broad shoulders, leather apron, hammer over the shoulder
    body(ctx, '#5a3a26', '#2c1d10', 16);
    ctx.fillStyle = '#3a2a1c'; ctx.fillRect(-8, -34, 16, 30);
    ctx.strokeStyle = '#d8a078'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-13, -34); ctx.lineTo(-17, -18); ctx.moveTo(13, -34); ctx.lineTo(16, -44); ctx.stroke();
    ctx.strokeStyle = '#4a3320'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(16, -40); ctx.lineTo(8, -62); ctx.stroke();
    ctx.fillStyle = '#8a8d92'; ctx.strokeStyle = '#0c0807'; ctx.lineWidth = 1.4;
    ctx.save(); ctx.translate(7, -64); ctx.rotate(-0.35); ctx.fillRect(-9, -5, 18, 10); ctx.strokeRect(-9, -5, 18, 10); ctx.restore();
    ctx.fillStyle = '#d8a078'; ctx.beginPath(); ctx.arc(0, -47, 7.5, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3a2416';
    ctx.beginPath(); ctx.arc(0, -44, 7.5, 0.1, Math.PI - 0.1); ctx.fill();
    ctx.fillStyle = '#1a1410'; ctx.fillRect(2, -50, 2, 2);
  }
  ctx.restore();
  // name plate
  const N = NPCS[n.id];
  ctx.font = '600 11px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.85)';
  ctx.strokeText(N.name, 0, 16); ctx.fillStyle = N.color; ctx.fillText(N.name, 0, 16);
  const mark = npcMarker(n.id);
  if (mark) marker(ctx, mark, -86, time);
  ctx.restore();
}
