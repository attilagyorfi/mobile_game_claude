// Story texts (Hungarian): prologue and the end of Chapter I.
import { STORY4 } from '../chapters/peak.js';

export const STORY = {
  ...STORY4,
  intro: {
    eyebrow: 'Prológus', flag: 'introSeen',
    title: 'Az égi jel',
    button: 'Indulás a táborba',
    pages: [
      'Azon az éjszakán, amikor megszülettél, kettéhasadt az ég. Vörös és ibolyaszín fény hullott a pásztorkunyhóra, és Aldrik, aki sajátjaként nevelt fel, tudta: az égi jel téged választott.',
      'Te vagy az Ezüstláng Rendjének utolsó élő sarja – legalábbis így tanították neked. A rend varázslói négy kézzel szőtték a mágiát, mígnem a sötétség egyetlen éjszaka alatt elnyelte őket.',
      'Azóta démonok járják a királyságot. A falvak kiégtek, a holtak nem nyugszanak, és a Kies Pusztán valami repedéseket tép a világ szövetébe.',
      'Nem egyedül indulsz. Azon az éjszakán, amikor felesküdtél a rendedre, valaki kilépett a sötétből, és leült a tüzed mellé: {társ}. Azóta nem tágít mellőled – és nem is fog.',
      'A Menedéktábor tüze még ég, és Aldrik vár rád. Indulj, kiválasztott: a sötétség ura magától nem áll meg.',
    ],
  },
  outro: {
    eyebrow: 'Az I. fejezet vége', flag: 'outroSeen', after: ['I. fejezet vége', 'Az Útpont felizzott a Menedéktáborban – a II. fejezet az Árnyéklápon vár'],
    title: 'Az I. fejezet vége',
    button: 'Tovább a pusztán',
    pages: [
      'Malakor teste hamuvá omlik, de a hangja még ott kong a kőkör fölött: „Bolond halandó… én csak a hírnök voltam. Az én Uram túl van a ti egeteken – és már téged figyel.”',
      'A repedések elcsendesednek, de nem tűnnek el. Valahol a dimenziókon túl egy akarat feléd fordul. És valahol ezen a világon egy másik varázsló ugyanazt a pecsétet kereste, amelyet te.',
      'Itt ér véget az I. fejezet. A tábor szélén felizzott az ősi Útpont: térj vissza Aldrikhoz, és ha készen állsz, lépj a kőre – az út az Árnyéklápon visz tovább.',
    ],
  },
  intro2: {
    eyebrow: 'II. fejezet', flag: 'story_intro2',
    title: 'Az Árnyékláp',
    button: 'Belépés a táborba',
    pages: [
      'Az Útpont fénye kihuny mögötted, és nehéz, hideg köd telepszik a válladra. Fekete víz, holt fák, a távolban egy ledőlt bástya körvonala: ez az Árnyékláp.',
      'Itt állt egykor az Ezüstláng Rendjének utolsó erődje. A falakat nem ostrom döntötte le – belülről repedtek szét, amikor a másik világ árnyéka átszivárgott rajtuk.',
      'Vigyázz, hová lépsz: az elátkozott víz lehúzza a lábad, és ami benne él, az éhes. A ködben azonban egy másik négykezű varázsló is jár. Ideje megtudni, kicsoda.',
    ],
  },
  outro2: {
    eyebrow: 'A II. fejezet vége', flag: 'story_outro2', after: ['II. fejezet vége', 'Az Útpont megnyílt a Bukott Főváros felé – Vaelen vár a táborban'],
    title: 'A Hadúr utolsó szava',
    button: 'Tovább',
    pages: [
      'Vorgath térdre rogy, páncélja repedéseiben kihuny a vörös izzás. „Azt hiszed… győztél? A Főváros már az Övé. A trónon… az Űr ül.”',
      'A láp fölött először szakad fel a köd. Vaelen a horgonyok romjai közül néz észak felé, ahol a királyság szívében a Bukott Főváros fekete tornyai merednek.',
      'Itt ér véget a II. fejezet. Az Útpont már a Fővárosba is elvisz – de előbb erősödj meg: ami ott vár, az se nem hírnök, se nem hadúr.',
    ],
  },
  intro3: {
    eyebrow: 'III. fejezet', flag: 'story_intro3',
    title: 'A Bukott Főváros',
    button: 'Belépés a városba',
    pages: [
      'Az Útpont a királyság szívében tesz le – vagy abban, ami maradt belőle. Ledőlt oszlopok, kormos szobrok, néma harangtornyok: ez volt egykor a Főváros.',
      'A trónterem fölött beszakadt az ég. A hasadékból fekete fény csorog a tetőkre, és az utcákon olyan lények járnak, amelyeknek ezen a világon nincs nevük.',
      "A túlélők a déli fal udvarában húzták meg magukat. Aldrik, Míra, Alamahn és Vaelen veled tartott. Innen már csak egy út vezet: fel a Királyi Sétányon, az Űr Ura, Xar'Thul elé.",
    ],
  },
  epilogue: {
    eyebrow: 'Epilógus', flag: 'story_epilogue', epilogue: true, after: ['A játék vége – és egy új kezdet', 'A tábor szélén megnyíltak a Dimenzió-hasadékok'],
    title: 'Az Ezüstláng örököse',
    button: 'Vissza a világba',
    cards: [
      { title: 'Az Űr csendje', sigil: 'void' },
      { title: 'Akik megmaradtak', sigil: 'flame' },
      { title: 'A rend újjászületik', sigil: 'hands' },
      { title: 'A te történeted', sigil: 'star' },
    ],
    pages: [
      "Xar'Thul nem ordít, amikor elbukik. Csak megszűnik – ahogy a rossz álom, amikor felébred az ember. A trónterem fölött összeforr az ég, és ezer év óta először hullik tiszta eső a Fővárosra.",
      'Aldrik a tábor kapujában vár, és nem szól, csak megölel. Míra lényei körétek gyűlnek. Alamahn kalapácsa másnap reggel már cseng: a városnak új kapu kell. Vaelen a romok közül néz észak felé – aztán elmosolyodik, életében talán először.',
      'A rendnek két varázslója maradt, és egy kódexe. Kezdetnek elég. A menekültek gyerekei között akad egy kislány, aki négy kézzel nyúl a tűz felé – és nem égeti meg magát.',
      'A hasadékok nem tűntek el mind; a világ szövete lassan gyógyul. De amíg az Ezüstláng ég, lesz, aki őrizze. Ez volt a te történeted, négykezű varázsló.',
    ],
  },
};
