// Camp NPCs: procedural portraits-in-the-world, quest markers and dialogue trees.
import { G } from '../engine/state.js';
import { TAU } from '../engine/utils.js';
import { drawGlow } from '../engine/particles.js';
import { QUESTS, QUEST_ORDER, qState, questObjectives, acceptQuest, turnInQuest, rewardLines, npcMarker } from '../quests/quests.js';
import { PET_MIN_LEVEL } from '../pet/pet.js';

export const NPCS = {
  aldrik: {
    name: 'Aldrik', title: 'a Nevelőatya', color: '#e3c27a',
    greet: ['A tűz mellett mindig van helyed, gyermekem. Miben segíthetek?'],
    lore: [
      { label: 'Mesélj az Ezüstláng Rendjéről', text: [
        'A rend varázslói négy karral születtek – két kéz a tűznek, kettő a viharnak. Ők őrizték a világok közti átjárókat.',
        'Egyetlen éjszaka alatt vesztek oda. Csak téged találtalak meg a hamuban, az égi jel fénye alatt. Legalábbis… mindig így hittem.',
      ] },
      { label: 'Mi történt a királysággal?', text: [
        'Előbb a csillagok hunytak ki észak felől. Aztán jöttek a felderítők, a nyomukban a holtak, és a föld megrepedt a lábunk alatt.',
        'Ez a tábor az utolsó biztos hely a pusztán. A cölöpfalon belül nem esik bántódásod, és ha elbuksz, ide hozunk vissza.',
      ] },
    ],
  },
  mira: {
    name: 'Míra', title: 'a Bestiaőrző', color: '#8fe0a0',
    greet: ['Csitt… megijeszted a kicsiket. Á, te vagy az, kiválasztott. A lényeim már megérezték a közeledtedet.'],
    lore: [
      { label: 'Miféle lényeket őrzöl?', text: [
        'Hármat, akik túlélték a rend bukását. A Parázsfarkas lángot tép az ellenségbe, a Rúnabagoly messziről lő és a manádat táplálja, a Kőgólem pedig magára vonja a csapásokat.',
        'Egyszerre csak egy tart veled, de bármikor válthatsz köztük. Ha harcban elesik, negyed perc múlva visszatér hozzád.',
      ] },
    ],
  },
  kovacs: {
    name: 'Kovács Gábor', title: 'a tábor kovácsa', color: '#ffb070',
    greet: ['Hé, négykezű! Ha ital kell vagy eladnál valamit, jó helyen jársz. A vas türelmes, de a démon nem az.'],
    lore: [
      { label: 'Hogy kerültél a táborba?', text: [
        'A felperzselt faluban volt a műhelyem. Mire a harangot félreverték, már égett a tető.',
        'Aldrik fogadott be. Azóta itt kalapálok – már amikor van mivel.',
      ] },
    ],
  },
};

// ---------- dialogue ----------
// A node is { text: [paragraphs], rewards?: [lines], options: [{ label, cls?, run }] }.
// run() returns the next node, a menu id ('shop' | 'petshop') or null to close.

export function dialogFor(id) {
  const N = NPCS[id];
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
          options: [{ label: 'Elfogadom', run: () => { acceptQuest(q); return null; } }, { label: 'Még nem', cls: 'ghost', run: root }],
        }) });
      } else if (s === 'active') {
        options.push({ label: `${Q.name} (folyamatban)`, run: () => ({ text: [Q.summary, ...questObjectives(q).map((o) => `${o.ok ? '✔' : '•'} ${o.t}`)], options: [{ label: 'Vissza', run: root }] }) });
      }
    }
    if (id === 'mira') {
      options.push({ label: 'Varázsállatok', run: () => (G.player.level >= PET_MIN_LEVEL ? 'petshop' : {
        text: [`A lényeim még nem bíznak benned eléggé. Térj vissza, ha elérted a ${PET_MIN_LEVEL}. szintet – addig figyelni fognak.`, `(Jelenlegi szinted: ${G.player.level}.)`],
        options: [{ label: 'Vissza', run: root }],
      }) });
    }
    if (id === 'kovacs') options.push({ label: 'Kereskedés (italok, eladás)', run: () => 'shop' });
    for (const l of N.lore) options.push({ label: l.label, run: () => ({ text: l.text, options: [{ label: 'Vissza', run: root }] }) });
    options.push({ label: 'Viszlát', cls: 'ghost', run: () => null });
    let text = N.greet;
    if (id === 'aldrik' && qState('m4') === 'done') text = ['Az első fejezet véget ért, de a puszta még tele van veszéllyel. Járd be szabadon – a repedéseken túl úgyis ránk vár a folytatás.'];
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
