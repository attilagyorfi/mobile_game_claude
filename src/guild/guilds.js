// The five orders of four-armed mages. A guild decides the hero's look, a
// small starting bonus with a passive, the starter companion and the names,
// colours and particles of the six spells and three elemental combos.
// Spell power is identical per slot in every guild: only the presentation differs.
// The chosen guild is stored as G.flags.guild, so old saves simply lack it.
import { G } from '../engine/state.js';

export const GUILD_IDS = ['ember', 'moon', 'shade', 'stone', 'life'];

/**
 * look:  palette of the hero (cloak, tunic, rune embroidery, eyes) and the costume features
 * kinds: particle sprites; `map` translates the neutral kinds used by the spell code
 * rgb:   "r,g,b" stroke colours of bolts, rings and markers (main, pale, deep)
 * pitch: frequency multiplier of the spell sounds
 */
export const GUILDS = {
  ember: {
    name: 'Parázsláng Rend', trait: 'Bátorság', color: '#ff8a3c', comp: 'fox', pitch: 1,
    desc: 'Aki a tűzbe néz, annak a tűz visszanéz. A Parázsláng mágusai nem várják meg, míg a baj az ajtón kopog – rágyújtják a házat.',
    bonus: '+6% varázssebzés', passive: ['Vakmerő szív', 'A kitérés 15%-kal hamarabb töltődik újra.'],
    look: { cloak: '#2a1a22', cloakLight: '#4a2a2c', tunic: '#3a2230', tunicDark: '#1f1218', rune: '#e8b04a', eye: '#ff9a2a', skin: '#c9a583', skinDark: '#8a6a50', hood: true, beard: true, ears: true },
    kinds: { main: 'fire', alt: 'ember', map: { fire: 'fire', ember: 'ember', spark: 'gold', frost: 'fire', dark: 'ember' } },
    rgb: ['255,150,50', '255,225,170', '200,60,20'],
    spells: {
      flame: { name: 'Tűzcsóva', color: '#ff9a3c', desc: 'Négy tenyérből tör elő a láng, kúpban perzsel mindent, és Égést hagy maga után. Amíg tartod, issza a manát.' },
      lightning: { name: 'Szikralánc', color: '#ffc46a', desc: 'Izzó szikra csap a célpontba, aztán tovaszökik a közelben állókra.' },
      frost: { name: 'Lávahullám', color: '#ff7a3a', desc: 'Olvadt kőgyűrű terül szét körülötted: éget, a helyére dermeszt, aztán lelassít.' },
      hellfire: { name: 'Négykezű Pokoltűz', color: '#ff5a2a', desc: 'Négy karod az égre mered, és a mennybolt lángoló sziklákkal felel.' },
      vortex: { name: 'Parázsörvény', color: '#ff6a3c', desc: 'Izzó forgószelet nyit a célponton: magába rántja a közelben állókat, és éget, amíg forog. A főellenségeket nem mozdítja.' },
      ascend: { name: 'A Négy Láng Felemelkedése', color: '#ffd84a', desc: 'Végső varázslat. Egy időre mind a négy kezed magától varázsol: nő a varázssebzés, a mana nem fogy, és másodpercenként lökéshullám indul belőled – ezek maguktól is kombót gyújtanak.' },
    },
    marks: { fire: 'Égés', frost: 'Salakdermedés', shock: 'Szikrasokk' },
    combos: {
      'fire+frost': { name: 'MAGMAROBBANÁS!', color: '#ffd0a0', desc: 'Égő ellenfélre Lávahullám, vagy megdermedtre láng: a salak szétveti a környéket, és mindenkit hátralök.' },
      'frost+shock': { name: 'SALAKSZILÁNK!', color: '#ffe2b0', desc: 'Megdermedt ellenfélre Szikralánc, vagy szikrázóra Lávahullám: a kéreg szétpattan, minden szilánk biztos kritikus.' },
      'fire+shock': { name: 'LÁNGVIHAR!', color: '#ffb46a', desc: 'Égő ellenfélre Szikralánc, vagy szikrázóra láng: a vihar felfalja a páncélt, és manát perzsel vissza beléd.' },
    },
  },
  moon: {
    name: 'Holdszövő Rend', trait: 'Bölcsesség', color: '#8fc4ff', comp: 'luna', pitch: 1.26,
    desc: 'A Hold nem siet, és nem felejt. A Holdszövők előbb gondolkodnak, aztán sújtanak – ritkán kell kétszer.',
    bonus: '+30 Max Mana', passive: ['Holdfény', 'A mana-regeneráció 20%-kal gyorsabb.'],
    look: { cloak: '#1c2a4a', cloakLight: '#34508a', tunic: '#dfe8f6', tunicDark: '#9fb4d6', rune: '#bfe0ff', eye: '#9fd8ff', skin: '#d9c4b0', skinDark: '#9a8272', hood: false, hair: '#e8eef8', ears: true, circlet: true },
    kinds: { main: 'moon', alt: 'mana', map: { fire: 'moon', ember: 'mana', spark: 'white', frost: 'moon', dark: 'mana' } },
    rgb: ['150,200,255', '235,245,255', '70,110,220'],
    spells: {
      flame: { name: 'Holdcsóva', color: '#9fd0ff', desc: 'Hideg holdfény ömlik a tenyeredből kúpban: mar, és Holdégést hagy a húson. Amíg tartod, issza a manát.' },
      lightning: { name: 'Holdlánc', color: '#cfe6ff', desc: 'Ezüst ív szökken a célpontra, onnan a szomszédaira – a Hold senkit nem hagy ki.' },
      frost: { name: 'Holdhullám', color: '#b8dcff', desc: 'Sápadt fénygyűrű fut szét körülötted: sebez, megdermeszt, aztán lelassít.' },
      hellfire: { name: 'Holdtűz', color: '#8fb0ff', desc: 'Négy karod a Holdra mutat, és az égből ezüst lángok zuhognak köréd.' },
      vortex: { name: 'Ezüsthasadék', color: '#7f9cff', desc: 'Rést vágsz az éjszakába: a közelben állókat magába húzza, és marja őket, amíg nyitva áll. A főellenségeket nem mozdítja.' },
      ascend: { name: 'A Négy Hold Felemelkedése', color: '#e6f0ff', desc: 'Végső varázslat. Egy időre négy hold kel a tenyeredben: nő a varázssebzés, a mana nem fogy, és másodpercenként lökéshullám indul belőled – ezek maguktól is kombót gyújtanak.' },
    },
    marks: { fire: 'Holdégés', frost: 'Dér', shock: 'Ezüstbéklyó' },
    combos: {
      'fire+frost': { name: 'HOLDFOGYATKOZÁS!', color: '#dfeaff', desc: 'Holdégette ellenfélre Holdhullám, vagy dermedtre holdfény: kihuny az ég, és a sötét szétveti a környéket.' },
      'frost+shock': { name: 'EZÜSTSZILÁNK!', color: '#f0f6ff', desc: 'Dermedt ellenfélre Holdlánc, vagy megbéklyózottra Holdhullám: a dér ezer pengére hasad, mind biztos kritikus.' },
      'fire+shock': { name: 'CSILLAGHULLÁS!', color: '#bcd4ff', desc: 'Holdégette ellenfélre Holdlánc, vagy megbéklyózottra holdfény: a védelme lehull róla, a manája hozzád szegődik.' },
    },
  },
  shade: {
    name: 'Suttogó Árnyak Rendje', trait: 'Ravaszság', color: '#b46cff', comp: 'panther', pitch: 0.8,
    desc: 'Tisztességes harcot az vív, akinek nincs jobb ötlete. A Suttogó Árnyak hátulról jönnek, és nem kérnek bocsánatot.',
    bonus: '+5% kritikus esély', passive: ['Árnyéklépés', 'A mozgási sebesség 6%-kal nagyobb.'],
    look: { cloak: '#1f1430', cloakLight: '#3c2260', tunic: '#2a1c3c', tunicDark: '#150d20', rune: '#c08cff', eye: '#d0a0ff', skin: '#b9a0a8', skinDark: '#7a6070', hood: true, mask: true, ears: false, daggers: true },
    kinds: { main: 'dark', alt: 'violet', map: { fire: 'dark', ember: 'violet', spark: 'violet', frost: 'dark', dark: 'dark' } },
    rgb: ['190,120,255', '235,210,255', '90,30,160'],
    spells: {
      flame: { name: 'Árnytőr', color: '#b46cff', desc: 'Négy penge, száz döfés: árnyéktőrök záporoznak kúpban, és Vérzést hagynak maguk után. Amíg tartod, issza a manát.' },
      lightning: { name: 'Árnyéklánc', color: '#d0a0ff', desc: 'Sötét ív csap a célpontba, aztán átsiklik a közelben állók árnyékára.' },
      frost: { name: 'Árnyékhullám', color: '#9a6ce0', desc: 'Sötétség fut szét körülötted: sebez, a saját árnyékához szegezi az ellenfelet, aztán lelassítja.' },
      hellfire: { name: 'Árnyéktűz', color: '#c04cff', desc: 'Négy pengéd az égre mutat, és lila lángú tőrök zuhognak köréd.' },
      vortex: { name: 'Árnyhasadék', color: '#8a3cff', desc: 'Felhasítod a homályt: a rés magába rántja a közelben állókat, és marcangolja őket, amíg nyitva áll. A főellenségeket nem mozdítja.' },
      ascend: { name: 'A Négy Penge Tánca', color: '#e0b8ff', desc: 'Végső varázslat. Egy időre mind a négy pengéd magától táncol: nő a varázssebzés, a mana nem fogy, és másodpercenként lökéshullám indul belőled – ezek maguktól is kombót gyújtanak.' },
    },
    marks: { fire: 'Vérzés', frost: 'Árnybéklyó', shock: 'Rettegés' },
    combos: {
      'fire+frost': { name: 'HÁTBADÖFÉS!', color: '#e6ccff', desc: 'Vérző ellenfélre Árnyékhullám, vagy megbéklyózottra penge: a seb felszakad, és a sötét szétveti a környéket.' },
      'frost+shock': { name: 'ÁRNYSZILÁNK!', color: '#f0e0ff', desc: 'Megbéklyózott ellenfélre Árnyéklánc, vagy rettegőre Árnyékhullám: az árnyéka szilánkokra törik, mind biztos kritikus.' },
      'fire+shock': { name: 'NÉMA HALÁL!', color: '#c890ff', desc: 'Vérző ellenfélre Árnyéklánc, vagy rettegőre penge: a védelme szétfoszlik, a manája a tiéd lesz.' },
    },
  },
  stone: {
    name: 'Kőszív Rend', trait: 'Kitartás', color: '#ff9a4a', comp: 'turtle', pitch: 0.66,
    desc: 'A hegy nem fut el, és nem alkuszik. A Kőszív harcosai megállnak, ahol mások hátrálnak – és ott is maradnak, amíg a másik el nem dől.',
    bonus: '+40 Max HP', passive: ['Kőbőr', '6%-kal kevesebb sebzést szenvedsz el.'],
    look: { cloak: '#2c2622', cloakLight: '#4a3e34', tunic: '#5a5048', tunicDark: '#35302b', rune: '#ff8a2a', eye: '#ffb03a', skin: '#6a6058', skinDark: '#46403a', hood: false, helmet: true, armor: true, ears: false },
    kinds: { main: 'amber', alt: 'ember', map: { fire: 'amber', ember: 'ember', spark: 'amber', frost: 'amber', dark: 'ember' } },
    rgb: ['255,170,80', '255,230,190', '150,80,30'],
    spells: {
      flame: { name: 'Kőcsóva', color: '#e0a060', desc: 'Izzó kőtörmelék zúdul a kesztyűidből kúpban: zúz, és Parázsló sebet hagy. Amíg tartod, issza a manát.' },
      lightning: { name: 'Kőlánc', color: '#ffc080', desc: 'Sziklaszilánk vágódik a célpontba, és lepattanva a közelben állókat is megtalálja.' },
      frost: { name: 'Kőhullám', color: '#c8a070', desc: 'A föld gyűrűben hullámzik szét körülötted: zúz, kővé dermeszt, aztán lelassít.' },
      hellfire: { name: 'Kőtűz', color: '#ff7a2a', desc: 'Négy öklöd az égre lendül, és lávától izzó sziklák zuhognak köréd.' },
      vortex: { name: 'Rengéshasadék', color: '#ff8a3a', desc: 'Megreped a föld a célpont alatt: a hasadék magába rántja a közelben állókat, és őrli őket, amíg nyitva áll. A főellenségeket nem mozdítja.' },
      ascend: { name: 'A Négy Ököl Haragja', color: '#ffc85a', desc: 'Végső varázslat. Egy időre mind a négy öklöd magától sújt: nő a varázssebzés, a mana nem fogy, és másodpercenként lökéshullám indul belőled – ezek maguktól is kombót gyújtanak.' },
    },
    marks: { fire: 'Parázsló seb', frost: 'Kővé dermedés', shock: 'Megrendülés' },
    combos: {
      'fire+frost': { name: 'HEGYOMLÁS!', color: '#ffe0c0', desc: 'Parázsló ellenfélre Kőhullám, vagy kővé dermedtre törmelék: rászakad a hegy, és a környéket is maga alá temeti.' },
      'frost+shock': { name: 'KŐSZILÁNK!', color: '#fff0d8', desc: 'Kővé dermedt ellenfélre Kőlánc, vagy megrendültre Kőhullám: a kő szétrobban, minden szilánk biztos kritikus.' },
      'fire+shock': { name: 'MAGMATÖRÉS!', color: '#ffb070', desc: 'Parázsló ellenfélre Kőlánc, vagy megrendültre törmelék: megreped a páncélja, a kiszökő erő manaként tér vissza hozzád.' },
    },
  },
  life: {
    name: 'Életfonó Rend', trait: 'Együttérzés', color: '#7fe07a', comp: 'deer', pitch: 1.12,
    desc: 'Ami él, az nőni akar – a tövis is. Az Életfonók gyógyítanak, ha lehet, és gyökérrel fojtanak, ha muszáj.',
    bonus: '+1,5 HP-regeneráció / mp', passive: ['Közös gyökér', 'A társaid 20%-kal több életerővel bírnak.'],
    look: { cloak: '#1e3a24', cloakLight: '#356a3a', tunic: '#2f4a2c', tunicDark: '#1a2c1a', rune: '#a8f07a', eye: '#9ff07a', skin: '#cdb394', skinDark: '#8e7658', hood: false, hair: '#6a4a2a', ears: true, leaves: true },
    kinds: { main: 'poison', alt: 'jade', map: { fire: 'poison', ember: 'jade', spark: 'bloom', frost: 'jade', dark: 'poison' } },
    rgb: ['140,235,110', '225,255,200', '40,130,70'],
    spells: {
      flame: { name: 'Életcsóva', color: '#8fe66a', desc: 'Tövises spórafelhő tör elő a tenyeredből kúpban: mar, és Mérget hagy a vérben. Amíg tartod, issza a manát.' },
      lightning: { name: 'Indalánc', color: '#c8f0a0', desc: 'Tüskés inda csap a célpontra, aztán továbbkúszik a közelben állókra.' },
      frost: { name: 'Élethullám', color: '#6ae0a0', desc: 'Gyökérgyűrű fut szét körülötted: sebez, gúzsba köt, aztán lelassít.' },
      hellfire: { name: 'Élettűz', color: '#a8f04a', desc: 'Négy karod az égre nyúlik, és zöld lángú magvak zuhognak köréd.' },
      vortex: { name: 'Természethasadék', color: '#4ad08a', desc: 'Felnyílik a föld, és éhes gyökerek örvénye rántja magába a közelben állókat; fojtja őket, amíg nyitva áll. A főellenségeket nem mozdítja.' },
      ascend: { name: 'A Négy Kéz Virágzása', color: '#d8ff9a', desc: 'Végső varázslat. Egy időre mind a négy kezed magától varázsol: nő a varázssebzés, a mana nem fogy, és másodpercenként lökéshullám indul belőled – ezek maguktól is kombót gyújtanak.' },
    },
    marks: { fire: 'Méreg', frost: 'Gyökérgúzs', shock: 'Tüskeseb' },
    combos: {
      'fire+frost': { name: 'VIRÁGROBBANÁS!', color: '#e8ffd0', desc: 'Mérgezett ellenfélre Élethullám, vagy gúzsba kötöttre spóra: kivirágzik benne a halál, és a szirmok a környéket is letarolják.' },
      'frost+shock': { name: 'TÖVISVIHAR!', color: '#f0ffe0', desc: 'Gúzsba kötött ellenfélre Indalánc, vagy tüskésre Élethullám: a gyökér tövist hány, mind biztos kritikus.' },
      'fire+shock': { name: 'SPÓRAKITÖRÉS!', color: '#b8f08a', desc: 'Mérgezett ellenfélre Indalánc, vagy tüskésre spóra: a páncélja elkorhad, az életereje manaként csorog hozzád.' },
    },
  },
};

/** Damage multiplier of the three combos (per combo slot), the same in every guild. */
export const COMBO_MULT = { 'fire+frost': 1.7, 'frost+shock': 1.8, 'fire+shock': 1.9 };
export const COMBO_KEYS = ['fire+frost', 'frost+shock', 'fire+shock'];

export const guildId = () => (G.flags && GUILDS[G.flags.guild] ? G.flags.guild : 'ember');
export const hasGuild = () => !!(G.flags && GUILDS[G.flags.guild]);
export const guild = () => GUILDS[guildId()];

/** Translate a neutral particle kind into the current guild's sprite. */
export const gk = (kind) => guild().kinds.map[kind] || kind;

/** Flat stat bonuses of a guild; applied by recalc(). */
export function guildBonus(id = guildId()) {
  const b = { spell: 0, mana: 0, crit: 0, hp: 0, hpRegen: 0, dashCd: 1, manaRegenMult: 1, speedMult: 1, dr: 0, compHp: 1 };
  if (!hasGuild()) return b;
  if (id === 'ember') { b.spell = 0.06; b.dashCd = 0.85; }
  else if (id === 'moon') { b.mana = 30; b.manaRegenMult = 1.2; }
  else if (id === 'shade') { b.crit = 0.05; b.speedMult = 1.06; }
  else if (id === 'stone') { b.hp = 40; b.dr = 0.06; }
  else if (id === 'life') { b.hpRegen = 1.5; b.compHp = 1.2; }
  return b;
}
