// Ember Spire rules: run map, turn-based combat, rewards, rest, shop and events.
// No drawing and no browser here: the caller feeds clicks / keys in logical
// 1280x720 coordinates and relationships are tested with the layout rects
// exported below, which the renderer also uses to paint the same boxes.
import { CARDS, CARD_BY_ID, ENEMIES, FIELD, MAP_COLS, MAP_ROWS, PLAYER, POTIONS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_MAP = 'map';
export const SCREEN_COMBAT = 'combat';
export const SCREEN_REWARD = 'reward';
export const SCREEN_REST = 'rest';
export const SCREEN_UPGRADE = 'upgrade';
export const SCREEN_SHOP = 'shop';
export const SCREEN_EVENT = 'event';
export const SCREEN_DECK = 'deck';
export const SCREEN_WIN = 'win';
export const SCREEN_LOSE = 'lose';

// ---- layout (shared with the renderer) ----
export const CARD_W = 162;
export const CARD_H = 222;
export const HAND_Y = 488;
export function handCardRect(i, n) {
  const gap = 10;
  const total = n * CARD_W + (n - 1) * gap;
  const x = (FIELD.width - total) / 2 + i * (CARD_W + gap);
  return { x, y: HAND_Y, w: CARD_W, h: CARD_H };
}
export function rewardCardRect(i) {
  const w = 190, h = 262, gap = 36;
  const total = 3 * w + 2 * gap;
  return { x: (FIELD.width - total) / 2 + i * (w + gap), y: 238, w, h };
}
export const LIST_PAGE = 10;
export function listRowRect(i) {
  return { x: 190, y: 150 + i * 47, w: 900, h: 41 };
}
export const BTN_NEXT = { x: 760, y: 640, w: 230, h: 46 };
export function enemyRect(i, n, boss) {
  if (boss) return { x: FIELD.width / 2 - 130, y: 146, w: 260, h: 212 };
  const w = 168, h = 210, gap = 40;
  const total = n * w + (n - 1) * gap;
  const x0 = 640 - total / 2 + 170;
  return { x: x0 + i * (w + gap), y: 150, w, h };
}
export const PLAYER_RECT = { x: 92, y: 168, w: 190, h: 212 };
export function nodeCenter(node) {
  const xs = [340, 640, 940];
  return { x: xs[node.col], y: 626 - node.row * 64 };
}
export const BTN = {
  endTurn: { x: 1088, y: 452, w: 168, h: 54 },
  potion: { x: 24, y: 452, w: 150, h: 54 },
  skipReward: { x: 540, y: 628, w: 200, h: 48 },
  restHeal: { x: 330, y: 430, w: 270, h: 86 },
  restUpgrade: { x: 680, y: 430, w: 270, h: 86 },
  leave: { x: 540, y: 628, w: 200, h: 48 },
  deckPile: { x: 24, y: 640, w: 120, h: 56 },
  discardPile: { x: 1136, y: 640, w: 120, h: 56 },
  titleStart: { x: 490, y: 548, w: 300, h: 64 },
  again: { x: 490, y: 548, w: 300, h: 64 },
  resume: { x: 490, y: 400, w: 300, h: 56 },
};
export function inRect(r, x, y) { return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; }
function shuffle(a, rnd) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

export function eff(cardInst) {
  const d = CARD_BY_ID[cardInst.id];
  if (!cardInst.up) return d;
  return { ...d, ...(d.up || {}) };
}
export function needsTarget(d) { return (d.type === 'attack' && !d.all) || !!d.poison || !!d.vuln; }

const EVENTS = [
  { title: 'The Sealed Armoury', body: 'A chest wedges a cracked door. Take what glitters, or pry the door for the gear beyond.', choices: [
    { label: 'Take 45 gold', go: (w) => { w.run.gold += 45; w.log('Found 45 gold.'); } },
    { label: 'Pry it open: -8 HP, upgrade-ready +35 gold', go: (w) => { w.run.hp = Math.max(1, w.run.hp - 8); w.run.gold += 35; w.log('Hurt prying the door. +35 gold.'); } }] },
  { title: 'Wandering Pyromancer', body: '"Warm your hands, climber. My flame mends flesh — for a price of blood."', choices: [
    { label: 'Accept mending: heal 18', go: (w) => { w.run.hp = Math.min(w.run.maxHp, w.run.hp + 18); w.log('Healed 18 HP.'); } },
    { label: 'Refuse politely: gain 25 gold', go: (w) => { w.run.gold += 25; w.log('He tips you 25 gold.'); } }] },
  { title: 'Shrine of Cinders', body: 'Embers spell out a bargain: a scar for strength.', choices: [
    { label: 'Scar yourself: -10 HP, gain a card', go: (w) => { w.run.hp = Math.max(1, w.run.hp - 10); const c = w.randomRewardCard(); w.run.deck.push({ id: c, up: false }); w.log(`Gained ${CARD_BY_ID[c].name}.`); } },
    { label: 'Leave an offering: -30 gold, heal 12', go: (w) => { if (w.run.gold >= 30) { w.run.gold -= 30; w.run.hp = Math.min(w.run.maxHp, w.run.hp + 12); w.log('Healed 12 HP.'); } else w.log('Not enough gold.'); } }] },
];

export function createWorld(rnd) {
  const state = {
    screen: SCREEN_TITLE, time: 0, runTime: 0, paused: false,
    run: null, combat: null, reward: null, shop: null, event: null,
    deckFrom: SCREEN_MAP, sfx: [], floaters: [], shake: 0, page: 0, shopRemoving: false, eventMsg: '',
    mouseX: -99, mouseY: -99, selectedCard: -1,
  };

  function log(msg) { state.combat?.log.unshift(msg); if (state.combat) state.combat.log = state.combat.log.slice(0, 4); }
  function sfx(name) { state.sfx.push(name); }
  function floater(x, y, text, color) { state.floaters.push({ x, y, text, color, t: 0 }); }
  function pick(arr) { return arr[Math.floor(rnd() * arr.length)]; }

  function genMap() {
    const nodes = [];
    for (let row = 0; row < MAP_ROWS; row++) {
      for (let col = 0; col < MAP_COLS; col++) {
        let type = 'battle';
        if (row === MAP_ROWS - 1) { if (col !== 1) continue; type = 'boss'; }
        else if (row === 0) type = 'battle';
        else if (row === MAP_ROWS - 2) type = 'rest';
        else { const r = rnd(); type = r < 0.45 ? 'battle' : r < 0.57 ? 'elite' : r < 0.70 ? 'rest' : r < 0.85 ? 'shop' : 'event'; }
        nodes.push({ id: `${row}-${col}`, row, col, type, visited: false, links: [] });
      }
    }
    if (!nodes.some((n) => n.row === 3 && n.type === 'elite')) {
      const cand = nodes.filter((n) => n.row === 3 && n.type === 'battle');
      if (cand.length) pick(cand).type = 'elite';
    }
    const byKey = Object.fromEntries(nodes.map((n) => [n.id, n]));
    for (const n of nodes) {
      if (n.row >= MAP_ROWS - 1) continue;
      for (let dc = -1; dc <= 1; dc++) {
        const t = byKey[`${n.row + 1}-${n.col + dc}`];
        if (t && !n.links.includes(t.id)) n.links.push(t.id);
      }
      if (n.links.length === 0 && byKey[`${n.row + 1}-1`]) n.links.push(`${n.row + 1}-1`);
    }
    return nodes;
  }

  function reset() {
    state.screen = SCREEN_TITLE; state.paused = false; state.combat = null;
    state.reward = null; state.shop = null; state.event = null; state.floaters = [];
    state.run = {
      hp: PLAYER.maxHp, maxHp: PLAYER.maxHp, gold: PLAYER.startGold,
      deck: [...Array(5)].map(() => ({ id: 'strike', up: false })),
      potion: null, map: genMap(), current: null, kills: 0, combatsWon: 0, elitesSlain: 0,
    };
    // 4 wards + 1 kindle completes the 10-card starter deck
    state.run.deck.push({ id: 'ward', up: false }, { id: 'ward', up: false }, { id: 'ward', up: false }, { id: 'ward', up: false }, { id: 'kindle', up: false });
    state.runTime = 0;
  }

  function reachable(node) {
    if (!state.run.current) return node.row === 0;
    const cur = state.run.map.find((n) => n.id === state.run.current);
    return cur && cur.links.includes(node.id);
  }

  function randomRewardCard() {
    const pool = CARDS.filter((c) => c.rarity !== 'starter');
    return pick(pool).id;
  }

  function makeEnemy(kindKey, row) {
    const def = ENEMIES[kindKey];
    const scale = def.boss ? 0 : row + (def.elite ? 6 : 0);
    const e = { kind: kindKey, name: def.name, sprite: def.sprite, def, maxHp: def.hp + scale, hp: def.hp + scale, block: 0, strength: 0, vuln: 0, weak: 0, poison: 0, intent: null, intentIdx: -1, hurt: 0, wob: rnd() * 6 };
    newIntent(e);
    return e;
  }
  function newIntent(e) {
    let idx = Math.floor(rnd() * e.def.moves.length);
    if (idx === e.intentIdx && e.def.moves.length > 1) idx = (idx + 1) % e.def.moves.length;
    e.intentIdx = idx; e.intent = e.def.moves[idx];
  }

  function startCombat(kind, node) {
    const row = node ? node.row : 0;
    let kinds;
    if (kind === 'boss') kinds = ['tyrant'];
    else if (kind === 'elite') kinds = [pick(['golem', 'knight'])];
    else {
      kinds = [pick(['imp', 'husk', 'wisp', 'imp'])];
      if (row >= 1 && rnd() < 0.75) kinds.push(pick(['imp', 'husk', 'wisp', 'acolyte']));
      if (row >= 4 && rnd() < 0.4) kinds.push(pick(['husk', 'wisp', 'acolyte']));
    }
    state.combat = {
      kind, nodeId: node?.id, enemies: kinds.map((k) => makeEnemy(k, row)),
      drawPile: shuffle(state.run.deck.map((c) => ({ ...c })), rnd), hand: [], discard: [],
      energy: PLAYER.energy, maxEnergy: PLAYER.energy, turn: 1, phase: 'player',
      pBlock: 0, pStrength: 0, pVuln: 0, pWeak: 0, pPoison: 0, targeting: -1, log: [], over: false,
      pHurt: 0,
    };
    state.screen = SCREEN_COMBAT;
    drawCards(PLAYER.handSize);
    log(`${kind === 'boss' ? 'VEXHAR rises!' : 'Battle start!'} Turn 1.`);
    sfx('start');
  }

  function drawCards(n) {
    const c = state.combat;
    for (let i = 0; i < n; i++) {
      if (c.drawPile.length === 0) {
        if (c.discard.length === 0) break;
        c.drawPile = shuffle(c.discard.splice(0), rnd); log('Reshuffled discard pile.');
      }
      c.hand.push(c.drawPile.pop());
    }
  }

  function aliveEnemies() { return state.combat.enemies.filter((e) => e.hp > 0); }

  function damageEnemy(e, base, hitsKind) {
    let dmg = base;
    if (hitsKind === 'attack') {
      dmg += state.combat.pStrength;
      if (state.combat.pWeak > 0) dmg = Math.max(1, Math.floor(dmg * 0.75));
    }
    if (e.vuln > 0) dmg = Math.floor(dmg * 1.5);
    const blocked = Math.min(e.block, dmg);
    e.block -= blocked; dmg -= blocked;
    e.hp -= dmg; e.hurt = 0.35;
    const r = enemyRect(state.combat.enemies.indexOf(e), state.combat.enemies.length, state.combat.kind === 'boss');
    const jx = (state.floaters.length * 37) % 56 - 28;
    floater(r.x + r.w / 2 + jx, r.y + 84, blocked > 0 && dmg === 0 ? `-${blocked} blocked` : `-${dmg}`, '#ffd166');
    if (e.hp <= 0 && !e.counted) { e.counted = true; state.run.kills++; log(`${e.name} defeated!`); sfx('die'); }
    return dmg;
  }

  function damagePlayer(base) {
    let dmg = base;
    if (state.combat.pVuln > 0) dmg = Math.floor(dmg * 1.5);
    const blocked = Math.min(state.combat.pBlock, dmg);
    state.combat.pBlock -= blocked; dmg -= blocked;
    state.run.hp -= dmg; state.combat.pHurt = 0.35;
    if (dmg > 0) { floater(PLAYER_RECT.x + 150, PLAYER_RECT.y + 150, `-${dmg}`, '#ff8a7a'); sfx('hurt'); }
    return dmg;
  }

  function playCard(handIdx, targetIdx = -1) {
    const c = state.combat;
    if (!c || c.phase !== 'player' || handIdx < 0 || handIdx >= c.hand.length) return false;
    const inst = c.hand[handIdx]; const d = eff(inst);
    if (c.energy < d.cost) return false;
    if (needsTarget(d)) {
      const enemies = aliveEnemies();
      if (targetIdx < 0 || targetIdx >= enemies.length) return false;
    }
    const target = (needsTarget(d) && targetIdx >= 0) ? aliveEnemies()[targetIdx] : null;
    c.energy -= d.cost;
    sfx('card');
    if (d.type === 'attack') {
      const hits = d.hits || 1;
      if (d.all) { for (const e of aliveEnemies()) for (let h = 0; h < hits; h++) damageEnemy(e, d.dmg, 'attack'); }
      else if (target) { for (let h = 0; h < hits; h++) damageEnemy(target, d.dmg, 'attack'); }
    }
    if (d.block) { c.pBlock += d.block; floater(PLAYER_RECT.x + 160, PLAYER_RECT.y + 120, `+${d.block} BLOCK`, '#7cc7ff'); }
    if (d.heal) { const h = Math.min(d.heal, state.run.maxHp - state.run.hp); state.run.hp += h; floater(PLAYER_RECT.x + 160, PLAYER_RECT.y + 150, `+${h} HP`, '#7ee081'); }
    if (d.energy) c.energy += d.energy;
    if (d.strength) { c.pStrength += d.strength; log(`+${d.strength} Strength.`); }
    if (d.poison && target) { target.poison += d.poison; log(`${target.name} poisoned (${d.poison}).`); }
    if (d.vuln && target) { target.vuln += d.vuln; log(`${target.name} Vulnerable (${d.vuln}).`); }
    if (d.weak && target) { target.weak += d.weak; log(`${target.name} Weak (${d.weak}).`); }
    sfx(d.type === 'attack' ? 'hit' : 'skill');
    c.hand.splice(handIdx, 1); c.discard.push(inst);
    c.targeting = -1; state.selectedCard = -1;
    if (d.draw) drawCards(d.draw);
    checkCombatEnd();
    return true;
  }

  function selectCard(handIdx) {
    const c = state.combat;
    if (!c || c.phase !== 'player' || handIdx >= c.hand.length) return;
    const d = eff(c.hand[handIdx]);
    if (c.energy < d.cost) { log('Not enough Energy.'); sfx('deny'); return; }
    if (needsTarget(d)) { c.targeting = handIdx; state.selectedCard = handIdx; sfx('select'); }
    else playCard(handIdx, -1);
  }

  function enemyPhase() {
    const c = state.combat; if (!c || c.phase !== 'player') return;
    c.targeting = -1;
    c.discard.push(...c.hand.splice(0));
    c.phase = 'enemy';
    for (const e of c.enemies) {
      if (e.hp <= 0) continue;
      if (e.poison > 0) {
        e.hp -= e.poison; e.poison--; e.hurt = 0.35;
        const r = enemyRect(c.enemies.indexOf(e), c.enemies.length, c.kind === 'boss');
        floater(r.x + r.w / 2, r.y + 56, `-${e.hp > 0 ? '' : ''}POISON`, '#9be15d');
        sfx('poison');
        if (e.hp <= 0 && !e.counted) { e.counted = true; state.run.kills++; log(`${e.name} succumbed to poison!`); }
      }
      if (e.hp <= 0) continue;
      e.block = 0; // enemy block expires at the start of its turn
      if (e.vuln > 0) e.vuln--;
      if (e.weak > 0) e.weak--;
      const m = e.intent;
      if (m.kind === 'attack') {
        let dmg = m.dmg + e.strength;
        if (e.weak > 0) dmg = Math.max(1, Math.floor(dmg * 0.75));
        const hits = m.hits || 1;
        for (let h = 0; h < hits; h++) { damagePlayer(dmg); if (state.run.hp <= 0) break; }
        log(`${e.name} hits for ${dmg}${hits > 1 ? ` x${hits}` : ''}.`);
      } else if (m.kind === 'block') { e.block += m.block; log(`${e.name} gains ${m.block} Block.`); }
      else if (m.kind === 'buff') { e.strength += m.strength || 0; e.block += m.block || 0; log(`${e.name} empowers itself.`); }
      else if (m.kind === 'debuff' && m.apply) {
        if (m.apply.vuln) c.pVuln += m.apply.vuln;
        if (m.apply.weak) c.pWeak += m.apply.weak;
        if (m.apply.poison) c.pPoison += m.apply.poison;
        log(`${e.name} curses you: ${m.label}.`);
      }
      sfx('enemy');
      if (state.run.hp <= 0) break;
    }
    if (!checkCombatEnd()) {
      for (const e of c.enemies) if (e.hp > 0) newIntent(e);
      playerTurnStart();
    }
  }

  function playerTurnStart() {
    const c = state.combat;
    if (state.run.hp <= 0) return;
    if (c.pPoison > 0) { state.run.hp -= c.pPoison; c.pPoison--; floater(PLAYER_RECT.x + 95, 200, 'POISON', '#9be15d'); if (state.run.hp <= 0) { state.run.hp = 0; state.screen = SCREEN_LOSE; sfx('lose'); return; } }
    if (c.pVuln > 0) c.pVuln--;
    if (c.pWeak > 0) c.pWeak--;
    c.pBlock = 0; // player block expires at turn start
    c.energy = c.maxEnergy; c.turn++; c.phase = 'player';
    drawCards(PLAYER.handSize);
    log(`Turn ${c.turn}. Block expired.`);
    sfx('turn');
  }

  function checkCombatEnd() {
    const c = state.combat; if (!c || c.over) return false;
    if (state.run.hp <= 0) { state.run.hp = 0; c.over = true; state.screen = SCREEN_LOSE; sfx('lose'); return true; }
    if (aliveEnemies().length === 0) {
      c.over = true; state.floaters.length = 0; state.run.combatsWon++;
      if (c.kind === 'elite') state.run.elitesSlain++;
      if (c.kind === 'boss') { state.screen = SCREEN_WIN; sfx('win'); return true; }
      const gold = c.enemies.reduce((s, e) => s + Math.floor(e.def.gold[0] + rnd() * (e.def.gold[1] - e.def.gold[0])) * (c.kind === 'elite' ? 2 : 1), 0);
      const choices = [];
      while (choices.length < 3) { const id = randomRewardCard(); if (!choices.includes(id)) choices.push(id); }
      state.reward = { gold, choices, kind: c.kind, potion: (!state.run.potion && c.kind === 'elite') ? POTIONS[Math.floor(rnd() * POTIONS.length)] : null };
      state.screen = SCREEN_REWARD; sfx('reward');
      return true;
    }
    return false;
  }

  function usePotion() {
    const c = state.combat; const p = state.run.potion;
    if (!p || !c || c.phase !== 'player') return false;
    if (p.heal) state.run.hp = Math.min(state.run.maxHp, state.run.hp + p.heal);
    if (p.block) c.pBlock += p.block;
    if (p.strength) c.pStrength += p.strength;
    if (p.energy) c.energy += p.energy;
    if (p.draw) drawCards(p.draw);
    state.run.potion = null; sfx('potion'); log(`Used ${p.name}.`);
    return true;
  }

  function enterNode(node) {
    node.visited = true; state.run.current = node.id;
    if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') startCombat(node.type, node);
    else if (node.type === 'rest') state.screen = SCREEN_REST;
    else if (node.type === 'shop') {
      const items = [];
      while (items.length < 3) { const id = randomRewardCard(); if (!items.find((i) => i.id === id)) items.push({ id, price: 55 + Math.floor(rnd() * 45), sold: false }); }
      state.shopRemoving = false;
      state.shop = { items, potion: POTIONS[Math.floor(rnd() * POTIONS.length)], potionPrice: 45, potionSold: false, removePrice: 75, removed: false };
      state.screen = SCREEN_SHOP;
    } else if (node.type === 'event') {
      const t = pick(EVENTS); state.eventMsg = ''; state.event = { title: t.title, body: t.body, choices: t.choices, done: false };
      state.screen = SCREEN_EVENT;
    }
    sfx('node');
  }

  function afterRoom() {
    state.combat = null; state.reward = null; state.shop = null; state.event = null;
    state.screen = SCREEN_MAP; state.selectedCard = -1;
  }

  function openDeck(from) { state.deckFrom = from; state.page = 0; state.screen = SCREEN_DECK; }
  function pageCount() { return Math.max(1, Math.ceil(state.run.deck.length / LIST_PAGE)); }
  function nextPage() { state.page = (state.page + 1) % pageCount(); sfx('select'); }
  function closeDeck() { state.screen = state.deckFrom === SCREEN_COMBAT && state.combat && !state.combat.over ? SCREEN_COMBAT : SCREEN_MAP; }

  function handleClick(x, y) {
    state.mouseX = x; state.mouseY = y;
    if (state.paused) { if (inRect(BTN.resume, x, y)) state.paused = false; return; }
    const run = state.run;
    if (state.screen === SCREEN_TITLE) { if (inRect(BTN.titleStart, x, y)) { reset(); state.screen = SCREEN_MAP; sfx('start'); } return; }
    if (state.screen === SCREEN_WIN || state.screen === SCREEN_LOSE) { if (inRect(BTN.again, x, y)) { reset(); state.screen = SCREEN_MAP; } return; }
    if (!run) return;
    if (state.screen === SCREEN_MAP) {
      if (inRect(BTN.deckPile, x, y)) { openDeck(SCREEN_MAP); return; }
      for (const node of run.map) {
        const c = nodeCenter(node);
        if (Math.hypot(x - c.x, y - c.y) <= 30 && reachable(node) && !node.visited) { enterNode(node); return; }
      }
      return;
    }
    if (state.screen === SCREEN_DECK) {
      if (pageCount() > 1 && inRect(BTN_NEXT, x, y)) { nextPage(); return; }
      closeDeck(); return;
    }
    if (state.screen === SCREEN_COMBAT) {
      const c = state.combat; if (!c || c.over) return;
      if (inRect(BTN.endTurn, x, y)) { enemyPhase(); return; }
      if (inRect(BTN.potion, x, y)) { usePotion(); return; }
      if (inRect(BTN.deckPile, x, y)) { openDeck(SCREEN_COMBAT); return; }
      if (c.targeting >= 0) {
        const alive = aliveEnemies();
        for (let i = 0; i < alive.length; i++) {
          const r = enemyRect(c.enemies.indexOf(alive[i]), c.enemies.length, c.kind === 'boss');
          if (inRect(r, x, y)) { playCard(c.targeting, i); return; }
        }
        c.targeting = -1; state.selectedCard = -1; return;
      }
      for (let i = 0; i < c.hand.length; i++) if (inRect(handCardRect(i, c.hand.length), x, y)) { selectCard(i); return; }
      return;
    }
    if (state.screen === SCREEN_REWARD) {
      if (state.reward.potion && inRect(BTN.potion, x, y)) { state.run.potion = state.reward.potion; state.reward.potion = null; sfx('potion'); }
      for (let i = 0; i < 3; i++) if (inRect(rewardCardRect(i), x, y)) {
        run.deck.push({ id: state.reward.choices[i], up: false }); run.gold += state.reward.gold;
        sfx('reward'); afterRoom(); return;
      }
      if (inRect(BTN.skipReward, x, y)) { run.gold += state.reward.gold; sfx('reward'); afterRoom(); }
      return;
    }
    if (state.screen === SCREEN_REST) {
      if (inRect(BTN.restHeal, x, y)) { const h = Math.ceil(run.maxHp * 0.3); run.hp = Math.min(run.maxHp, run.hp + h); log(`Rested: +${h} HP.`); sfx('heal'); afterRoom(); return; }
      if (inRect(BTN.restUpgrade, x, y)) { state.page = 0; state.screen = SCREEN_UPGRADE; return; }
      if (inRect(BTN.leave, x, y)) afterRoom();
      return;
    }
    if (state.screen === SCREEN_UPGRADE) {
      if (pageCount() > 1 && inRect(BTN_NEXT, x, y)) { nextPage(); return; }
      const start = state.page * LIST_PAGE;
      const n = Math.min(LIST_PAGE, run.deck.length - start);
      for (let i = 0; i < n; i++) {
        if (run.deck[start + i].up) continue;
        if (inRect(listRowRect(i), x, y)) { run.deck[start + i].up = true; sfx('upgrade'); afterRoom(); return; }
      }
      if (inRect(BTN.leave, x, y)) afterRoom();
      return;
    }
    if (state.screen === SCREEN_SHOP) {
      const s = state.shop;
      if (state.shopRemoving) {
        if (pageCount() > 1 && inRect(BTN_NEXT, x, y)) { nextPage(); return; }
        if (inRect(BTN.leave, x, y)) { state.shopRemoving = false; return; }
        const st0 = state.page * LIST_PAGE;
        const nn = Math.min(LIST_PAGE, run.deck.length - st0);
        for (let i = 0; i < nn; i++) {
          if (inRect(listRowRect(i), x, y)) {
            if (run.gold >= 75 && run.deck.length > 1) { run.gold -= 75; log(`Removed ${CARD_BY_ID[run.deck[st0 + i].id].name}.`); run.deck.splice(st0 + i, 1); s.removed = true; sfx('buy'); }
            state.shopRemoving = false; return;
          }
        }
        return;
      }
      for (let i = 0; i < s.items.length; i++) {
        const r = { x: 180 + i * 320, y: 230, w: 190, h: 262 };
        if (inRect(r, x, y) && !s.items[i].sold && run.gold >= s.items[i].price) { run.gold -= s.items[i].price; s.items[i].sold = true; run.deck.push({ id: s.items[i].id, up: false }); sfx('buy'); }
      }
      if (inRect({ x: 180, y: 530, w: 300, h: 54 }, x, y) && !s.potionSold) {
        if (!run.potion && run.gold >= s.potionPrice) { run.gold -= s.potionPrice; run.potion = s.potion; s.potionSold = true; sfx('buy'); }
      }
      if (inRect({ x: 800, y: 530, w: 300, h: 54 }, x, y) && !s.removed && run.gold >= 75 && run.deck.length > 1) { state.shopRemoving = true; state.page = 0; sfx('select'); }
      if (inRect(BTN.leave, x, y)) afterRoom();
      return;
    }
    if (state.screen === SCREEN_EVENT) {
      if (state.event.done) { afterRoom(); return; }
      for (let i = 0; i < 2; i++) {
        if (inRect({ x: 240 + i * 420, y: 420, w: 380, h: 92 }, x, y)) { state.event.choices[i].go({ run, randomRewardCard, log: (m) => { state.eventMsg = m; } }); state.event.done = true; sfx('event'); return; }
      }
      return;
    }
  }

  function handleKey(code) {
    if (code === 'Escape' || code === 'KeyP') {
      if (state.screen === SCREEN_COMBAT) { state.paused = !state.paused; return; }
      if (state.screen === SCREEN_DECK) closeDeck();
      return;
    }
    if (state.paused) return;
    if (state.screen === SCREEN_TITLE && (code === 'Space' || code === 'Enter')) { reset(); state.screen = SCREEN_MAP; return; }
    if ((state.screen === SCREEN_WIN || state.screen === SCREEN_LOSE) && (code === 'Space' || code === 'Enter')) { reset(); state.screen = SCREEN_MAP; return; }
    if (state.screen === SCREEN_DECK && (code === 'Space' || code === 'Enter' || code === 'Escape')) { closeDeck(); return; }
    if (state.screen === SCREEN_COMBAT) {
      const c = state.combat; if (!c || c.over) return;
      if (code === 'KeyE' || code === 'Enter') { enemyPhase(); return; }
      if (code === 'KeyQ') { usePotion(); return; }
      if (code === 'KeyD') { openDeck(SCREEN_COMBAT); return; }
      const num = Number(code.replace('Digit', ''));
      if (Number.isInteger(num) && num >= 1 && num <= 9) {
        if (c.targeting >= 0) { const alive = aliveEnemies(); if (num <= alive.length) playCard(c.targeting, num - 1); return; }
        if (num <= c.hand.length) selectCard(num - 1);
      }
      return;
    }
    if (state.screen === SCREEN_MAP && code === 'KeyD') openDeck(SCREEN_MAP);
  }

  function step(dt) {
    state.time += dt;
    if (state.screen !== SCREEN_TITLE) state.runTime += dt;
    for (const f of state.floaters) f.t += dt;
    state.floaters = state.floaters.filter((f) => f.t < 1.1);
    if (state.combat) {
      state.combat.pHurt = Math.max(0, state.combat.pHurt - dt);
      for (const e of state.combat.enemies) e.hurt = Math.max(0, e.hurt - dt);
    }
    state.shake = Math.max(0, state.shake - dt * 3);
  }

  reset();
  return { state, reset, handleClick, handleKey, step, reachable, eff, needsTarget, startCombat, enterNode, selectCard, playCard, enemyPhase, usePotion, randomRewardCard };
}
