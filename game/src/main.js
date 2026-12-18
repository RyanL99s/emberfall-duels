// Emberfall Duels — an original card battler.
// You are the Ember Keeper. Across the table sits Morvain, the Ashen Herald.
// Spend energy to summon creatures and cast spells, order your creatures to
// attack, and bring Morvain from 30 life to 0 before he does the same to you.
// Everything is seeded: ?seed=ember-1 always deals the same duel, and
// ?shot=title|play|win|loss stages the exact frames the screenshots show.

const params = new URLSearchParams(location.search);
const SEED = params.get('seed') || 'ember-1';
const SHOT = params.get('shot') || '';

// ---------- seeded randomness (mulberry32 over a string hash) ----------
function hashSeed(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
let rngState = hashSeed(SEED);
function rand() {
  rngState = (rngState + 0x6D2B79F5) >>> 0;
  let t = rngState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---------- the card pool (all names, art and text are original) ----------
// kind: 'creature' | 'spell'. kw: 'guard' (must be attacked first),
// 'swift' (can attack the turn it is summoned), 'ember' (deals 1 to the
// enemy hero when it dies). Spells: dmg / heal / draw / all (damage all foes).
const POOL = [
  { id: 'sprite',   name: 'Cinder Sprite',   art: '🔥', cost: 1, kind: 'creature', atk: 2, hp: 1, kw: 'swift',  text: 'Swift. A spark with somewhere to be.' },
  { id: 'squire',   name: 'Lantern Squire',  art: '🏮', cost: 1, kind: 'creature', atk: 1, hp: 3, text: 'Keeps the light. Keeps the line.' },
  { id: 'fox',      name: 'Ember Fox',       art: '🦊', cost: 2, kind: 'creature', atk: 3, hp: 2, text: 'Nine tails, all of them smouldering.' },
  { id: 'turtle',   name: 'Basalt Turtle',   art: '🐢', cost: 2, kind: 'creature', atk: 1, hp: 5, kw: 'guard', text: 'Guard. The mountain, in miniature.' },
  { id: 'owl',      name: 'Duskwing Owl',    art: '🦉', cost: 3, kind: 'creature', atk: 3, hp: 3, text: 'It has seen the end of many duels.' },
  { id: 'golem',    name: 'Kiln Golem',      art: '🗿', cost: 3, kind: 'creature', atk: 2, hp: 6, kw: 'guard', text: 'Guard. Fired at a thousand degrees.' },
  { id: 'wolf',     name: 'Ashfang Wolf',    art: '🐺', cost: 3, kind: 'creature', atk: 4, hp: 3, kw: 'ember', text: 'Ember: when it dies, deal 1 to the enemy hero.' },
  { id: 'knight',   name: 'Pyre Knight',     art: '♞', cost: 4, kind: 'creature', atk: 4, hp: 5, text: 'Her oath is written in charcoal.' },
  { id: 'serpent',  name: 'Magma Serpent',   art: '🐍', cost: 4, kind: 'creature', atk: 5, hp: 4, kw: 'ember', rare: true, text: 'Ember: when it dies, deal 1 to the enemy hero.' },
  { id: 'stag',     name: 'Cinder Stag',     art: '🦌', cost: 5, kind: 'creature', atk: 5, hp: 6, text: 'Antlers like a burning orchard.' },
  { id: 'phoenix',  name: 'First Phoenix',   art: '🕊️', cost: 6, kind: 'creature', atk: 6, hp: 6, kw: 'swift', rare: true, text: 'Swift. Death is a door it has used before.' },
  { id: 'dragon',   name: 'Emberfall Dragon', art: '🐉', cost: 8, kind: 'creature', atk: 8, hp: 8, legend: true, text: 'The sky remembers her name.' },
  { id: 'spark',    name: 'Spark Bolt',      art: '⚡', cost: 1, kind: 'spell', dmg: 2, text: 'Deal 2 damage to any target.' },
  { id: 'flame',    name: 'Flame Lash',      art: '☄️', cost: 3, kind: 'spell', dmg: 4, text: 'Deal 4 damage to any target.' },
  { id: 'mend',     name: 'Warmth Renewed',  art: '🌿', cost: 2, kind: 'spell', heal: 5, text: 'Restore 5 life to your hero.' },
  { id: 'omen',     name: 'Read the Omens',  art: '🔮', cost: 2, kind: 'spell', draw: 2, text: 'Draw 2 cards.' },
  { id: 'rain',     name: 'Rain of Embers',  art: '🌋', cost: 5, kind: 'spell', all: 3, rare: true, text: 'Deal 3 damage to all enemy creatures.' },
];
const byId = Object.fromEntries(POOL.map(c => [c.id, c]));
// Each duelist brings the same 24-card deck; the shuffle decides the story.
const DECKLIST = ['sprite','sprite','squire','fox','fox','turtle','turtle',
  'owl','owl','golem','wolf','wolf','knight','knight','serpent','stag','phoenix',
  'dragon','spark','spark','flame','mend','omen','rain'];

let uid = 1;
function makeCard(id) {
  const base = byId[id];
  return { ...base, uid: uid++, curHp: base.hp, ready: false, attacked: false };
}
function makeDeck() { return shuffle(DECKLIST.map(makeCard)); }

// ---------- game state ----------
const S = {
  phase: 'title',           // title | play | win | loss
  turn: 1, active: 'you',   // whose turn
  you: null, foe: null,
  selected: null,           // {zone:'hand'|'board', uid} awaiting a target
  log: '', banner: '',
};
function makeHero(name, title, face) {
  return { name, title, face, hp: 30, maxHp: 30, energy: 0, maxEnergy: 0,
           deck: makeDeck(), hand: [], board: [], fatigue: 0 };
}
function draw(hero, n) {
  for (let i = 0; i < n; i++) {
    if (hero.deck.length === 0) {
      hero.fatigue += 1;
      hero.hp -= hero.fatigue;
      say(`${hero.name} draws from an empty deck — fatigue ${hero.fatigue}!`);
    } else if (hero.hand.length < 8) {
      hero.hand.push(hero.deck.pop());
    }
  }
}
function say(msg) { S.log = msg; }

function newGame() {
  rngState = hashSeed(SEED);
  uid = 1;
  S.you = makeHero('You', 'the Ember Keeper', '🧙');
  S.foe = makeHero('Morvain', 'the Ashen Herald', '💀');
  S.turn = 1; S.active = 'you'; S.selected = null; S.phase = 'play';
  draw(S.you, 4); draw(S.foe, 4);
  startTurn(S.you, true);
  S.banner = 'Your turn — play a card, then attack';
  say('Morvain shuffles a deck of ash. The duel begins.');
  render();
}
function startTurn(hero, first = false) {
  hero.maxEnergy = Math.min(10, hero.maxEnergy + 1);
  hero.energy = hero.maxEnergy;
  for (const c of hero.board) { c.ready = true; c.attacked = false; }
  if (!first) draw(hero, 1);
}
function checkEnd() {
  if (S.foe.hp <= 0 && S.phase === 'play') { S.phase = 'win'; }
  else if (S.you.hp <= 0 && S.phase === 'play') { S.phase = 'loss'; }
  if (S.phase !== 'play') render();
  return S.phase !== 'play';
}

// ---------- playing cards ----------
function guardsOf(hero) { return hero.board.filter(c => c.kw === 'guard'); }
function playFromHand(hero, card, target) {
  hero.energy -= card.cost;
  hero.hand = hero.hand.filter(c => c.uid !== card.uid);
  const other = hero === S.you ? S.foe : S.you;
  if (card.kind === 'creature') {
    card.ready = card.kw === 'swift';
    card.attacked = false;
    hero.board.push(card);
    say(`${hero.name} summons ${card.name} (${card.atk}/${card.hp}).`);
  } else if (card.dmg) {
    damageTarget(other, target, card.dmg);
    say(`${hero.name} casts ${card.name} for ${card.dmg}.`);
  } else if (card.heal) {
    hero.hp = Math.min(hero.maxHp, hero.hp + card.heal);
    say(`${hero.name} casts ${card.name} and recovers ${card.heal} life.`);
  } else if (card.draw) {
    draw(hero, card.draw);
    say(`${hero.name} casts ${card.name} and draws ${card.draw}.`);
  } else if (card.all) {
    for (const c of [...other.board]) damageCreature(other, c, card.all);
    say(`${hero.name} calls a ${card.name} — ${card.all} to every enemy creature.`);
  }
  sweepDead();
}
function damageTarget(owner, target, amount) {
  if (target === 'hero') { owner.hp -= amount; floatDmg(owner === S.you ? '#you-hero' : '#foe-hero', amount); }
  else damageCreature(owner, target, amount);
}
function damageCreature(owner, card, amount) {
  card.curHp -= amount;
  floatDmg(`[data-uid="${card.uid}"]`, amount);
}
function sweepDead() {
  for (const hero of [S.you, S.foe]) {
    const dead = hero.board.filter(c => c.curHp <= 0);
    hero.board = hero.board.filter(c => c.curHp > 0);
    for (const c of dead) {
      say(`${c.name} crumbles to ash.`);
      if (c.kw === 'ember') {
        const other = hero === S.you ? S.foe : S.you;
        other.hp -= 1;
        say(`${c.name}'s ember bites ${other.name} for 1.`);
      }
    }
  }
}
function attack(hero, attacker, target) {
  const other = hero === S.you ? S.foe : S.you;
  attacker.attacked = true; attacker.ready = false;
  if (target === 'hero') {
    other.hp -= attacker.atk;
    floatDmg(other === S.you ? '#you-hero' : '#foe-hero', attacker.atk);
    say(`${attacker.name} strikes ${other.name} for ${attacker.atk}!`);
  } else {
    damageCreature(other, target, attacker.atk);
    damageCreature(hero, attacker, target.atk);
    say(`${attacker.name} trades blows with ${target.name}.`);
  }
  sweepDead();
}

// ---------- Morvain, the AI ----------
function aiTurn() {
  const foe = S.foe, you = S.you;
  startTurn(foe);
  render();
  // Play the most expensive affordable cards first; spells aim at the
  // biggest threat, or at your face when you are close to falling.
  let guard = 0;
  while (guard++ < 12) {
    const playable = foe.hand.filter(c => c.cost <= foe.energy &&
      (c.kind !== 'creature' || foe.board.length < 5))
      .sort((a, b) => b.cost - a.cost);
    if (!playable.length) break;
    const card = playable[0];
    if (card.dmg) {
      const threats = [...you.board].sort((a, b) => b.atk - a.atk);
      const target = (you.hp <= card.dmg || !threats.length) ? 'hero'
        : (threats[0].curHp <= card.dmg ? threats[0] : 'hero');
      playFromHand(foe, card, target);
    } else {
      playFromHand(foe, card, null);
    }
    if (checkEnd()) return;
  }
  // Attack: clear guards first, trade up when it kills, else go for the hero.
  for (const c of [...foe.board]) {
    if (!c.ready || c.attacked || c.curHp <= 0) continue;
    const guards = guardsOf(you);
    let target = 'hero';
    if (guards.length) target = guards.sort((a, b) => a.curHp - b.curHp)[0];
    else {
      const killable = you.board.filter(t => t.curHp <= c.atk && t.atk >= 3)
        .sort((a, b) => b.atk - a.atk)[0];
      if (killable && you.hp > c.atk) target = killable;
    }
    attack(foe, c, target);
    if (checkEnd()) return;
  }
  S.turn += 1;
  S.active = 'you';
  startTurn(you);
  S.banner = 'Your turn';
  say('Morvain ends his turn. The embers are yours.');
  render();
}
function endYourTurn() {
  if (S.phase !== 'play' || S.active !== 'you') return;
  S.selected = null;
  S.active = 'foe';
  S.banner = 'Morvain is thinking…';
  render();
  setTimeout(() => { if (S.phase === 'play') aiTurn(); }, SHOT ? 0 : 650);
}

// ---------- rendering ----------
const table = document.getElementById('table');
const veil = document.getElementById('veil');
const status = document.getElementById('status');
const esc = s => s.replace(/[&<>"]/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch]));

function floatDmg(selector, amount) {
  if (SHOT) return;
  const el = document.querySelector(selector);
  if (!el) return;
  const r = el.getBoundingClientRect();
  const d = document.createElement('div');
  d.className = 'floatdmg'; d.textContent = '-' + amount;
  d.style.left = (r.left + r.width / 2 - 16) + 'px';
  d.style.top = (r.top + 6) + 'px';
  document.body.appendChild(d);
  el.classList.add('shake');
  setTimeout(() => { d.remove(); el.classList.remove('shake'); }, 1000);
}

function cardHtml(card, zone, owner) {
  const sel = S.selected && S.selected.uid === card.uid && S.selected.zone === zone;
  const classes = ['card'];
  if (card.kind === 'spell') classes.push('spell');
  if (card.rare) classes.push('rare');
  if (card.legend) classes.push('legend');
  if (sel) classes.push('selected');
  if (zone === 'hand' && owner === S.you && card.cost > S.you.energy) classes.push('unaffordable');
  if (zone === 'board') {
    if (owner === S.you && card.ready && !card.attacked && S.active === 'you') classes.push('ready');
    else if (!card.ready && owner === S.you) classes.push('sleeping');
    if (owner === S.foe && S.selected) classes.push('targetable');
  }
  const kw = card.kw ? `<div class="kw">◆ ${card.kw}</div>` : '';
  const stats = card.kind === 'creature'
    ? `<div class="stats"><div class="atk">${card.atk}</div>
       <div class="life ${card.curHp < card.hp ? 'hurt' : ''}">${card.curHp}</div></div>` : '';
  return `<div class="${classes.join(' ')}" data-zone="${zone}" data-owner="${owner === S.you ? 'you' : 'foe'}"
    data-uid="${card.uid}" role="button" tabindex="0"
    aria-label="${esc(card.name)}, cost ${card.cost}${card.kind === 'creature' ? `, ${card.atk} attack, ${card.curHp} health` : ''}. ${esc(card.text)}">
    <div class="cost">${card.cost}</div>
    <div class="art">${card.art}</div>
    <div class="cname">${esc(card.name)}</div>
    ${zone === 'board' ? kw : `<div class="ctext">${esc(card.text)}</div>`}
    ${stats}</div>`;
}
function heroHtml(hero, id, isFoe) {
  const targetable = S.selected && isFoe ? ' targetable' : '';
  const crystals = Array.from({ length: 10 }, (_, i) =>
    `<span class="crystal ${i < hero.energy ? 'on' : ''}"></span>`).join('');
  return `<div class="hero ${isFoe ? 'foe' : ''}${targetable}" id="${id}" data-hero="${isFoe ? 'foe' : 'you'}">
      <div class="portrait">${hero.face}</div>
      <div><div class="name">${esc(hero.name)}</div><div class="title">${esc(hero.title)}</div></div>
      <div class="hp ${hero.hp <= 8 ? 'low' : ''}" title="Life">${hero.hp}</div>
    </div>
    <div class="deckinfo">Deck <b>${hero.deck.length}</b><br>Hand <b>${hero.hand.length}</b></div>
    <div><div class="crystals">${crystals}</div>
    <div class="energy-label" style="text-align:center">${hero.energy} / ${hero.maxEnergy} energy</div></div>`;
}
function boardHtml(hero, owner) {
  const cards = hero.board.map(c => cardHtml(c, 'board', owner)).join('');
  const slots = Array.from({ length: Math.max(0, 5 - hero.board.length) },
    () => '<div class="slot">✦</div>').join('');
  return `<div class="row board">${cards}${slots}</div>`;
}
function render() {
  if (!S.you) { renderVeil(); return; }
  const foeBacks = S.foe.hand.map(() =>
    '<div class="card back"><div class="sigil">☠</div></div>').join('');
  table.innerHTML = `
    <div class="row foehand">${foeBacks}</div>
    <div class="row">${heroHtml(S.foe, 'foe-hero', true)}</div>
    ${boardHtml(S.foe, S.foe)}
    <div class="row midbar">
      <div class="turnbadge">Turn <b>${S.turn}</b> · ${S.active === 'you' ? 'your move' : 'Morvain moves'}</div>
      <div><div id="banner">${esc(S.banner)}</div><div id="log">${esc(S.log)}</div></div>
      <button id="endturn" ${S.active !== 'you' || S.phase !== 'play' ? 'disabled' : ''}>End Turn ⏭</button>
    </div>
    ${boardHtml(S.you, S.you)}
    <div class="row">${heroHtml(S.you, 'you-hero', false)}</div>
    <div class="row hand">${S.you.hand.map(c => cardHtml(c, 'hand', S.you)).join('') ||
      '<div class="deckinfo">Your hand is empty — end the turn to draw.</div>'}</div>`;
  document.getElementById('endturn').addEventListener('click', endYourTurn);
  status.textContent = `${S.banner}. ${S.log} You ${S.you.hp} life, Morvain ${S.foe.hp} life.`;
  renderVeil();
}
function fanHtml() {
  const picks = ['dragon', 'phoenix', 'fox', 'knight', 'serpent'];
  return '<div class="fan">' + picks.map((id, i) => {
    const c = byId[id];
    const rot = (i - 2) * 9;
    return `<div class="mini card ${c.legend ? 'legend' : c.rare ? 'rare' : ''}"
      style="transform: rotate(${rot}deg) translateY(${Math.abs(i - 2) * 10}px)">
      <div class="cost">${c.cost}</div><div class="art">${c.art}</div>
      <div class="cname">${esc(c.name)}</div><div class="ctext">${esc(c.text)}</div>
      <div class="stats"><div class="atk">${c.atk}</div><div class="life">${c.hp}</div></div></div>`;
  }).join('') + '</div>';
}
function renderVeil() {
  if (S.phase === 'play') { veil.classList.add('hidden'); veil.innerHTML = ''; return; }
  veil.classList.remove('hidden');
  if (S.phase === 'title') {
    veil.innerHTML = `
      <h1>Emberfall Duels</h1>
      <div class="sub">— a card game of sparks and stone —</div>
      ${fanHtml()}
      <div class="rules">You are the <b>Ember Keeper</b>. Across the table, <b>Morvain, the Ashen Herald</b>,
      waits with 30 life and a deck of ash. Spend <b>energy</b> to summon creatures and cast spells,
      order your creatures to <b>attack</b>, mind the <b>Guard</b> creatures that must be fought first —
      and bring Morvain to <b>0 life</b> before he does the same to you.</div>
      <button class="bigbtn" id="start">Begin the Duel</button>
      <div class="keys">Mouse: click a card, then its target · Keys: 1–8 select · Enter play · E end turn · Esc cancel</div>`;
  } else {
    const won = S.phase === 'win';
    veil.innerHTML = `
      <h1>${won ? 'Victory!' : 'Defeat'}</h1>
      <div class="sub">${won
        ? 'Morvain crumbles into ash. The embers are yours to keep.'
        : 'The ash closes over the table. Morvain bows, almost kindly.'}</div>
      ${fanHtml()}
      <div class="rules">Final life — <b>You ${Math.max(0, S.you.hp)}</b> · <b>Morvain ${Math.max(0, S.foe.hp)}</b>
      · decided on turn <b>${S.turn}</b> · seed <b>${esc(SEED)}</b></div>
      <button class="bigbtn" id="start">${won ? 'Duel Again' : 'Try Again'}</button>
      <div class="keys">Same seed, same shuffle — outplay the ash this time.</div>`;
  }
  document.getElementById('start').addEventListener('click', newGame);
}

// ---------- input: mouse and keyboard ----------
function findCard(owner, zone, uidNum) {
  return owner[zone].find(c => c.uid === uidNum);
}
function clickCard(zone, ownerKey, uidNum) {
  if (S.phase !== 'play' || S.active !== 'you') return;
  const owner = ownerKey === 'you' ? S.you : S.foe;
  const card = findCard(owner, zone, uidNum);
  if (!card) return;

  // A target is being chosen for the selected card.
  if (S.selected && ownerKey === 'foe') {
    const sel = findCard(S.you, S.selected.zone, S.selected.uid);
    if (S.selected.zone === 'board') {
      const guards = guardsOf(S.foe);
      if (guards.length && card.kw !== 'guard') { say('A Guard creature blocks the way — fight it first!'); render(); return; }
      attack(S.you, sel, card);
    } else {
      playFromHand(S.you, sel, card);
    }
    S.selected = null;
    if (!checkEnd()) render();
    return;
  }
  if (ownerKey !== 'you') return;
  if (zone === 'hand') {
    if (card.cost > S.you.energy) { say(`Not enough energy for ${card.name} (needs ${card.cost}).`); render(); return; }
    if (card.kind === 'creature') {
      if (S.you.board.length >= 5) { say('Your side of the table is full (5 creatures).'); render(); return; }
      playFromHand(S.you, card, null);
      S.selected = null;
      if (!checkEnd()) render();
    } else if (card.dmg) {
      S.selected = { zone: 'hand', uid: card.uid };
      S.banner = `Choose a target for ${card.name}`;
      render();
    } else {
      playFromHand(S.you, card, null);
      S.selected = null;
      if (!checkEnd()) render();
    }
  } else if (zone === 'board') {
    if (!card.ready || card.attacked) {
      say(card.attacked ? `${card.name} has already attacked.` : `${card.name} is still gathering itself — it can attack next turn.`);
      render(); return;
    }
    S.selected = { zone: 'board', uid: card.uid };
    S.banner = `${card.name} — choose who to attack`;
    render();
  }
}
function clickHero(ownerKey) {
  if (S.phase !== 'play' || S.active !== 'you' || !S.selected) return;
  if (ownerKey !== 'foe') return;
  const sel = findCard(S.you, S.selected.zone, S.selected.uid);
  if (S.selected.zone === 'board') {
    if (guardsOf(S.foe).length) { say('A Guard creature blocks the way — fight it first!'); render(); return; }
    attack(S.you, sel, 'hero');
  } else {
    playFromHand(S.you, sel, 'hero');
  }
  S.selected = null;
  S.banner = 'Your turn';
  if (!checkEnd()) render();
}
table.addEventListener('click', e => {
  const cardEl = e.target.closest('.card[data-uid]');
  if (cardEl) { clickCard(cardEl.dataset.zone, cardEl.dataset.owner, Number(cardEl.dataset.uid)); return; }
  const heroEl = e.target.closest('[data-hero]');
  if (heroEl) clickHero(heroEl.dataset.hero);
});
document.addEventListener('keydown', e => {
  if (S.phase !== 'play') {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); newGame(); }
    return;
  }
  if (e.key === 'Escape') { S.selected = null; S.banner = 'Your turn'; render(); }
  else if (e.key.toLowerCase() === 'e') endYourTurn();
  else if (/^[1-8]$/.test(e.key)) {
    const card = S.you.hand[Number(e.key) - 1];
    if (card) clickCard('hand', 'you', card.uid);
  } else if (e.key === 'Enter' && S.selected) {
    clickHero('foe');
  }
});

// ---------- staged frames for screenshots (?shot=…&seed=…) ----------
function stageShot(kind) {
  newGame();
  const put = (hero, id, hurt = 0, ready = true) => {
    const c = makeCard(id);
    c.curHp = c.hp - hurt; c.ready = ready;
    hero.board.push(c); return c;
  };
  if (kind === 'title') { S.phase = 'title'; render(); return; }
  // A mid-duel table: both boards populated, life totals spent, hands live.
  S.you.board = []; S.foe.board = [];
  put(S.foe, 'golem', 2); put(S.foe, 'wolf'); put(S.foe, 'owl', 1);
  put(S.you, 'knight', 1); put(S.you, 'fox'); put(S.you, 'turtle', 0, false);
  S.you.hp = 22; S.foe.hp = 17;
  S.turn = 6; S.you.maxEnergy = 6; S.you.energy = 4;
  S.foe.maxEnergy = 6; S.foe.energy = 0;
  S.you.hand = ['phoenix', 'flame', 'sprite', 'omen'].map(makeCard);
  S.foe.hand = S.foe.hand.slice(0, 3);
  S.banner = 'Your turn — the Pyre Knight stands ready';
  say('Morvain\'s Kiln Golem guards the way. Your move, Ember Keeper.');
  if (kind === 'win') {
    S.foe.hp = 0; S.you.hp = 14; S.phase = 'win';
  } else if (kind === 'loss') {
    S.you.hp = 0; S.foe.hp = 9; S.phase = 'loss';
  }
  render();
}
if (SHOT) stageShot(SHOT);
else render();
