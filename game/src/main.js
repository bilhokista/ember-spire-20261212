// Ember Spire boot and loop: input is drained every frame into the world
// (clicks and keys in logical coordinates), the world advances animation and
// timers, sound effects from the world's queue are played as tiny WebAudio
// blips, and the renderer paints. Turn-based play: nothing here can die
// while a card hovers.
//
// ?shot=start|play|map|boss|end (with &seed=N) stages that scene, paints it
// twice and sets window.__shotReady for a screenshot.
import { BEST_KEY } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try { return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0; } catch { return 0; }
}
function saveBest(v) {
  try { window.localStorage.setItem(BEST_KEY, String(v)); } catch { /* private window: best lasts this visit */ }
}
function floorsReached() {
  const run = world.state.run;
  if (!run?.current) return 0;
  return (run.map.find((n) => n.id === run.current)?.row ?? -1) + 1;
}

// ---- tiny WebAudio synth (created on first interaction, so autoplay rules hold) ----
let audio = null;
function ensureAudio() {
  if (!audio) { try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch { audio = null; } }
  if (audio?.state === 'suspended') audio.resume();
}
const TONES = {
  card: [520, 0.07, 'triangle', 0.10], hit: [180, 0.12, 'square', 0.12], skill: [700, 0.09, 'sine', 0.10],
  enemy: [140, 0.14, 'sawtooth', 0.08], hurt: [110, 0.16, 'sawtooth', 0.12], die: [90, 0.3, 'sawtooth', 0.14],
  reward: [880, 0.18, 'triangle', 0.12], potion: [660, 0.15, 'sine', 0.12], heal: [760, 0.2, 'sine', 0.12],
  buy: [990, 0.12, 'triangle', 0.12], upgrade: [1040, 0.22, 'triangle', 0.12], select: [440, 0.05, 'square', 0.06],
  deny: [120, 0.1, 'square', 0.08], turn: [330, 0.08, 'triangle', 0.07], start: [523, 0.16, 'triangle', 0.12],
  win: [784, 0.5, 'triangle', 0.14], lose: [98, 0.5, 'sawtooth', 0.12], node: [392, 0.12, 'triangle', 0.1],
  poison: [240, 0.1, 'square', 0.07], event: [587, 0.16, 'sine', 0.1],
};
function playSfx(name) {
  const t = TONES[name] || TONES.card;
  if (!audio) return;
  const [freq, dur, type, vol] = t;
  const osc = audio.createOscillator(); const gain = audio.createGain();
  osc.type = type; osc.frequency.value = freq;
  gain.gain.setValueAtTime(vol, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
  osc.connect(gain).connect(audio.destination);
  osc.start(); osc.stop(audio.currentTime + dur);
  if (name === 'win' || name === 'reward') {
    const o2 = audio.createOscillator(); const g2 = audio.createGain();
    o2.type = 'triangle'; o2.frequency.value = freq * 1.5;
    g2.gain.setValueAtTime(vol * 0.7, audio.currentTime + 0.09);
    g2.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur + 0.22);
    o2.connect(g2).connect(audio.destination); o2.start(audio.currentTime + 0.09); o2.stop(audio.currentTime + dur + 0.24);
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput((cx, cy) => renderer.toLogical(cx, cy));
  let best = readBest();
  let last = performance.now();
  let lastScreen = '';
  window.addEventListener('pointerdown', ensureAudio);
  window.addEventListener('keydown', ensureAudio);

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    for (const p of input.takeClicks()) world.handleClick(p.x, p.y);
    for (const code of input.takeKeys()) world.handleKey(code);
    world.state.mouseX = input.mouse.x;
    world.state.mouseY = input.mouse.y;
    if (!world.state.paused) world.step(dt);
    for (const name of world.state.sfx.splice(0)) playSfx(name);
    if ((world.state.screen === 'win' || world.state.screen === 'lose') && lastScreen !== world.state.screen) {
      const f = floorsReached();
      if (f > best) { best = f; saveBest(best); }
    }
    {
      const st = world.state; const c = st.combat; const run = st.run;
      let msg;
      if (st.screen === 'combat' && c) {
        const foes = c.enemies.filter((e) => e.hp > 0).map((e) => `${e.name} ${Math.max(0, e.hp)}HP intent ${e.intent.label}`).join('; ');
        msg = st.paused ? 'Paused. Combat.' : `Combat turn ${c.turn}. Energy ${c.energy}/${c.maxEnergy}. Hand ${c.hand.length} cards. Block ${c.pBlock}. ${foes}.`;
      } else if (st.screen === 'reward') msg = `Victory. Reward: ${st.reward.gold} gold and a choice of 3 cards.`;
      else if (st.screen === 'map') msg = `Map. HP ${run.hp}/${run.maxHp}. Gold ${run.gold}. Deck ${run.deck.length} cards. Choose a glowing node.`;
      else if (st.screen === 'rest') msg = `Rest site. HP ${run.hp}/${run.maxHp}. Heal or upgrade a card.`;
      else if (st.screen === 'upgrade') msg = `Upgrade a card. Deck ${run.deck.length} cards.`;
      else if (st.screen === 'shop') msg = `Shop. Gold ${run.gold}.`;
      else if (st.screen === 'event') msg = `Event: ${st.event?.title}.`;
      else if (st.screen === 'win') msg = `Victory! Run complete in ${Math.floor(st.runTime / 60)} minutes.`;
      else if (st.screen === 'lose') msg = `Defeat. HP 0.`;
      else msg = `Ember Spire: ${st.screen}. HP ${run?.hp ?? 0}.`;
      if (msg !== lastScreen) { lastScreen = msg; status.textContent = msg; }
    }
    renderer.draw(world.state, best);
  }
  status.textContent = 'Ember Spire. Press Space or click Start Run.';
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
