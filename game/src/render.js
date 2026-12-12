// Ember Spire drawing only: state in, pixels out. Canvas 2D, every sprite is
// code-drawn shapes (no images). The 1280x720 field is scaled to fit the window.
import { CARD_BY_ID, FIELD, FONT, FONT_UI, PALETTE as P } from './config.js';
import {
  BTN, HAND_Y, PLAYER_RECT, SCREEN_COMBAT, SCREEN_DECK, SCREEN_EVENT, SCREEN_LOSE,
  SCREEN_MAP, SCREEN_REWARD, SCREEN_REST, SCREEN_SHOP, SCREEN_TITLE, SCREEN_UPGRADE,
  SCREEN_WIN, BTN_NEXT, LIST_PAGE, eff, enemyRect, handCardRect, inRect, listRowRect, nodeCenter, rewardCardRect,
} from './world.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function wrap(ctx, text, maxW) {
  const words = text.split(' '); const lines = []; let cur = '';
  for (const wd of words) { const t = cur ? cur + ' ' + wd : wd; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = wd; } else cur = t; }
  if (cur) lines.push(cur);
  return lines;
}
const TYPE_COLOR = { attack: '#a83232', skill: '#2e5aa8', power: '#6d3fc0' };

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const w = Math.round(window.innerWidth * ratio), h = Math.round(window.innerHeight * ratio);
    canvas.width = w; canvas.height = h;
    view.scale = Math.min(w / FIELD.width, h / FIELD.height);
    view.x = (w - FIELD.width * view.scale) / 2; view.y = (h - FIELD.height * view.scale) / 2;
  }
  function toLogical(cx, cy) { return { x: (cx * (window.devicePixelRatio || 1) - view.x) / view.scale, y: (cy * (window.devicePixelRatio || 1) - view.y) / view.scale }; }
  function txt(s, x, y, size, color, align = 'left', font = FONT_UI, bold = false) {
    ctx.font = `${bold ? '700 ' : ''}${size}px ${font}`;
    ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
    ctx.fillText(s, x, y);
  }
  function bar(x, y, w, h, frac, color, bg = '#3a1522') {
    rr(ctx, x, y, w, h, h / 2); ctx.fillStyle = bg; ctx.fill();
    if (frac > 0) { rr(ctx, x, y, Math.max(h, w * Math.max(0, Math.min(1, frac))), h, h / 2); ctx.fillStyle = color; ctx.fill(); }
    ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = 2; rr(ctx, x, y, w, h, h / 2); ctx.stroke();
  }

  function drawBackground(t, bossy) {
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, P.skyTop); g.addColorStop(0.55, P.skyMid); g.addColorStop(1, P.skyLow);
    ctx.fillStyle = g; ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // distant spires
    ctx.fillStyle = 'rgba(13,6,24,.75)';
    const towers = [[40, 300, 90], [190, 220, 70], [1050, 260, 80], [1170, 180, 60], [560, 140, 46]];
    for (const [x, top, w] of towers) {
      ctx.fillRect(x, top, w, FIELD.height - top);
      ctx.beginPath(); ctx.moveTo(x - 8, top); ctx.lineTo(x + w / 2, top - 64); ctx.lineTo(x + w + 8, top); ctx.closePath(); ctx.fill();
    }
    // moon
    ctx.fillStyle = '#f6dead'; ctx.beginPath(); ctx.arc(1140, 84, 30, 0, 7); ctx.fill();
    ctx.fillStyle = P.skyTop; ctx.beginPath(); ctx.arc(1156, 74, 25, 0, 7); ctx.fill();
    // drifting embers (deterministic)
    ctx.fillStyle = '#ffb347';
    for (let i = 0; i < 42; i++) {
      const ex = (i * 173 + 60) % FIELD.width;
      const ey = FIELD.height - ((i * 97 + Math.floor(t * (14 + (i % 5) * 5)) ) % (FIELD.height - 60)) - 30;
      ctx.globalAlpha = 0.25 + ((i * 7) % 10) / 16;
      ctx.beginPath(); ctx.arc(ex, ey, i % 3 === 0 ? 3 : 1.8, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // floor
    ctx.fillStyle = P.floor; ctx.fillRect(0, HAND_Y + (bossy ? 0 : 0) - 6, FIELD.width, FIELD.height);
    ctx.fillStyle = P.floorEdge; ctx.fillRect(0, HAND_Y - 6, FIELD.width, 6);
    ctx.strokeStyle = 'rgba(255,255,255,.06)'; ctx.lineWidth = 1;
    for (let x = 0; x < FIELD.width; x += 90) { ctx.beginPath(); ctx.moveTo(x, HAND_Y); ctx.lineTo(x - 30, FIELD.height); ctx.stroke(); }
  }

  function hazardStripe(x, y, w) { ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, 8); ctx.clip(); ctx.fillStyle = P.gold; for (let i = -8; i < w; i += 18) { ctx.save(); ctx.translate(x + i, y); ctx.rotate(0.6); ctx.fillRect(0, -4, 8, 16); ctx.restore(); } ctx.restore(); }

  function drawIcon(kind, cx, cy, s, color) {
    ctx.save(); ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = Math.max(2, s * 0.12); ctx.lineCap = 'round';
    if (kind === 'sword' || kind === 'dagger') {
      ctx.beginPath(); ctx.moveTo(cx - s * 0.3, cy + s * 0.42); ctx.lineTo(cx + s * 0.32, cy - s * 0.42); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - s * 0.42, cy + s * 0.2); ctx.lineTo(cx - s * 0.12, cy + s * 0.5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + s * 0.1, cy - s * 0.2); ctx.lineTo(cx + s * 0.48, cy - s * 0.4); ctx.stroke();
    } else if (kind === 'shield') {
      ctx.beginPath(); ctx.moveTo(cx, cy - s * 0.5); ctx.lineTo(cx + s * 0.42, cy - s * 0.3); ctx.lineTo(cx + s * 0.42, cy + s * 0.1);
      ctx.quadraticCurveTo(cx + s * 0.4, cy + s * 0.42, cx, cy + s * 0.55); ctx.quadraticCurveTo(cx - s * 0.4, cy + s * 0.42, cx - s * 0.42, cy + s * 0.1);
      ctx.lineTo(cx - s * 0.42, cy - s * 0.3); ctx.closePath(); ctx.fill();
    } else if (kind === 'flame') {
      ctx.beginPath(); ctx.moveTo(cx, cy - s * 0.55);
      ctx.bezierCurveTo(cx + s * 0.5, cy - s * 0.05, cx + s * 0.34, cy + s * 0.45, cx, cy + s * 0.5);
      ctx.bezierCurveTo(cx - s * 0.36, cy + s * 0.45, cx - s * 0.5, cy - s * 0.02, cx - s * 0.16, cy + s * 0.12);
      ctx.bezierCurveTo(cx - s * 0.06, cy - s * 0.18, cx + s * 0.08, cy - s * 0.28, cx, cy - s * 0.55); ctx.closePath(); ctx.fill();
    } else if (kind === 'flask') {
      ctx.fillRect(cx - s * 0.09, cy - s * 0.55, s * 0.18, s * 0.3);
      ctx.beginPath(); ctx.moveTo(cx - s * 0.12, cy - s * 0.26); ctx.lineTo(cx - s * 0.38, cy + s * 0.2);
      ctx.quadraticCurveTo(cx - s * 0.4, cy + s * 0.52, 0 + cx, cy + s * 0.52); ctx.quadraticCurveTo(cx + s * 0.4, cy + s * 0.52, cx + s * 0.38, cy + s * 0.2);
      ctx.lineTo(cx + s * 0.12, cy - s * 0.26); ctx.closePath(); ctx.fill();
    } else if (kind === 'twin') {
      drawIcon('flame', cx - s * 0.24, cy, s * 0.8, color); drawIcon('flame', cx + s * 0.26, cy + s * 0.08, s * 0.68, color);
    } else if (kind === 'burst') {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; const r = i % 2 ? s * 0.26 : s * 0.55; const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
      ctx.closePath(); ctx.fill();
    } else if (kind === 'thorn') {
      ctx.beginPath(); ctx.moveTo(cx - s * 0.5, cy + s * 0.4); ctx.quadraticCurveTo(cx, cy - s * 0.6, cx + s * 0.5, cy + s * 0.35); ctx.stroke();
      for (const dx of [-0.28, 0, 0.28]) { ctx.beginPath(); ctx.moveTo(cx + dx * s, cy - s * 0.05 + Math.abs(dx) * s * 0.4); ctx.lineTo(cx + dx * s - s * 0.14, cy - s * 0.42); ctx.stroke(); }
    } else if (kind === 'leaf') {
      ctx.beginPath(); ctx.moveTo(cx - s * 0.42, cy + s * 0.42); ctx.quadraticCurveTo(cx - s * 0.1, cy - s * 0.5, cx + s * 0.48, cy - s * 0.46);
      ctx.quadraticCurveTo(cx + s * 0.4, cy + s * 0.3, cx - s * 0.1, cy + s * 0.44); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(cx - s * 0.3, cy + s * 0.3); ctx.lineTo(cx + s * 0.34, cy - s * 0.3); ctx.stroke();
    } else if (kind === 'wind') {
      for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(cx - s * 0.5, cy + i * s * 0.26); ctx.quadraticCurveTo(cx, cy + i * s * 0.26 - s * 0.22, cx + s * 0.28, cy + i * s * 0.26); ctx.quadraticCurveTo(cx + s * 0.46, cy + i * s * 0.26 + s * 0.1, cx + s * 0.3, cy + i * s * 0.3); ctx.stroke(); }
    } else if (kind === 'hammer') {
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(-0.6); ctx.fillRect(-s * 0.16, -s * 0.1, s * 0.32, s * 0.62); ctx.fillRect(-s * 0.48, -s * 0.42, s * 0.96, s * 0.34); ctx.restore();
    } else if (kind === 'rune') {
      ctx.beginPath(); ctx.arc(cx, cy, s * 0.42, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx, cy - s * 0.42); ctx.lineTo(cx, cy + s * 0.42); ctx.moveTo(cx - s * 0.3, cy - s * 0.1); ctx.lineTo(cx + s * 0.3, cy - s * 0.1); ctx.stroke();
    } else { ctx.beginPath(); ctx.arc(cx, cy, s * 0.4, 0, 7); ctx.fill(); }
    ctx.restore();
  }

  function drawCard(inst, r, opts = {}) {
    const d = eff(inst);
    const y = r.y + (opts.lift || 0);
    ctx.save();
    if (opts.shadow !== false) { ctx.fillStyle = 'rgba(0,0,0,.45)'; rr(ctx, r.x + 5, y + 8, r.w, r.h, 12); ctx.fill(); }
    ctx.fillStyle = '#2b1b33'; rr(ctx, r.x, y, r.w, r.h, 12); ctx.fill();
    ctx.strokeStyle = inst.up ? P.gold : (opts.selected ? P.gold : '#8a5a78');
    ctx.lineWidth = opts.selected ? 5 : 3; rr(ctx, r.x, y, r.w, r.h, 12); ctx.stroke();
    // header
    ctx.fillStyle = TYPE_COLOR[d.type]; rr(ctx, r.x + 4, y + 4, r.w - 8, r.h * 0.30, 9); ctx.fill();
    ctx.fillStyle = '#f3d9a4'; rr(ctx, r.x + 4, y + r.h * 0.30 - 6, r.w - 8, 10, 4); ctx.fill();
    // cost orb
    const afford = opts.affordable !== false;
    ctx.beginPath(); ctx.arc(r.x + 24, y + 26, 19, 0, 7); ctx.fillStyle = afford ? '#ffb347' : '#8a4a3a'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#7a3d16'; ctx.stroke();
    txt(String(d.cost), r.x + 24, y + 34, 24, '#3a1802', 'center', FONT_UI, true);
    // name (shrunk to fit beside the cost orb, never over it)
    let nameSize = 20;
    ctx.font = `700 ${nameSize}px ${FONT}`;
    while (nameSize > 11 && ctx.measureText(d.name).width > r.w - 64) { nameSize -= 1; ctx.font = `700 ${nameSize}px ${FONT}`; }
    txt(d.name, r.x + r.w / 2 + 12, y + 34, nameSize, '#fff4e0', 'center', FONT, true);
    txt((inst.up ? 'UPGRADED ' : '') + d.type.toUpperCase() + (d.rarity && d.rarity !== 'starter' ? ' · ' + d.rarity.toUpperCase() : ''), r.x + r.w / 2, y + 54, 10.5, '#e8c9d8', 'center');
    // art
    const artY = y + r.h * 0.47;
    ctx.fillStyle = 'rgba(255,220,170,.14)'; rr(ctx, r.x + 12, y + r.h * 0.33, r.w - 24, r.h * 0.28, 8); ctx.fill();
    drawIcon(d.icon, r.x + r.w / 2, artY, 66, d.type === 'attack' ? '#ff9a7a' : d.type === 'skill' ? '#9fc4ff' : '#d3b3ff');
    // text
    ctx.font = `600 ${r.w < 180 ? 15.5 : 17.5}px ${FONT_UI}`;
    const lines = wrap(ctx, d.text, r.w - 28).slice(0, 4);
    lines.forEach((ln, i) => txt(ln, r.x + r.w / 2, y + r.h * 0.72 + i * 21, r.w < 180 ? 15.5 : 17.5, '#f6ead8', 'center', FONT_UI, true));
    if (!afford) { ctx.fillStyle = 'rgba(10,4,12,.55)'; rr(ctx, r.x, y, r.w, r.h, 12); ctx.fill(); txt('NEED ENERGY', r.x + r.w / 2, y + r.h - 12, 12, '#ff9a8a', 'center', FONT_UI, true); }
    if (opts.sold) { ctx.fillStyle = 'rgba(10,4,12,.62)'; rr(ctx, r.x, y, r.w, r.h, 12); ctx.fill(); txt('SOLD', r.x + r.w / 2, y + r.h / 2 + 8, 30, P.gold, 'center', FONT, true); }
    if (opts.price != null) { ctx.fillStyle = '#3a2408'; rr(ctx, r.x + r.w / 2 - 52, y - 18, 104, 34, 17); ctx.fill(); ctx.strokeStyle = P.gold; ctx.lineWidth = 2; rr(ctx, r.x + r.w / 2 - 52, y - 18, 104, 34, 17); ctx.stroke(); txt(`${opts.price} G`, r.x + r.w / 2, y + 6, 18, P.gold, 'center', FONT_UI, true); }
    ctx.restore();
  }

  function statusPills(x, y, list) {
    let cx = x;
    ctx.font = '700 12px ' + FONT_UI;
    for (const [label, n, color] of list) {
      if (!n) continue;
      const s = `${label}${n > 1 ? ' ' + n : ''}`;
      const w = ctx.measureText(s).width + 18;
      ctx.fillStyle = color; rr(ctx, cx, y, w, 22, 11); ctx.fill();
      txt(s, cx + w / 2, y + 16, 12, '#160a18', 'center', FONT_UI, true);
      cx += w + 6;
    }
    return cx;
  }

  function drawPlayerFigure(r, hurt, time, block) {
    const cx = r.x + r.w / 2, base = r.y + r.h;
    const bob = Math.sin(time * 2) * 3;
    ctx.save();
    // cloak (struck tint while hurt)
    ctx.fillStyle = hurt > 0.1 ? '#b0503f' : '#2e5f6e';
    ctx.beginPath(); ctx.moveTo(cx - 62, base); ctx.quadraticCurveTo(cx - 58, r.y + 74 + bob, cx - 28, r.y + 58 + bob);
    ctx.lineTo(cx + 28, r.y + 58 + bob); ctx.quadraticCurveTo(cx + 58, r.y + 74 + bob, cx + 62, base); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3f7d8f'; ctx.beginPath(); ctx.moveTo(cx - 62, base); ctx.lineTo(cx - 30, base); ctx.lineTo(cx - 18, r.y + 120); ctx.lineTo(cx - 48, r.y + 120); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx - 58, base - 4); ctx.lineTo(cx + 58, base - 4); ctx.stroke();
    // hood + face
    ctx.fillStyle = '#4a1626'; ctx.beginPath(); ctx.arc(cx, r.y + 52 + bob, 30, 0, 7); ctx.fill();
    ctx.fillStyle = '#1c0b14'; ctx.beginPath(); ctx.arc(cx, r.y + 56 + bob, 22, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.arc(cx - 8, r.y + 54 + bob, 3.4, 0, 7); ctx.arc(cx + 8, r.y + 54 + bob, 3.4, 0, 7); ctx.fill();
    // ember core
    ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(cx, r.y + 112 + bob, 9, 0, 7); ctx.fill();
    // sword
    ctx.strokeStyle = '#d9e4f2'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx + 46, r.y + 96 + bob); ctx.lineTo(cx + 78, r.y + 40 + bob); ctx.stroke();
    ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(cx + 34, r.y + 104 + bob); ctx.lineTo(cx + 60, r.y + 88 + bob); ctx.stroke();
    if (block > 0) { ctx.strokeStyle = '#7cc7ff'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(cx, r.y + 118 + bob, 86, -1.25, 1.25); ctx.stroke(); }
    ctx.restore();
  }

  function drawEnemyFigure(e, r, time) {
    const cx = r.x + r.w / 2, cy = r.y + r.h * 0.52;
    const bob = Math.sin(time * 2.2 + e.wob) * 4;
    ctx.save();
    if (e.hp <= 0) ctx.globalAlpha = 0.32;
    const body = null; // hurt flash is a translucent overlay after the figure, not a recolour
    ctx.translate(cx, cy + bob);
    if (e.sprite === 'imp') {
      ctx.fillStyle = body || '#c95d2e';
      ctx.beginPath(); ctx.arc(0, 6, 44, 0, 7); ctx.fill();
      ctx.fillStyle = body || '#8a3320';
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 26, -26); ctx.lineTo(s * 52, -52); ctx.lineTo(s * 40, -12); ctx.closePath(); ctx.fill(); }
      ctx.fillStyle = body || '#6e2418';
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 40, -10); ctx.quadraticCurveTo(s * 78, -34, s * 70, 22); ctx.quadraticCurveTo(s * 52, 6, s * 42, 18); ctx.closePath(); ctx.fill(); }
      ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(-14, -2, 6, 0, 7); ctx.arc(14, -2, 6, 0, 7); ctx.fill();
      ctx.fillStyle = '#1c0b14'; ctx.beginPath(); ctx.arc(-14, -2, 2.6, 0, 7); ctx.arc(14, -2, 2.6, 0, 7); ctx.fill();
      ctx.strokeStyle = '#2a0e08'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 14, 18, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    } else if (e.sprite === 'husk') {
      ctx.fillStyle = body || '#9aa3b8';
      ctx.beginPath(); ctx.moveTo(-34, 62); ctx.quadraticCurveTo(-38, -20, 0, -56); ctx.quadraticCurveTo(38, -20, 34, 62);
      for (let i = 0; i < 5; i++) ctx.lineTo(20 - i * 10, 52 - (i % 2) * 10);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#14101e'; ctx.beginPath(); ctx.ellipse(-12, -18, 8, 13, 0, 0, 7); ctx.ellipse(12, -18, 8, 13, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, 14, 6, 12, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = body || '#6b7590'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(-30, 10); ctx.quadraticCurveTo(-52, 30, -44, 54); ctx.moveTo(30, 10); ctx.quadraticCurveTo(52, 30, 44, 54); ctx.stroke();
    } else if (e.sprite === 'wisp') {
      ctx.strokeStyle = body || '#7fae4c'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + 0.3; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 30, Math.sin(a) * 30); ctx.lineTo(Math.cos(a) * 58, Math.sin(a) * 58); ctx.stroke(); }
      ctx.fillStyle = body || '#a8d45e'; ctx.beginPath(); ctx.arc(0, 0, 36, 0, 7); ctx.fill();
      ctx.fillStyle = '#2c4a12'; ctx.beginPath(); ctx.arc(0, -2, 15, 0, 7); ctx.fill();
      ctx.fillStyle = '#d9ff9a'; ctx.beginPath(); ctx.arc(0, -2, 6, 0, 7); ctx.fill();
    } else if (e.sprite === 'acolyte') {
      ctx.fillStyle = body || '#5a4a7a';
      ctx.beginPath(); ctx.moveTo(-44, 64); ctx.lineTo(-14, -38); ctx.lineTo(14, -38); ctx.lineTo(44, 64); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#17102a'; ctx.beginPath(); ctx.arc(0, -22, 17, 0, 7); ctx.fill();
      ctx.fillStyle = '#c9a0ff'; ctx.beginPath(); ctx.arc(-6, -24, 3, 0, 7); ctx.arc(6, -24, 3, 0, 7); ctx.fill();
      ctx.fillStyle = '#e8dcc0'; ctx.fillRect(38, -34, 8, 26);
      ctx.fillStyle = '#ffb347'; ctx.beginPath(); ctx.ellipse(42, -40, 5, 9, 0, 0, 7); ctx.fill();
    } else if (e.sprite === 'golem') {
      ctx.fillStyle = body || '#6e6a72';
      rr(ctx, -52, -16, 104, 84, 14); ctx.fill();
      ctx.fillStyle = body || '#8a858f'; rr(ctx, -40, -58, 80, 52, 16); ctx.fill();
      ctx.fillStyle = body || '#5a555f'; rr(ctx, -66, 6, 30, 62, 10); ctx.fill(); rr(ctx, 36, 6, 30, 62, 10); ctx.fill();
      ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-24, -40); ctx.lineTo(-6, -16); ctx.lineTo(-20, 8); ctx.moveTo(20, -30); ctx.lineTo(8, -4); ctx.stroke();
      ctx.fillStyle = '#ffcf5e'; ctx.beginPath(); ctx.arc(-14, -42, 5, 0, 7); ctx.arc(14, -42, 5, 0, 7); ctx.fill();
    } else if (e.sprite === 'knight') {
      ctx.fillStyle = body || '#8a4a5e';
      ctx.beginPath(); ctx.moveTo(-40, 66); ctx.lineTo(-26, -10); ctx.lineTo(26, -10); ctx.lineTo(40, 66); ctx.closePath(); ctx.fill();
      ctx.fillStyle = body || '#a8b0c0'; rr(ctx, -24, -62, 48, 56, 20); ctx.fill();
      ctx.fillStyle = '#1c1428'; ctx.fillRect(-20, -38, 40, 10);
      ctx.fillStyle = '#ff5e5e'; ctx.fillRect(-24, -34, 9, 5); ctx.fillRect(15, -34, 9, 5);
      ctx.fillStyle = '#c9403d'; ctx.beginPath(); ctx.moveTo(0, -84); ctx.quadraticCurveTo(30, -66, 6, -48); ctx.lineTo(-2, -62); ctx.closePath(); ctx.fill();
      ctx.fillStyle = body || '#7a3d12'; rr(ctx, -58, -8, 26, 58, 8); ctx.fill();
      ctx.strokeStyle = '#d9e4f2'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(32, 22); ctx.lineTo(62, -34); ctx.stroke();
    } else { // tyrant: horned crown, bat wings, magenta robe with ember core
      const s = 1.28; ctx.scale(s, s);
      ctx.fillStyle = body || '#2a0f38';
      for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sd * 26, -16); ctx.quadraticCurveTo(sd * 88, -44, sd * 76, 30); ctx.quadraticCurveTo(sd * 52, 6, sd * 34, 26); ctx.closePath(); ctx.fill(); }
      ctx.fillStyle = body || '#7a2b6e';
      ctx.beginPath(); ctx.moveTo(-52, 66); ctx.quadraticCurveTo(-56, -8, -26, -24); ctx.lineTo(26, -24); ctx.quadraticCurveTo(56, -8, 52, 66); ctx.closePath(); ctx.fill();
      ctx.fillStyle = body || '#93367f';
      ctx.beginPath(); ctx.moveTo(-52, 66); ctx.lineTo(-22, 66); ctx.lineTo(-14, 6); ctx.lineTo(-36, 6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = body || '#d98ac0'; ctx.beginPath(); ctx.arc(0, -32, 24, 0, 7); ctx.fill();
      // crown band fused to the head, spikes rising from it
      ctx.fillStyle = '#f2c14e'; rr(ctx, -24, -52, 48, 10, 4); ctx.fill();
      for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * 17 - 6, -52); ctx.lineTo(i * 17, -74); ctx.lineTo(i * 17 + 6, -52); ctx.closePath(); ctx.fill(); }
      ctx.fillStyle = '#ff4d6d'; ctx.beginPath(); ctx.arc(-8, -34, 3.6, 0, 7); ctx.arc(8, -34, 3.6, 0, 7); ctx.fill();
      ctx.strokeStyle = '#4a1030'; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.arc(0, -20, 9, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
      ctx.fillStyle = '#ffb347'; ctx.beginPath(); ctx.arc(0, 12, 11, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(0, 12, 5, 0, 7); ctx.fill();
    }
    ctx.restore();
    if (e.hurt > 0.03 && e.hp > 0) {
      ctx.save(); ctx.fillStyle = `rgba(255,92,64,${0.38 * (e.hurt / 0.35)})`;
      ctx.beginPath(); ctx.ellipse(cx, cy, r.w * 0.42, r.h * 0.42, 0, 0, 7); ctx.fill(); ctx.restore();
    }
    if (e.hp <= 0) { ctx.save(); ctx.strokeStyle = '#f6ead8'; ctx.lineWidth = 7; ctx.lineCap = 'round'; const x = cx - 26, y = cy - 26, z = 52; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + z, y + z); ctx.moveTo(x + z, y); ctx.lineTo(x, y + z); ctx.stroke(); ctx.restore(); }
  }

  function topBar(state) {
    const run = state.run;
    ctx.fillStyle = 'rgba(13,6,24,.78)'; ctx.fillRect(0, 0, FIELD.width, 52);
    hazardStripe(0, 52, FIELD.width);
    // HP
    txt('HP', 22, 36, 17, '#ff9a8a', 'left', FONT_UI, true);
    bar(58, 18, 210, 22, run.hp / run.maxHp, run.hp / run.maxHp > 0.3 ? P.hpGood : P.hpBad);
    txt(`${run.hp}/${run.maxHp}`, 163, 35, 15, '#fff', 'center', FONT_UI, true);
    txt(`◆ ${run.gold} GOLD`, 292, 36, 18, P.gold, 'left', FONT_UI, true);
    const row = run.current ? (run.map.find((n) => n.id === run.current)?.row ?? -1) : -1;
    txt(`FLOOR ${Math.max(1, row + 1)} / ${8}`, 520, 36, 18, P.text, 'left', FONT_UI, true);
    txt(`DECK ${run.deck.length}`, 740, 36, 18, P.muted, 'left', FONT_UI, true);
    if (run.potion) txt(`POTION: ${run.potion.name}`, 900, 36, 16, '#9be15d', 'left', FONT_UI, true);
    else txt('POTION SLOT EMPTY', 900, 36, 15, P.muted, 'left', FONT_UI, true);
    const mm = String(Math.floor(state.runTime / 60)), ss = String(Math.floor(state.runTime % 60)).padStart(2, '0');
    txt(`${mm}:${ss}`, 1256, 36, 18, P.muted, 'right', FONT_UI, true);
  }

  function button(r, label, sub, colors) {
    ctx.fillStyle = colors.bg; rr(ctx, r.x, r.y, r.w, r.h, 12); ctx.fill();
    ctx.strokeStyle = colors.line; ctx.lineWidth = 3; rr(ctx, r.x, r.y, r.w, r.h, 12); ctx.stroke();
    let size = 24;
    ctx.font = `700 ${size}px ${FONT}`;
    while (size > 12 && ctx.measureText(label).width > r.w - 14) { size -= 1; ctx.font = `700 ${size}px ${FONT}`; }
    txt(label, r.x + r.w / 2, r.y + (sub ? r.h / 2 - (r.h >= 70 ? 4 : 8) : r.h / 2 + 10), size, colors.fg || '#fff4e0', 'center', FONT, true);
    if (sub) txt(sub, r.x + r.w / 2, r.y + r.h / 2 + (r.h >= 70 ? 24 : 16), r.h >= 70 ? 16 : 13.5, colors.sub || '#e8c9d8', 'center', FONT_UI, true);
  }

  function drawCombat(state) {
    const c = state.combat, run = state.run;
    drawBackground(state.time, c.kind === 'boss');
    topBar(state);
    txt(c.kind === 'boss' ? '★ FINAL BOSS ★' : c.kind === 'elite' ? 'ELITE BATTLE' : 'BATTLE', FIELD.width / 2, 92, 26, P.gold, 'center', FONT, true);
    txt(`Turn ${c.turn}`, 24, 92, 19, P.muted, 'left', FONT_UI, true);
    if (c.phase === 'enemy') txt('ENEMY TURN…', FIELD.width / 2, c.kind === 'boss' ? 96 : 148, 20, '#ff9a7a', 'center', FONT_UI, true);
    else if (c.targeting >= 0) txt('▶ CHOOSE A TARGET (click enemy, or press 1-3) ▶', FIELD.width / 2, c.kind === 'boss' ? 96 : 148, 20, P.gold, 'center', FONT_UI, true);

    // player (with a soft glow so the figure reads against the dark towers)
    ctx.save(); ctx.fillStyle = 'rgba(255,179,71,.16)'; ctx.beginPath(); ctx.arc(PLAYER_RECT.x + 95, PLAYER_RECT.y + 120, 118, 0, 7); ctx.fill(); ctx.restore();
    drawPlayerFigure(PLAYER_RECT, c.pHurt, state.time, c.pBlock);
    txt('YOU', PLAYER_RECT.x + 95, PLAYER_RECT.y - 12, 22, P.text, 'center', FONT, true);
    statusPills(PLAYER_RECT.x + 6, PLAYER_RECT.y + PLAYER_RECT.h + 8, [
      ['BLOCK', c.pBlock, '#7cc7ff'], ['STR', c.pStrength, '#ffb347'], ['VULN', c.pVuln, '#ff8a7a'], ['WEAK', c.pWeak, '#c9a3ff'], ['POISON', c.pPoison, '#9be15d']]);
    // log (two newest lines, in the clear strip above the potion button)
    c.log.slice(0, 2).forEach((ln, i) => txt(ln, 24, 426 + i * 20, 15, i === 0 ? '#ffe9c9' : '#c9a3b8'));

    // enemies
    c.enemies.forEach((e, i) => {
      const r = enemyRect(i, c.enemies.length, c.kind === 'boss');
      // intent bubble
      if (e.hp > 0) {
        const bw = 168, bx = r.x + r.w / 2 - bw / 2, by = r.y - 46;
        ctx.fillStyle = 'rgba(20,8,26,.9)'; rr(ctx, bx, by, bw, 36, 18); ctx.fill();
        ctx.strokeStyle = e.intent.kind === 'attack' ? '#ff6b5e' : e.intent.kind === 'debuff' ? '#c9a3ff' : e.intent.kind === 'buff' ? '#ffb347' : '#7cc7ff';
        ctx.lineWidth = 2.5; rr(ctx, bx, by, bw, 36, 18); ctx.stroke();
        const icon = e.intent.kind === 'attack' ? '⚔' : e.intent.kind === 'block' ? '🛡' : e.intent.kind === 'buff' ? '⬆' : '☠';
        txt(`${icon} ${e.intent.label}`, r.x + r.w / 2, by + 25, 17, '#fff4e0', 'center', FONT_UI, true);
      }
      drawEnemyFigure(e, r, state.time);
      txt(e.name, r.x + r.w / 2, r.y + r.h + 20, c.kind === 'boss' ? 24 : 19, e.hp > 0 ? '#fff4e0' : '#8a7280', 'center', FONT, true);
      bar(r.x + 8, r.y + r.h + 28, r.w - 16, 18, e.hp / e.maxHp, e.hp / e.maxHp > 0.3 ? '#e5534b' : '#ff8a5e');
      txt(`${Math.max(0, e.hp)}/${e.maxHp}`, r.x + r.w / 2, r.y + r.h + 43, 14, '#fff', 'center', FONT_UI, true);
      statusPills(r.x + 8, r.y + r.h + 52, [
        ['BLOCK', e.block, '#7cc7ff'], ['STR', e.strength, '#ffb347'], ['VULN', e.vuln, '#ff8a7a'], ['WEAK', e.weak, '#c9a3ff'], ['POISON', e.poison, '#9be15d']]);
      if (c.targeting >= 0 && e.hp > 0) { ctx.strokeStyle = P.gold; ctx.lineWidth = 4; ctx.setLineDash([10, 7]); rr(ctx, r.x - 6, r.y - 54, r.w + 12, r.h + 130, 14); ctx.stroke(); ctx.setLineDash([]); }
    });

    // energy orb (label inside, pips under the number; nothing above it)
    const ex = 640, ey = 463;
    ctx.beginPath(); ctx.arc(ex, ey, 27, 0, 7); ctx.fillStyle = '#3a2410'; ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = P.energy; ctx.stroke();
    txt(`${c.energy}/${c.maxEnergy}`, ex, ey + 1, 20, P.energy, 'center', FONT_UI, true);
    for (let i = 0; i < c.maxEnergy; i++) { ctx.beginPath(); ctx.arc(ex - 13 + i * 13, ey + 16, 4, 0, 7); ctx.fillStyle = i < c.energy ? P.energy : P.energyEmpty; ctx.fill(); }
    txt('ENERGY', ex, ey - 34, 12, P.energy, 'center', FONT_UI, true);
    // (boss/enemy pills sit above this; the label is small and the orb reads on its own)

    // potion button
    button(BTN.potion, run.potion ? 'POTION (Q)' : 'POTION', run.potion ? run.potion.desc : 'empty slot', { bg: run.potion ? '#2f4a1e' : '#241a1a', line: run.potion ? '#9be15d' : '#6e5468' });
    button(BTN.endTurn, 'END TURN', 'key E', { bg: '#5a1f3d', line: P.gold });
    // piles
    button(BTN.deckPile, `DRAW ${c.drawPile.length}`, 'Deck (D)', { bg: '#1d1226', line: '#7a4a6e' });
    button(BTN.discardPile, `DISC ${c.discard.length}`, '', { bg: '#1d1226', line: '#7a4a6e' });
    // hand
    c.hand.forEach((inst, i) => {
      const r = handCardRect(i, c.hand.length);
      const hover = inRect(r, state.mouseX, state.mouseY);
      const d = eff(inst);
      drawCard(inst, r, { lift: hover ? -16 : 0, affordable: c.energy >= d.cost, selected: c.targeting === i });
      txt(`${i + 1}`, r.x + 14, (hover ? HAND_Y - 16 : HAND_Y) + r.h - 8, 15, P.gold, 'left', FONT_UI, true);
    });
    if (c.hand.length === 0) txt('Hand empty — END TURN', FIELD.width / 2, HAND_Y + 110, 22, P.muted, 'center', FONT_UI, true);
  }

  function nodeIcon(type, cx, cy, s) {
    ctx.save(); ctx.lineCap = 'round';
    if (type === 'battle') { ctx.strokeStyle = '#ff9a7a'; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.moveTo(cx - s * 0.34, cy + s * 0.38); ctx.lineTo(cx + s * 0.38, cy - s * 0.4); ctx.stroke(); ctx.beginPath(); ctx.moveTo(cx - s * 0.42, cy + s * 0.16); ctx.lineTo(cx - s * 0.08, cy + s * 0.48); ctx.stroke(); ctx.fillStyle = '#ff9a7a'; ctx.beginPath(); ctx.arc(cx + s * 0.42, cy - s * 0.44, 3, 0, 7); ctx.fill(); }
    else if (type === 'elite') { drawIcon('burst', cx, cy, s * 1.1, '#ff6b5e'); }
    else if (type === 'rest') { drawIcon('flame', cx, cy, s * 0.9, '#ffb347'); }
    else if (type === 'shop') { txt('$', cx, cy + s * 0.34, s * 0.95, P.gold, 'center', FONT, true); }
    else if (type === 'event') { txt('?', cx, cy + s * 0.34, s * 0.95, '#c9a3ff', 'center', FONT, true); }
    else { txt('★', cx, cy + s * 0.36, s * 1.0, '#ff4d6d', 'center', FONT_UI, true); }
    ctx.restore();
  }
  const NODE_LABEL = { battle: 'BATTLE', elite: 'ELITE', rest: 'REST', shop: 'SHOP', event: 'EVENT', boss: 'BOSS' };
  const NODE_COLOR = { battle: '#c9403d', elite: '#ff6b5e', rest: '#3d8a4f', shop: '#b8860b', event: '#6d3fc0', boss: '#8a1030' };

  function drawMap(state) {
    drawBackground(state.time, false);
    topBar(state);
    txt('EMBER SPIRE', FIELD.width / 2, 102, 40, '#fff4e0', 'center', FONT, true);
    txt('Choose your path — climb to the Tyrant. Click a glowing node.', FIELD.width / 2, 130, 19, P.muted, 'center');
    const run = state.run;
    const byId = Object.fromEntries(run.map.map((n) => [n.id, n]));
    const cur = run.current ? byId[run.current] : null;
    const reachIds = new Set(!cur ? run.map.filter((n) => n.row === 0).map((n) => n.id) : cur.links);
    for (const n of run.map) for (const lid of n.links) {
      const a = nodeCenter(n), b = nodeCenter(byId[lid]);
      const hot = run.current === n.id;
      ctx.strokeStyle = hot ? 'rgba(242,193,78,.9)' : 'rgba(201,163,184,.22)';
      ctx.lineWidth = hot ? 4 : 2.5;
      ctx.setLineDash(hot ? [] : [7, 7]);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.setLineDash([]);
    }
    for (const n of run.map) {
      const c = nodeCenter(n);
      const isCurrent = run.current === n.id;
      const isReach = reachIds.has(n.id) && !n.visited;
      const R = n.type === 'boss' ? 32 : 24;
      if (isReach) {
        ctx.beginPath(); ctx.arc(c.x, c.y, R + 9 + Math.sin(state.time * 4) * 2.5, 0, 7);
        ctx.strokeStyle = P.gold; ctx.lineWidth = 3.5; ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(c.x, c.y, R + 4, 0, 7); ctx.fillStyle = NODE_COLOR[n.type]; ctx.globalAlpha = n.visited ? 0.4 : 0.25; ctx.fill(); ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.arc(c.x, c.y, R, 0, 7); ctx.fillStyle = n.visited ? '#3a2a3a' : '#241432'; ctx.fill();
      ctx.lineWidth = isCurrent || isReach ? 4.5 : 3; ctx.strokeStyle = isCurrent || isReach ? P.gold : NODE_COLOR[n.type]; ctx.stroke();
      nodeIcon(n.type, c.x, c.y, R * 0.82);
      // label beside the node, never under the next row's node
      const lx = c.x + R + 12, anchor = n.col === 2 ? 'right' : 'left';
      const tx = n.col === 2 ? c.x - R - 12 : lx;
      txt(NODE_LABEL[n.type], tx, c.y + 5, 14, n.visited ? '#8a7280' : '#fff4e0', anchor, FONT_UI, true);
      if (isCurrent) txt('▼ YOU', c.x, c.y - R - 12, 15, P.gold, 'center', FONT_UI, true);
      if (n.visited) { ctx.strokeStyle = '#c9a3b8'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(c.x - 9, c.y); ctx.lineTo(c.x - 3, c.y + 7); ctx.lineTo(c.x + 10, c.y - 8); ctx.stroke(); }
    }
    txt('▲ you start at the bottom row', 640, 694, 15, P.muted, 'center', FONT_UI, true);
    button(BTN.deckPile, `DECK ${run.deck.length}`, 'view (D)', { bg: '#1d1226', line: '#7a4a6e' });
    txt('Defeat VEXHAR at the top. Rest heals or upgrades. Elites pay double gold + a potion.', FIELD.width / 2, 712, 15, P.muted, 'center');
  }

  function drawTitle(state, best) {
    drawBackground(state.time, true);
    txt('EMBER SPIRE', FIELD.width / 2, 196, 82, '#fff4e0', 'center', FONT, true);
    txt('A roguelike deckbuilder — climb, fight, draft, survive.', FIELD.width / 2, 232, 23, '#e8c9d8', 'center', FONT_UI);
    // sample cards fan
    const demo = [{ id: 'nova', up: false }, { id: 'aegis', up: true }, { id: 'strike', up: false }];
    demo.forEach((inst, i) => {
      const r = handCardRect(i, 3);
      drawCard(inst, { x: r.x, y: 300, w: r.w, h: r.h }, {});
    });
    button(BTN.titleStart, '▶ START RUN', 'or press Space', { bg: '#7a2b3d', line: P.gold });
    txt('Click cards to play them, click an enemy to target. Keys: 1-5 play · E end turn · Q potion · D deck · Esc pause', FIELD.width / 2, 652, 17, P.muted, 'center');
    txt(`Best floors cleared: ${best}`, FIELD.width / 2, 682, 17, P.gold, 'center', FONT_UI, true);
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(20,10,28,.92)'; rr(ctx, x, y, w, h, 16); ctx.fill();
    ctx.strokeStyle = '#7a4a6e'; ctx.lineWidth = 3; rr(ctx, x, y, w, h, 16); ctx.stroke();
  }
  function fmtTime(s) { return `${Math.floor(s / 60)}m ${String(Math.floor(s % 60)).padStart(2, '0')}s`; }
  function runStats(state, win) {
    const run = state.run;
    const cur = run.current ? run.map.find((n) => n.id === run.current) : null;
    const floor = cur ? cur.row + 1 : 0;
    return [
      win ? 'The Tyrant falls. The Spire is yours.' : 'The embers scatter. The climb ends here.',
      `Time: ${fmtTime(state.runTime)}    Floors reached: ${floor} / 8`,
      `Combats won: ${run.combatsWon}    Elites slain: ${run.elitesSlain}    Foes felled: ${run.kills}`,
      `Deck size: ${run.deck.length} cards    Gold left: ${run.gold}    HP left: ${run.hp}/${run.maxHp}`,
    ];
  }

  function drawReward(state) {
    drawBackground(state.time, false); topBar(state);
    txt('VICTORY!', FIELD.width / 2, 150, 54, P.gold, 'center', FONT, true);
    txt(`+${state.reward.gold} gold — choose 1 card to add to your deck`, FIELD.width / 2, 190, 23, '#fff4e0', 'center');
    state.reward.choices.forEach((id, i) => drawCard({ id, up: false }, rewardCardRect(i), {}));
    button(BTN.skipReward, 'SKIP CARD', `take only the gold`, { bg: '#33203a', line: '#7a4a6e' });
    if (state.reward.potion) button(BTN.potion, 'TAKE POTION', state.reward.potion.name, { bg: '#2f4a1e', line: '#9be15d' });
  }

  function drawRest(state) {
    drawBackground(state.time, false); topBar(state);
    panel(240, 130, 800, 562);
    txt('REST SITE', FIELD.width / 2, 200, 48, '#fff4e0', 'center', FONT, true);
    // campfire
    drawIcon('flame', 640, 280, 92, '#ffb347');
    txt('A moment of quiet above the ash.', FIELD.width / 2, 350, 20, P.muted, 'center');
    const healAmt = Math.ceil(state.run.maxHp * 0.3);
    button(BTN.restHeal, 'HEAL', `restore ${healAmt} HP (${state.run.hp} → ${Math.min(state.run.maxHp, state.run.hp + healAmt)})`, { bg: '#23402a', line: '#7ee081' });
    button(BTN.restUpgrade, 'UPGRADE', 'improve 1 card, forever', { bg: '#33203a', line: P.gold });
    button(BTN.leave, 'LEAVE', '', { bg: '#241432', line: '#7a4a6e' });
  }

  function deckList(state, title, subtitle, interactive) {
    drawBackground(state.time, false); topBar(state);
    txt(title, FIELD.width / 2, 104, 36, '#fff4e0', 'center', FONT, true);
    txt(subtitle, FIELD.width / 2, 130, 18, P.muted, 'center');
    const deck = state.run.deck;
    const pages = Math.max(1, Math.ceil(deck.length / LIST_PAGE));
    const start = state.page * LIST_PAGE;
    const rows = deck.slice(start, start + LIST_PAGE);
    rows.forEach((inst, i) => {
      const r = listRowRect(i); const d = eff(inst);
      const hover = interactive && !inst.up && inRect(r, state.mouseX, state.mouseY);
      ctx.fillStyle = hover ? '#3a2247' : 'rgba(20,10,28,.9)'; rr(ctx, r.x, r.y, r.w, r.h, 9); ctx.fill();
      ctx.strokeStyle = inst.up ? P.gold : '#7a4a6e'; ctx.lineWidth = 2.5; rr(ctx, r.x, r.y, r.w, r.h, 9); ctx.stroke();
      ctx.fillStyle = TYPE_COLOR[d.type]; rr(ctx, r.x + 6, r.y + 5, 10, r.h - 10, 5); ctx.fill();
      ctx.beginPath(); ctx.arc(r.x + 44, r.y + r.h / 2, 15, 0, 7); ctx.fillStyle = '#ffb347'; ctx.fill();
      txt(String(d.cost), r.x + 44, r.y + r.h / 2 + 6, 17, '#3a1802', 'center', FONT_UI, true);
      txt(d.name, r.x + 72, r.y + 27, 20, '#fff4e0', 'left', FONT, true);
      if (inst.up) txt('★ UPGRADED', r.x + 280, r.y + 27, 15, P.gold, 'left', FONT_UI, true);
      txt(d.text, r.x + 480, r.y + 27, 17, '#e8c9d8', 'left', FONT_UI, true);
      txt(d.type.toUpperCase(), r.x + r.w - 16, r.y + 27, 14, '#c9a3b8', 'right', FONT_UI, true);
    });
    if (pages > 1) button(BTN_NEXT, `NEXT PAGE ${state.page + 1}/${pages}`, '', { bg: '#33203a', line: P.gold });
    txt(`page ${state.page + 1} of ${pages} · ${deck.length} cards`, 240, 672, 15, P.muted, 'left', FONT_UI, true);
  }

  function drawUpgrade(state) {
    deckList(state, 'CHOOSE A CARD TO UPGRADE', 'Upgraded cards hit harder or cost less — permanently. Click a row.', true);
    button(BTN.leave, 'LEAVE', '', { bg: '#241432', line: '#7a4a6e' });
  }

  function drawShop(state) {
    if (state.shopRemoving) {
      deckList(state, 'REMOVE A CARD — 75 GOLD', 'Click a card to remove it from your deck forever.', true);
      button(BTN.leave, 'BACK', '', { bg: '#241432', line: '#7a4a6e' });
      return;
    }
    drawBackground(state.time, false); topBar(state);
    txt('ASHEN MERCHANT', FIELD.width / 2, 110, 44, P.gold, 'center', FONT, true);
    txt(`"Fine wares, climber. Gold: ${state.run.gold}"`, FIELD.width / 2, 144, 20, P.muted, 'center');
    const s = state.shop;
    s.items.forEach((it, i) => {
      const r = { x: 180 + i * 320, y: 230, w: 190, h: 262 };
      drawCard({ id: it.id, up: false }, r, { price: it.sold ? null : it.price, sold: it.sold, affordable: true });
      if (!it.sold && state.run.gold < it.price) txt('NOT ENOUGH GOLD', r.x + r.w / 2, r.y + r.h + 24, 15, '#ff9a8a', 'center', FONT_UI, true);
    });
    const canPot = !s.potionSold && !state.run.potion && state.run.gold >= s.potionPrice;
    button({ x: 180, y: 530, w: 300, h: 54 }, s.potionSold ? 'POTION SOLD' : `POTION ${s.potionPrice}G`, state.run.potion ? 'slot full' : s.potion.desc, { bg: canPot ? '#2f4a1e' : '#33203a', line: canPot ? '#9be15d' : '#7a4a6e' });
    button({ x: 800, y: 530, w: 300, h: 54 }, s.removed ? 'REMOVAL USED' : 'CARD REMOVAL 75G', s.removed ? 'once per shop' : 'thin your deck', { bg: '#33203a', line: '#7a4a6e' });
    button(BTN.leave, 'LEAVE', '', { bg: '#241432', line: '#7a4a6e' });
  }

  function drawEvent(state) {
    drawBackground(state.time, false); topBar(state);
    panel(190, 140, 900, 470);
    txt(state.event.title.toUpperCase(), FIELD.width / 2, 210, 40, '#fff4e0', 'center', FONT, true);
    ctx.font = `20px ${FONT_UI}`;
    wrap(ctx, state.event.body, 760).forEach((ln, i) => txt(ln, FIELD.width / 2, 258 + i * 30, 20, P.muted, 'center'));
    if (!state.event.done) {
      state.event.choices.forEach((ch, i) => button({ x: 240 + i * 420, y: 420, w: 380, h: 92 }, '', '', { bg: '#33203a', line: P.gold }));
      state.event.choices.forEach((ch, i) => {
        const r = { x: 240 + i * 420, y: 420, w: 380, h: 92 };
        ctx.font = `700 21px ${FONT}`;
        wrap(ctx, ch.label, 340).slice(0, 3).forEach((ln, li) => txt(ln, r.x + r.w / 2, r.y + 44 + li * 26, 21, '#fff4e0', 'center', FONT, true));
      });
    } else {
      if (state.eventMsg) txt(state.eventMsg, FIELD.width / 2, 446, 22, '#7ee081', 'center', FONT_UI, true);
      txt('Click to continue.', FIELD.width / 2, 486, 20, P.gold, 'center', FONT_UI, true);
    }
  }

  function drawDeckView(state) {
    deckList(state, 'YOUR DECK', 'Click anywhere (except NEXT PAGE) to go back.', false);
  }

  function drawEnd(state, win) {
    drawBackground(state.time, win);
    panel(290, 150, 700, 470);
    txt(win ? '★ VICTORY ★' : 'DEFEAT', FIELD.width / 2, 250, 64, win ? P.gold : '#ff6b5e', 'center', FONT, true);
    runStats(state, win).forEach((ln, i) => txt(ln, FIELD.width / 2, 320 + i * 38, i === 0 ? 21 : 19, i === 0 ? '#e8c9d8' : P.text, 'center'));
    button(BTN.again, '▶ NEW RUN', 'or press Space', { bg: '#7a2b3d', line: P.gold });
  }

  function draw(state, best) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = P.backdrop; ctx.fillRect(0, 0, canvas.width, canvas.height);
    const shx = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 8 : 0;
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x + shx * view.scale, view.y);
    switch (state.screen) {
      case SCREEN_TITLE: drawTitle(state, best); break;
      case SCREEN_MAP: drawMap(state); break;
      case SCREEN_COMBAT: drawCombat(state); break;
      case SCREEN_REWARD: drawReward(state); break;
      case SCREEN_REST: drawRest(state); break;
      case SCREEN_UPGRADE: drawUpgrade(state); break;
      case SCREEN_SHOP: drawShop(state); break;
      case SCREEN_EVENT: drawEvent(state); break;
      case SCREEN_DECK: drawDeckView(state); break;
      case SCREEN_WIN: drawEnd(state, true); break;
      case SCREEN_LOSE: drawEnd(state, false); break;
      default: drawTitle(state, best);
    }
    // floaters
    for (const f of state.floaters) {
      ctx.globalAlpha = Math.max(0, 1 - f.t / 1.1);
      txt(f.text, f.x + (f.t * 12 % 6), f.y - f.t * 46, 24, f.color, 'center', FONT, true);
      ctx.globalAlpha = 1;
    }
    if (state.paused) {
      ctx.fillStyle = 'rgba(8,3,14,.72)'; ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      panel(340, 230, 600, 260);
      txt('PAUSED', FIELD.width / 2, 310, 48, '#fff4e0', 'center', FONT, true);
      txt('The Spire waits.', FIELD.width / 2, 350, 20, P.muted, 'center');
      button(BTN.resume, 'RESUME', 'Esc / P', { bg: '#7a2b3d', line: P.gold });
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toLogical };
}
