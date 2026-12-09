// Story texts (Hungarian): prologue and the end of Chapter I.
export const STORY = {
  intro: {
    eyebrow: 'Prológus', flag: 'introSeen',
    title: 'Az égi jel',
    button: 'Indulás a táborba',
    pages: [
      'Azon az éjszakán, amikor megszülettél, kettéhasadt az égbolt. Vörös és ibolyaszín fény zuhant a pásztorkunyhó fölé, és Aldrik, aki sajátjaként nevelt fel, tudta: az égi jel téged választott.',
      'Te vagy az Ezüstláng Rendjének utolsó élő leszármazottja – legalábbis így tanultad. A rend varázslói négy kézzel szőtték a mágiát, míg a sötétség egyetlen éjszaka alatt el nem nyelte őket.',
      'Azóta démonok járják a királyságot. A falvak kiégtek, a holtak nem pihennek, és a Kies Pusztán valami repedéseket tép a világ szövetébe.',
      'A Menedéktábor tüze még ég, és Aldrik vár rád. Indulj, kiválasztott: a sötétség ura nem fog magától megállni.',
    ],
  },
  outro: {
    eyebrow: 'Az I. fejezet vége', flag: 'outroSeen', after: ['I. fejezet vége', 'Az Útpont felizzott a Menedéktáborban – a II. fejezet az Árnyéklápon vár'],
    title: 'Az I. fejezet vége',
    button: 'Tovább a pusztán',
    pages: [
      'Malakor teste hamuvá omlik, de a hangja még ott visszhangzik a kőkör fölött: „Bolond halandó… én csak a hírnök voltam. Az Uram túl van a ti egeteken – és már figyel téged.”',
      'A repedések elcsendesednek, de nem tűnnek el. Valahol a dimenziókon túl egy akarat feléd fordul. És valahol ezen a világon egy másik varázsló ugyanazt a pecsétet kereste, amit te.',
      'Vége az I. fejezetnek. A tábor szélén felizzott az ősi Útpont: térj vissza Aldrikhoz, és amikor készen állsz, lépj a kőre – az út az Árnyéklápon folytatódik.',
    ],
  },
  intro2: {
    eyebrow: 'II. fejezet', flag: 'story_intro2',
    title: 'Az Árnyékláp',
    button: 'Belépés a táborba',
    pages: [
      'Az Útpont fénye kihuny mögötted, és nehéz, hideg köd telepszik a válladra. Fekete víz, holt fák, a távolban egy ledőlt bástya körvonala: ez az Árnyékláp.',
      'Itt állt egykor az Ezüstláng Rendjének utolsó erődje. A falakat nem ostrom döntötte le – belülről repedtek szét, amikor a másik világ árnyéka átszivárgott rajtuk.',
      'Vigyázz, hová lépsz: az elátkozott víz lehúzza a lábad, és ami benne él, éhes. Valahol a ködben azonban egy másik négykezű varázsló jár. Ideje megtudni, ki ő.',
    ],
  },
  outro2: {
    eyebrow: 'A II. fejezet vége', flag: 'story_outro2', after: ['II. fejezet vége', 'Az Útpont megnyílt a Bukott Főváros felé – Vaelen vár a táborban'],
    title: 'A Hadúr utolsó szava',
    button: 'Tovább',
    pages: [
      'Vorgath térdre rogy, páncélja repedéseiből kialszik a vörös izzás. „Azt hiszed… győztél? A Főváros már az Övé. A trónon… az Űr ül.”',
      'A láp fölött először szakad fel a köd. Vaelen a horgonyok romjai közül néz észak felé, ahol a királyság szíve, a Bukott Főváros fekete tornyai állnak.',
      'Vége a II. fejezetnek. Az Útpont már a Fővárosba is elvisz – de előbb erősödj meg: ami ott vár, az nem hírnök és nem hadúr.',
    ],
  },
  intro3: {
    eyebrow: 'III. fejezet', flag: 'story_intro3',
    title: 'A Bukott Főváros',
    button: 'Belépés a városba',
    pages: [
      'Az Útpont a királyság szívében tesz le – vagy abban, ami maradt belőle. Ledőlt oszlopok, kormos szobrok, néma harangtornyok: ez volt egykor a Főváros.',
      'A trónterem fölött beszakadt az ég. A hasadékból fekete fény csorog a tetőkre, és az utcákon olyan lények járnak, amelyeknek ebben a világban nincs nevük.',
      "A túlélők a déli fal udvarában húzták meg magukat. Aldrik, Míra, Alamahn és Vaelen veled tartottak. Innen már csak egy út vezet: fel a Királyi Sétányon, az Űr Ura, Xar'Thul elé.",
    ],
  },
  epilogue: {
    eyebrow: 'Epilógus', flag: 'story_epilogue', epilogue: true, after: ['A játék vége – és egy új kezdet', 'A tábor szélén megnyíltak a Dimenzió-hasadékok'],
    title: 'Az Ezüstláng örököse',
    button: 'Vissza a világba',
    cards: [
      { title: 'Az űr csendje', sigil: 'void' },
      { title: 'Akik megmaradtak', sigil: 'flame' },
      { title: 'A rend újjászületik', sigil: 'hands' },
      { title: 'A te történeted', sigil: 'star' },
    ],
    pages: [
      "Xar'Thul nem ordít, amikor elbukik. Egyszerűen megszűnik – mint amikor egy rossz álomból felébred az ember. A trónterem fölött összeforr az ég, és ezer év óta először hullik tiszta eső a Fővárosra.",
      'Aldrik a tábor kapujában vár, és nem szól semmit, csak megölel. Míra lényei körétek gyűlnek. Alamahn kalapácsa másnap reggel már cseng: a városnak új kapu kell. Vaelen a romok közül néz észak felé – aztán elmosolyodik, életében talán először.',
      'A rendnek két varázslója maradt, és egy kódexe. Elég egy kezdethez. A menekültek gyerekei között akad egy kislány, aki négy kézzel nyúl a tűz felé – és nem égeti meg magát.',
      'A hasadékok nem tűntek el mind; a világ szövete lassan gyógyul. De amíg az Ezüstláng ég, lesz, aki őrizze. Ez volt a te történeted, négykezű varázsló.',
    ],
  },
};
