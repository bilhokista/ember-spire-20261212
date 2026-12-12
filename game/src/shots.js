// Screenshot scenes behind ?shot=start|play|map|boss|end. Each stages a real
// scene by playing the game's own rules (entering nodes, selecting and playing
// cards through the same functions a click calls), so the frame is believable
// and repeatable for a fixed seed.
import { SCREEN_COMBAT, SCREEN_MAP, SCREEN_TITLE, eff, needsTarget } from './world.js';

function greedyPlays(world, maxPlays, allowKill = false) {
  const st = world.state; const c = st.combat;
  let plays = 0;
  while (plays < maxPlays && c && c.phase === 'player' && !c.over && st.screen === SCREEN_COMBAT) {
    let acted = false;
    for (let i = 0; i < c.hand.length && plays < maxPlays; i++) {
      const d = eff(c.hand[i]);
      if (c.energy < d.cost) continue;
      const alive = c.enemies.filter((e) => e.hp > 0);
      if (!alive.length) break;
      // Don't spend the killing blow in a staged mid-fight scene.
      if (!allowKill && d.type === 'attack' && !d.all && alive.length === 1 && alive[0].hp <= (d.dmg || 0) + c.pStrength + 2) continue;
      if (needsTarget(d)) {
        const t = c.enemies.indexOf(alive[0]);
        const ti = c.enemies.filter((e, idx) => e.hp > 0 && idx <= t).length - 1;
        if (world.playCard(i, ti)) { plays++; acted = true; }
      } else if (world.playCard(i, -1)) { plays++; acted = true; }
      if (acted) break;
    }
    if (!acted) break;
  }
  return plays;
}

function settle(world) { for (let i = 0; i < 90; i++) world.step(1 / 60); }

export function stageShot(name, world) {
  const st = world.state;
  world.reset();
  if (name === 'start') {
    for (let i = 0; i < 30; i++) world.step(1 / 60);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'map') {
    const node = st.run.map.find((n) => n.row === 0 && n.col === 0);
    world.enterNode(node);
    for (let t = 0; t < 20 && st.screen === SCREEN_COMBAT; t++) {
      greedyPlays(world, 99, true);
      if (st.screen !== SCREEN_COMBAT) break;
      world.enemyPhase();
    }
    if (st.screen === 'reward') {
      st.run.deck.push({ id: st.reward.choices[0], up: false });
      st.run.gold += st.reward.gold;
      st.combat = null; st.reward = null; st.screen = SCREEN_MAP;
    }
    settle(world);
    return { screen: st.screen, best: 0 };
  }
  if (name === 'boss' || name === 'end') {
    const boss = st.run.map.find((n) => n.type === 'boss');
    st.run.deck.push({ id: 'titan', up: true }, { id: 'nova', up: true }, { id: 'focus', up: true });
    st.run.hp = st.run.maxHp;
    world.enterNode(boss);
    if (name === 'boss') {
      greedyPlays(world, 3);
      world.enemyPhase();
      greedyPlays(world, 2);
    } else {
      st.combat.enemies[0].hp = 1;
      const c = st.combat;
      const idx = c.hand.findIndex((h) => eff(h).type === 'attack' && !eff(h).all);
      if (idx >= 0) world.playCard(idx, 0);
      else { world.enemyPhase(); }
    }
    settle(world);
    return { screen: st.screen, best: 0 };
  }
  // play: a real early combat, a few cards played, ideally into turn 2
  const node = st.run.map.find((n) => n.row === 0 && n.col === 0);
  world.enterNode(node);
  greedyPlays(world, 3);
  if (st.screen === SCREEN_COMBAT && !st.combat.over) {
    world.enemyPhase();
    greedyPlays(world, 2);
  }
  settle(world);
  return { screen: st.screen, best: 0 };
}
