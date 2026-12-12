// Ember Spire tuning: every card, enemy and colour lives here so the rules and the
// drawing agree on the same numbers. Field is a fixed 1280x720 logical area; the
// renderer scales it to the window.

export const FIELD = { width: 1280, height: 720 };
export const STEP = 1 / 60;

export const PLAYER = { maxHp: 85, energy: 3, handSize: 5, startGold: 99 };
export const MAP_ROWS = 8;
export const MAP_COLS = 3;

export const CARD_W = 162;
export const CARD_H = 222;
export const HAND_Y = 486;

export const PALETTE = {
  backdrop: '#0d0817',
  skyTop: '#241040',
  skyMid: '#3b1554',
  skyLow: '#5a1f3d',
  floor: '#2a1428',
  floorEdge: '#6b3550',
  panel: '#1d1226',
  panelLine: '#7a4a6e',
  text: '#f6ead8',
  muted: '#c9a3b8',
  gold: '#f2c14e',
  energy: '#ffb347',
  energyEmpty: '#5a3a2a',
  hpGood: '#7ee081',
  hpBad: '#e5534b',
  block: '#7cc7ff',
  attack: '#c9403d',
  skill: '#3d6bc9',
  power: '#7a4fd0',
  enemy: '#e5534b',
};
export const FONT = 'Georgia, "Times New Roman", serif';
export const FONT_UI = '"Segoe UI", system-ui, sans-serif';

// Card fields: id, name, type(attack|skill|power), cost, icon(drawn art key),
// text(upgradable numbers are baked into both text and up), and effect numbers.
// up: the upgraded version's differing numbers (cost / dmg / hits / block / draw /
// energy / strength / poison / vuln / weak / heal).
export const CARDS = [
  { id: 'strike', name: 'Ember Strike', type: 'attack', cost: 1, icon: 'sword', rarity: 'starter', dmg: 6, text: 'Deal 6 damage.', up: { dmg: 9, text: 'Deal 9 damage.' } },
  { id: 'ward', name: 'Cinder Ward', type: 'skill', cost: 1, icon: 'shield', rarity: 'starter', block: 5, text: 'Gain 5 Block.', up: { block: 8, text: 'Gain 8 Block.' } },
  { id: 'kindle', name: 'Kindle Surge', type: 'skill', cost: 0, icon: 'flame', rarity: 'starter', energy: 2, text: 'Gain 2 Energy.', up: { energy: 2, draw: 1, text: 'Gain 2 Energy. Draw 1 card.' } },
  { id: 'twin', name: 'Twin Flare', type: 'attack', cost: 1, icon: 'twin', rarity: 'common', dmg: 4, hits: 2, text: 'Deal 4 damage twice.', up: { dmg: 6, text: 'Deal 6 damage twice.' } },
  { id: 'ashen', name: 'Ashen Veil', type: 'skill', cost: 1, icon: 'shield', rarity: 'common', block: 5, draw: 1, text: 'Gain 5 Block. Draw 1 card.', up: { block: 8, text: 'Gain 8 Block. Draw 1 card.' } },
  { id: 'rift', name: 'Rift Jab', type: 'attack', cost: 1, icon: 'dagger', rarity: 'common', dmg: 4, vuln: 2, text: 'Deal 4 damage. Apply 2 Vulnerable.', up: { dmg: 6, vuln: 3, text: 'Deal 6 damage. Apply 3 Vulnerable.' } },
  { id: 'venom', name: 'Venom Vial', type: 'skill', cost: 1, icon: 'flask', rarity: 'common', poison: 6, text: 'Apply 6 Poison.', up: { poison: 9, text: 'Apply 9 Poison.' } },
  { id: 'bark', name: 'Ironbark Guard', type: 'skill', cost: 2, icon: 'shield', rarity: 'common', block: 16, text: 'Gain 16 Block.', up: { block: 22, text: 'Gain 22 Block.' } },
  { id: 'bramble', name: 'Bramble Lash', type: 'attack', cost: 1, icon: 'thorn', rarity: 'common', dmg: 7, weak: 2, text: 'Deal 7 damage. Apply 2 Weak.', up: { dmg: 9, weak: 3, text: 'Deal 9 damage. Apply 3 Weak.' } },
  { id: 'nova', name: 'Pyre Nova', type: 'attack', cost: 2, icon: 'burst', rarity: 'uncommon', dmg: 11, all: true, text: 'Deal 11 damage to ALL enemies.', up: { dmg: 16, text: 'Deal 16 damage to ALL enemies.' } },
  { id: 'focus', name: 'Focus Rune', type: 'power', cost: 1, icon: 'rune', rarity: 'uncommon', strength: 2, text: 'Gain 2 Strength.', up: { strength: 3, text: 'Gain 3 Strength.' } },
  { id: 'rush', name: 'Ember Rush', type: 'skill', cost: 0, icon: 'wind', rarity: 'uncommon', draw: 2, text: 'Draw 2 cards.', up: { draw: 3, cost: 0, text: 'Draw 3 cards.' } },
  { id: 'secondwind', name: 'Second Wind', type: 'skill', cost: 1, icon: 'leaf', rarity: 'uncommon', heal: 6, text: 'Heal 6 HP.', up: { heal: 10, text: 'Heal 10 HP.' } },
  { id: 'gale', name: 'Serrated Gale', type: 'attack', cost: 1, icon: 'wind', rarity: 'uncommon', dmg: 4, all: true, draw: 1, text: 'Deal 4 damage to ALL. Draw 1.', up: { dmg: 6, text: 'Deal 6 damage to ALL. Draw 1.' } },
  { id: 'titan', name: 'Titanic Blow', type: 'attack', cost: 3, icon: 'hammer', rarity: 'rare', dmg: 18, text: 'Deal 18 damage.', up: { dmg: 24, text: 'Deal 24 damage.' } },
  { id: 'mirage', name: 'Mirage Step', type: 'skill', cost: 1, icon: 'wind', rarity: 'uncommon', block: 6, energy: 1, text: 'Gain 6 Block. Gain 1 Energy.', up: { block: 9, text: 'Gain 9 Block. Gain 1 Energy.' } },
  { id: 'corrode', name: 'Corrosion Shot', type: 'attack', cost: 1, icon: 'flask', rarity: 'rare', dmg: 3, poison: 4, vuln: 2, text: 'Deal 3 damage. 4 Poison, 2 Vulnerable.', up: { dmg: 5, poison: 6, vuln: 3, text: 'Deal 5 damage. 6 Poison, 3 Vulnerable.' } },
  { id: 'aegis', name: 'Aegis Bloom', type: 'skill', cost: 2, icon: 'leaf', rarity: 'rare', block: 12, heal: 4, text: 'Gain 12 Block. Heal 4 HP.', up: { block: 16, heal: 6, text: 'Gain 16 Block. Heal 6 HP.' } },
  { id: 'spark', name: 'Doppel Spark', type: 'power', cost: 0, icon: 'flame', rarity: 'rare', strength: 1, draw: 1, text: 'Gain 1 Strength. Draw 1.', up: { strength: 2, text: 'Gain 2 Strength. Draw 1.' } },
  { id: 'meteor', name: 'Meteor Pact', type: 'attack', cost: 3, icon: 'burst', rarity: 'rare', dmg: 14, all: true, text: 'Deal 14 damage to ALL enemies.', up: { dmg: 20, text: 'Deal 20 damage to ALL enemies.' } },
];
export const CARD_BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));

export const POTIONS = [
  { id: 'tonic', name: 'Ember Tonic', desc: 'Heal 14 HP', heal: 14 },
  { id: 'draught', name: 'Iron Draught', desc: 'Gain 10 Block, 1 Strength', block: 10, strength: 1 },
  { id: 'surge', name: 'Surge Flask', desc: 'Gain 2 Energy, draw 2', energy: 2, draw: 2 },
];

// Enemy kinds: hp base (scaled by floor), sprite key, move list. A move:
// {kind:'attack', dmg, hits} | {kind:'block', block} | {kind:'debuff', apply:{weak|vuln|poison}} | {kind:'buff', strength, block}
export const ENEMIES = {
  imp: { name: 'Cinder Imp', sprite: 'imp', hp: 30, gold: [12, 22], moves: [
    { kind: 'attack', dmg: 7, label: 'ATK 7' }, { kind: 'attack', dmg: 5, hits: 2, label: 'ATK 5x2' },
    { kind: 'block', block: 6, label: 'BLOCK 6' }, { kind: 'attack', dmg: 9, label: 'ATK 9' }] },
  husk: { name: 'Hollow Husk', sprite: 'husk', hp: 40, gold: [14, 26], moves: [
    { kind: 'attack', dmg: 9, label: 'ATK 9' }, { kind: 'debuff', apply: { vuln: 2 }, label: 'VULNERABLE' },
    { kind: 'block', block: 8, label: 'BLOCK 8' }, { kind: 'attack', dmg: 11, label: 'ATK 11' }] },
  wisp: { name: 'Thorn Wisp', sprite: 'wisp', hp: 34, gold: [13, 24], moves: [
    { kind: 'attack', dmg: 6, label: 'ATK 6' }, { kind: 'debuff', apply: { poison: 3 }, label: 'POISON 3' },
    { kind: 'attack', dmg: 4, hits: 2, label: 'ATK 4x2' }, { kind: 'block', block: 7, label: 'BLOCK 7' }] },
  acolyte: { name: 'Ash Acolyte', sprite: 'acolyte', hp: 38, gold: [16, 28], moves: [
    { kind: 'buff', strength: 2, block: 5, label: '+2 STR' }, { kind: 'attack', dmg: 8, label: 'ATK 8' },
    { kind: 'debuff', apply: { weak: 2 }, label: 'WEAK' }, { kind: 'attack', dmg: 10, label: 'ATK 10' }] },
  golem: { name: 'Basalt Golem', sprite: 'golem', hp: 84, gold: [35, 55], elite: true, moves: [
    { kind: 'attack', dmg: 13, label: 'ATK 13' }, { kind: 'block', block: 14, label: 'BLOCK 14' },
    { kind: 'attack', dmg: 9, hits: 2, label: 'ATK 9x2' }, { kind: 'buff', strength: 2, label: '+2 STR' }] },
  knight: { name: 'Ashen Knight', sprite: 'knight', hp: 90, gold: [40, 60], elite: true, moves: [
    { kind: 'attack', dmg: 12, label: 'ATK 12' }, { kind: 'debuff', apply: { vuln: 2 }, label: 'VULNERABLE' },
    { kind: 'block', block: 12, label: 'BLOCK 12' }, { kind: 'attack', dmg: 7, hits: 3, label: 'ATK 7x3' }] },
  tyrant: { name: 'VEXHAR, SPIRE TYRANT', sprite: 'tyrant', hp: 185, gold: [0, 0], boss: true, moves: [
    { kind: 'attack', dmg: 15, label: 'ATK 15' }, { kind: 'attack', dmg: 8, hits: 3, label: 'ATK 8x3' },
    { kind: 'buff', strength: 3, block: 18, label: '+3 STR, BLOCK' }, { kind: 'debuff', apply: { weak: 2, poison: 2 }, label: 'WEAK+POISON' },
    { kind: 'attack', dmg: 17, label: 'ATK 17' }] },
};

export const BEST_KEY = 'ember-spire.best';
