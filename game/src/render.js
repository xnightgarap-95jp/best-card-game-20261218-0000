// Ember Ledger — all drawing. One 1280x720 logical table, scaled to fit
// the window. Cards are drawn, never loaded: parchment face, suit-coloured
// frame, a big suit silhouette, cost orb top-left, power huge at centre.
// drawGame returns the click targets it painted, so input.js never has to
// guess where anything is.

import { SUITS, SUIT_ORDER, namedCard } from './deck.js';
import { scoreLaneSide } from './rules.js';

export const TABLE_WIDTH = 1280;
export const TABLE_HEIGHT = 720;

const INK = '#f3e9d2';
const GOLD = '#d9a441';
const PANEL = 'rgba(16, 26, 30, 0.88)';
const SERIF = "Georgia, 'DejaVu Serif', serif";
const SANS = "'DejaVu Sans', Verdana, sans-serif";

const TRAIT_SHORT = {
  surge: 'Surge +2 favoured',
  spark: 'Spark: deal 1',
  draw: 'Draw 1 card',
  mend: 'Mend: +1 life',
  ward: 'Ward: lane -2 dmg',
};

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PANEL;
  roundedRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(217, 164, 65, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function centredText(ctx, text, x, y, font, color) {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

// The four suit silhouettes, drawn as paths so shape alone identifies them.
export function drawSuitIcon(ctx, suitId, cx, cy, size, color) {
  const s = size / 2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.beginPath();
  if (suitId === 'ember') {
    ctx.moveTo(0, -s);
    ctx.bezierCurveTo(s * 0.9, -s * 0.1, s * 0.75, s * 0.7, 0, s);
    ctx.bezierCurveTo(-s * 0.75, s * 0.7, -s * 0.9, -s * 0.1, 0, -s);
  } else if (suitId === 'tide') {
    ctx.moveTo(0, -s);
    ctx.bezierCurveTo(s * 0.85, s * 0.25, s * 0.8, s * 0.55, s * 0.55, s * 0.8);
    ctx.arc(0, s * 0.35, s * 0.62, 0.35, Math.PI - 0.35);
    ctx.bezierCurveTo(-s * 0.8, s * 0.55, -s * 0.85, s * 0.25, 0, -s);
  } else if (suitId === 'grove') {
    ctx.moveTo(-s * 0.7, s * 0.85);
    ctx.bezierCurveTo(-s * 0.75, -s * 0.5, s * 0.1, -s * 0.95, s * 0.85, -s * 0.9);
    ctx.bezierCurveTo(s * 0.8, s * 0.45, s * 0.05, s * 0.9, -s * 0.7, s * 0.85);
  } else {
    ctx.moveTo(s * 0.35, -s);
    ctx.lineTo(-s * 0.55, s * 0.25);
    ctx.lineTo(-s * 0.02, s * 0.25);
    ctx.lineTo(-s * 0.35, s);
    ctx.lineTo(s * 0.6, -s * 0.28);
    ctx.lineTo(s * 0.05, -s * 0.28);
    ctx.closePath();
  }
  ctx.fill();
  if (suitId === 'grove') {
    ctx.strokeStyle = 'rgba(10, 40, 18, 0.65)';
    ctx.lineWidth = Math.max(1.5, size * 0.05);
    ctx.beginPath();
    ctx.moveTo(-s * 0.62, s * 0.78);
    ctx.quadraticCurveTo(0, 0, s * 0.72, -s * 0.8);
    ctx.stroke();
  }
  ctx.restore();
}

// One face-up card. `lift` raises it (selected), `dim` greys it
// (unaffordable), `flip` squashes it horizontally mid-flip.
export function drawCardFace(ctx, card, x, y, w, h, options = {}) {
  const suit = SUITS[card.suit];
  const lift = options.lift ?? 0;
  const flip = options.flip ?? 1;
  ctx.save();
  ctx.translate(x + w / 2, y - lift + h / 2);
  ctx.scale(Math.max(0.08, Math.abs(flip)), 1);
  ctx.translate(-w / 2, -h / 2);

  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = options.selected ? 22 : 10;
  ctx.shadowOffsetY = 5;
  const face = ctx.createLinearGradient(0, 0, 0, h);
  face.addColorStop(0, '#fdf6e3');
  face.addColorStop(1, suit.pale);
  ctx.fillStyle = face;
  roundedRect(ctx, 0, 0, w, h, w * 0.09);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.lineWidth = options.selected ? 5 : 3.5;
  ctx.strokeStyle = options.selected ? GOLD : suit.deep;
  ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = suit.color;
  roundedRect(ctx, 5, 5, w - 10, h - 10, w * 0.07);
  ctx.stroke();

  // Cost orb, top-left; suit icon top-right.
  const orbR = w * 0.145;
  ctx.fillStyle = options.unaffordable ? '#b03a2e' : '#1d4e6b';
  ctx.beginPath();
  ctx.arc(orbR + 6, orbR + 6, orbR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.stroke();
  centredText(ctx, String(card.cost), orbR + 6, orbR + 7, `bold ${orbR * 1.25}px ${SANS}`, '#ffffff');
  drawSuitIcon(ctx, card.suit, w - orbR - 4, orbR + 6, orbR * 1.7, suit.color);

  // Name below the cost orb row, up to two lines, never under the orb.
  const nameSize = w * 0.112;
  ctx.font = `bold ${nameSize}px ${SERIF}`;
  const words = card.name.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    if (ctx.measureText(`${line} ${word}`.trim()).width > w - 14 && line) {
      lines.push(line);
      line = word;
    } else {
      line = `${line} ${word}`.trim();
    }
  }
  lines.push(line);
  const nameTop = orbR * 2 + 10;
  lines.slice(0, 2).forEach((text, i) => {
    centredText(ctx, text, w / 2, nameTop + i * nameSize * 1.1, `bold ${nameSize}px ${SERIF}`, '#2a1d10');
  });

  // Big suit silhouette with the power number over its base. Sized off
  // the shorter side so small lane/intent cards keep name and trait clear.
  drawSuitIcon(ctx, card.suit, w / 2, h * 0.62, Math.min(w * 0.52, h * 0.34), suit.color);
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 5;
  const powerSize = Math.min(w * 0.32, h * 0.23);
  centredText(ctx, String(card.power), w / 2, h * 0.72, `bold ${powerSize}px ${SANS}`, '#ffffff');
  ctx.restore();

  // Trait line clear of the suit band along the bottom.
  centredText(ctx, TRAIT_SHORT[card.trait], w / 2, h * 0.855, `${w * 0.082}px ${SANS}`, '#4a3820');
  ctx.fillStyle = suit.deep;
  roundedRect(ctx, 5, h - h * 0.075 - 4, w - 10, h * 0.075, 4);
  ctx.fill();
  centredText(ctx, suit.name.toUpperCase(), w / 2, h - h * 0.037 - 4, `bold ${Math.max(8, w * 0.08)}px ${SANS}`, '#ffffff');

  if (options.dim) {
    ctx.fillStyle = 'rgba(20, 24, 28, 0.45)';
    roundedRect(ctx, 0, 0, w, h, w * 0.09);
    ctx.fill();
  }
  ctx.restore();
}

function drawCardBack(ctx, x, y, w, h) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 4;
  const back = ctx.createLinearGradient(x, y, x + w, y + h);
  back.addColorStop(0, '#274b5c');
  back.addColorStop(1, '#12262f');
  ctx.fillStyle = back;
  roundedRect(ctx, x, y, w, h, w * 0.1);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(217,164,65,0.5)';
  ctx.lineWidth = 1;
  roundedRect(ctx, x + 6, y + 6, w - 12, h - 12, w * 0.08);
  ctx.stroke();
  drawSuitIcon(ctx, 'ember', x + w / 2, y + h / 2, w * 0.55, 'rgba(255,150,90,0.9)');
  ctx.restore();
}

function drawTableBackground(ctx) {
  const bg = ctx.createRadialGradient(640, 340, 120, 640, 360, 900);
  bg.addColorStop(0, '#1d3a3a');
  bg.addColorStop(0.6, '#14292c');
  bg.addColorStop(1, '#0a171b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, TABLE_WIDTH, TABLE_HEIGHT);
  // Faint ledger ruling across the felt.
  ctx.strokeStyle = 'rgba(243,233,210,0.05)';
  ctx.lineWidth = 1;
  for (let y = 40; y < TABLE_HEIGHT; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(TABLE_WIDTH, y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(217,164,65,0.35)';
  ctx.lineWidth = 3;
  ctx.strokeRect(6, 6, TABLE_WIDTH - 12, TABLE_HEIGHT - 12);
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, font, color) {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const words = text.split(' ');
  let line = '';
  let cursorY = y;
  for (const word of words) {
    if (ctx.measureText(`${line} ${word}`.trim()).width > maxWidth && line) {
      ctx.fillText(line, x, cursorY);
      cursorY += lineHeight;
      line = word;
    } else {
      line = `${line} ${word}`.trim();
    }
  }
  if (line) ctx.fillText(line, x, cursorY);
  return cursorY + lineHeight;
}

function drawLifeBlock(ctx, x, y, w, label, life, color) {
  if (label) centredText(ctx, label, x + w / 2, y, `bold 15px ${SANS}`, INK);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundedRect(ctx, x + 14, y + 16, w - 28, 26, 8);
  ctx.fill();
  const fraction = Math.max(0, Math.min(1, life / 20));
  ctx.fillStyle = color;
  if (fraction > 0) {
    roundedRect(ctx, x + 14, y + 16, (w - 28) * fraction, 26, 8);
    ctx.fill();
  }
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.85)';
  ctx.shadowBlur = 4;
  centredText(ctx, `${life} LIFE`, x + w / 2, y + 30, `bold 19px ${SANS}`, '#ffffff');
  ctx.restore();
}

function drawSidePanels(ctx, state, hits) {
  // Left: both life totals, energy, and the counter cycle.
  panel(ctx, 16, 14, 168, 692);
  drawSuitIcon(ctx, 'ember', 100, 58, 52, '#ff8a5c');
  centredText(ctx, 'THE KEEPER', 100, 100, `bold 16px ${SERIF}`, INK);
  drawLifeBlock(ctx, 16, 112, 168, '', state.foeLife, '#c0392b');

  centredText(ctx, 'COUNTERS', 100, 232, `bold 14px ${SANS}`, GOLD);
  const cycle = ['ember', 'tide', 'grove', 'storm'];
  cycle.forEach((suitId, i) => {
    const cy = 262 + i * 44;
    drawSuitIcon(ctx, suitId, 62, cy, 30, SUITS[suitId].color);
    centredText(ctx, 'beats', 100, cy, `12px ${SANS}`, 'rgba(243,233,210,0.75)');
    drawSuitIcon(ctx, cycle[(i + 1) % 4], 138, cy, 30, SUITS[cycle[(i + 1) % 4]].color);
  });
  centredText(ctx, 'counter = +2 power', 100, 446, `12px ${SANS}`, 'rgba(243,233,210,0.75)');

  centredText(ctx, 'YOU', 100, 486, `bold 16px ${SERIF}`, INK);
  drawLifeBlock(ctx, 16, 500, 168, '', state.playerLife, '#2e9e5b');
  centredText(ctx, 'ENERGY', 100, 566, `bold 14px ${SANS}`, GOLD);
  for (let i = 0; i < state.maxEnergy; i += 1) {
    const cx = 100 + (i - (state.maxEnergy - 1) / 2) * 26;
    ctx.fillStyle = i < state.energy ? '#ffd94d' : 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.arc(cx, 592, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  centredText(ctx, `${state.energy} / ${state.maxEnergy}`, 100, 622, `bold 16px ${SANS}`, INK);
  centredText(ctx, 'pair +3 · run +2/step', 100, 656, `12px ${SANS}`, 'rgba(243,233,210,0.75)');
  centredText(ctx, 'favoured suit +2', 100, 676, `12px ${SANS}`, 'rgba(243,233,210,0.75)');

  // Right: round, score, intent, log, buttons.
  panel(ctx, 1096, 14, 168, 692);
  centredText(ctx, 'EMBER', 1180, 44, `bold 24px ${SERIF}`, GOLD);
  centredText(ctx, 'LEDGER', 1180, 72, `bold 24px ${SERIF}`, GOLD);
  centredText(ctx, `ROUND ${state.round}`, 1180, 116, `bold 20px ${SANS}`, INK);
  centredText(ctx, 'LANES WON', 1180, 152, `bold 13px ${SANS}`, 'rgba(243,233,210,0.8)');
  centredText(ctx, `${state.lanesWonPlayer} — ${state.lanesWonFoe}`, 1180, 182, `bold 30px ${SANS}`, INK);
  centredText(ctx, 'you      keeper', 1180, 206, `11px ${SANS}`, 'rgba(243,233,210,0.7)');

  centredText(ctx, 'KEEPER INTENT', 1180, 244, `bold 13px ${SANS}`, '#ff9d7a');
  wrapText(ctx, state.intentText, 1180, 272, 146, 19, `13px ${SANS}`, INK);

  centredText(ctx, 'LEDGER LOG', 1180, 396, `bold 13px ${SANS}`, GOLD);
  state.log.slice(-4).forEach((entry, i) => {
    wrapText(ctx, entry, 1180, 424 + i * 34, 146, 15, `11.5px ${SANS}`, 'rgba(243,233,210,0.82)');
  });

  const endTurn = { id: 'end-turn', x: 1112, y: 572, w: 136, h: 52 };
  ctx.fillStyle = state.screen === 'table' ? '#b3541e' : 'rgba(255,255,255,0.1)';
  roundedRect(ctx, endTurn.x, endTurn.y, endTurn.w, endTurn.h, 12);
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.stroke();
  centredText(ctx, 'END TURN', 1180, 598, `bold 19px ${SANS}`, '#ffffff');
  hits.push(endTurn);

  const mute = { id: 'mute', x: 1112, y: 636, w: 136, h: 40 };
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  roundedRect(ctx, mute.x, mute.y, mute.w, mute.h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(217,164,65,0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  centredText(ctx, state.muted ? 'SOUND: OFF' : 'SOUND: ON', 1180, 656, `bold 14px ${SANS}`, INK);
  hits.push(mute);
}

function drawFoeRow(ctx, state, now) {
  centredText(ctx, 'KEEPER HAND', 300, 30, `bold 14px ${SANS}`, 'rgba(243,233,210,0.85)');
  for (let i = 0; i < state.foeHandCount; i += 1) {
    drawCardBack(ctx, 216 + i * 82, 44, 72, 76);
  }
  if (state.intent) {
    const suit = SUITS[state.intent.card.suit];
    centredText(ctx, `INTENT → LANE ${state.intent.laneIndex + 1}`, 880, 30, `bold 16px ${SANS}`, '#ff9d7a');
    const pulse = 0.5 + 0.5 * Math.sin(now / 280);
    ctx.save();
    ctx.shadowColor = `rgba(255,120,60,${0.45 + pulse * 0.4})`;
    ctx.shadowBlur = 18 + pulse * 12;
    drawCardFace(ctx, state.intent.card, 818, 40, 76, 90, {});
    ctx.restore();
    ctx.strokeStyle = '#ff8a5c';
    ctx.lineWidth = 3;
    roundedRect(ctx, 818, 40, 76, 90, 10);
    ctx.stroke();
    centredText(ctx, suit.name, 980, 66, `bold 17px ${SERIF}`, suit.color);
    centredText(ctx, 'counter it!', 980, 92, `14px ${SANS}`, INK);
  }
}

function drawLanes(ctx, state, now, hits) {
  const laneW = 288;
  const laneY = 136;
  const laneH = 348;
  state.lanes.forEach((lane, laneIndex) => {
    const x = 196 + laneIndex * (laneW + 12);
    const isTarget = state.selectedLane === laneIndex && state.selectedCard >= 0;
    const isIntentLane = state.intent && state.intent.laneIndex === laneIndex;
    ctx.fillStyle = isTarget ? 'rgba(217,164,65,0.16)' : 'rgba(10,20,24,0.55)';
    roundedRect(ctx, x, laneY, laneW, laneH, 16);
    ctx.fill();
    ctx.strokeStyle = isTarget ? GOLD : isIntentLane ? 'rgba(255,138,92,0.85)' : 'rgba(243,233,210,0.25)';
    ctx.lineWidth = isTarget || isIntentLane ? 3 : 1.5;
    ctx.stroke();
    hits.push({ id: 'lane', laneIndex, x, y: laneY, w: laneW, h: laneH });

    const favoured = SUITS[lane.favours];
    centredText(ctx, `LANE ${laneIndex + 1}`, x + 52, laneY + 20, `bold 17px ${SERIF}`, INK);
    drawSuitIcon(ctx, lane.favours, x + 118, laneY + 20, 26, favoured.color);
    centredText(ctx, `${favoured.name} +2`, x + 196, laneY + 20, `bold 16px ${SANS}`, favoured.color);

    const cardW = 86;
    const cardH = 112;
    const slotX = (slot) => x + 14 + slot * (cardW + 6);
    for (let slot = 0; slot < 3; slot += 1) {
      ctx.strokeStyle = 'rgba(243,233,210,0.18)';
      ctx.lineWidth = 1.5;
      roundedRect(ctx, slotX(slot), laneY + 40, cardW, cardH, 9);
      ctx.stroke();
      roundedRect(ctx, slotX(slot), laneY + 218, cardW, cardH, 9);
      ctx.stroke();
    }
    lane.foe.forEach((card, slot) => {
      const age = Math.min(1, (now - (card.playedAt || 0)) / 320);
      drawCardFace(ctx, card, slotX(slot), laneY + 40, cardW, cardH, { flip: age });
    });
    lane.player.forEach((card, slot) => {
      const age = Math.min(1, (now - (card.playedAt || 0)) / 320);
      drawCardFace(ctx, card, slotX(slot), laneY + 218, cardW, cardH, { flip: age });
    });

    const mine = scoreLaneSide(lane.player, lane.foe, lane.favours);
    const theirs = scoreLaneSide(lane.foe, lane.player, lane.favours);
    centredText(ctx, String(theirs.total), x + laneW / 2 - 52, laneY + 182, `bold 34px ${SANS}`, '#ff9d7a');
    centredText(ctx, 'VS', x + laneW / 2, laneY + 182, `bold 17px ${SERIF}`, GOLD);
    centredText(ctx, String(mine.total), x + laneW / 2 + 52, laneY + 182, `bold 34px ${SANS}`, '#8fe3a8');
    const short = (n) => n.replace('favoured', 'fav').replace('counter', 'ctr');
    const notes = [...theirs.notes.map((n) => `K ${short(n)}`), ...mine.notes.map((n) => `You ${short(n)}`)].join(' · ');
    if (notes) {
      let noteSize = 12;
      ctx.font = `${noteSize}px ${SANS}`;
      while (ctx.measureText(notes).width > laneW - 16 && noteSize > 8) {
        noteSize -= 1;
        ctx.font = `${noteSize}px ${SANS}`;
      }
      centredText(ctx, notes, x + laneW / 2, laneY + 206, `${noteSize}px ${SANS}`, 'rgba(243,233,210,0.85)');
    }
  });
}

function drawPlayerHand(ctx, state, now, hits) {
  const cardW = 158;
  const cardH = 188;
  const totalW = state.playerHand.length * cardW + (state.playerHand.length - 1) * 14;
  const startX = 640 - totalW / 2;
  state.playerHand.forEach((card, index) => {
    const x = startX + index * (cardW + 14);
    const dealAge = Math.min(1, Math.max(0, (now - (card.dealtAt || 0)) / 380));
    const slide = (1 - dealAge) * (1 - dealAge) * 130;
    const selected = state.selectedCard === index;
    const unaffordable = card.cost > state.energy;
    drawCardFace(ctx, card, x, 518 + slide, cardW, cardH, {
      selected,
      lift: selected ? 16 : 0,
      dim: unaffordable && !selected,
      unaffordable,
    });
    // Number-key badge.
    ctx.fillStyle = selected ? GOLD : 'rgba(10,20,24,0.85)';
    ctx.beginPath();
    ctx.arc(x + cardW - 4, 518 + slide - (selected ? 16 : 0), 12, 0, Math.PI * 2);
    ctx.fill();
    centredText(ctx, String(index + 1), x + cardW - 4, 519 + slide - (selected ? 16 : 0), `bold 14px ${SANS}`, selected ? '#241708' : INK);
    hits.push({ id: 'card', cardIndex: index, x, y: 518 - (selected ? 16 : 0), w: cardW, h: cardH });
  });
}

function drawFloatersAndParticles(ctx, state, now) {
  for (const particle of state.particles) {
    const age = (now - particle.born) / 1000;
    if (age < 0 || age > particle.life) continue;
    const px = particle.x + particle.vx * age;
    const py = particle.y + particle.vy * age + 260 * age * age;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - age / particle.life);
    ctx.translate(px, py);
    ctx.rotate(particle.spin * age);
    ctx.fillStyle = particle.color;
    ctx.fillRect(-particle.size / 2, -particle.size / 4, particle.size, particle.size / 2);
    ctx.restore();
  }
  for (const floater of state.floaters) {
    const age = (now - floater.born) / 1000;
    if (age < 0 || age > 1.6) continue;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - age / 1.6);
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 6;
    centredText(ctx, floater.text, floater.x, floater.y - age * 56, `bold 34px ${SANS}`, floater.color);
    ctx.restore();
  }
}

function drawTable(ctx, state, now, hits) {
  ctx.save();
  if (now < state.shakeUntil) {
    const shake = Math.sin(now / 18) * 5;
    ctx.translate(shake, shake * 0.4);
  }
  drawSidePanels(ctx, state, hits);
  drawFoeRow(ctx, state, now);
  drawLanes(ctx, state, now, hits);
  centredText(ctx, state.message, 640, 496, `bold 16px ${SANS}`, INK);
  drawPlayerHand(ctx, state, now, hits);
  ctx.restore();
  drawFloatersAndParticles(ctx, state, now);
}

function drawTitle(ctx, state, now, hits) {
  centredText(ctx, 'EMBER LEDGER', 640, 118, `bold 84px ${SERIF}`, GOLD);
  centredText(ctx, 'A three-lane card duel against the Ledger Keeper', 640, 172, `italic 23px ${SERIF}`, INK);

  // The four suits, fanned as sample cards.
  const samples = SUIT_ORDER.map((suitId, i) => namedCard(suitId, 5 - i, `title-${suitId}`));
  samples.forEach((card, index) => {
    ctx.save();
    ctx.translate(640 + (index - 1.5) * 168, 338);
    ctx.rotate((index - 1.5) * 0.07);
    drawCardFace(ctx, card, -78, -104, 156, 208, {});
    ctx.restore();
  });

  panel(ctx, 230, 478, 820, 118);
  const rows = [
    'The Keeper telegraphs its next card and lane — counter it before you commit.',
    'Win lanes with pairs, power runs and counters — margin becomes damage.',
    'First to drag the rival from 20 life to zero settles the ledger.',
  ];
  rows.forEach((row, i) => centredText(ctx, row, 640, 506 + i * 32, `17px ${SANS}`, INK));

  const start = { id: 'start', x: 490, y: 616, w: 300, h: 58 };
  ctx.fillStyle = '#b3541e';
  roundedRect(ctx, start.x, start.y, start.w, start.h, 14);
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  centredText(ctx, 'START DUEL', 640, 646, `bold 26px ${SERIF}`, '#ffffff');
  hits.push(start);
  centredText(ctx, 'Click a card, then a lane · Keys 1-5 select · ← → lane · Enter play · Space end turn', 640, 700, `14px ${SANS}`, 'rgba(243,233,210,0.8)');
  drawFloatersAndParticles(ctx, state, now);
}

function drawEnding(ctx, state, now, hits) {
  drawTable(ctx, state, now, []);
  ctx.fillStyle = state.screen === 'win' ? 'rgba(20, 14, 4, 0.55)' : 'rgba(8, 10, 16, 0.68)';
  ctx.fillRect(0, 0, TABLE_WIDTH, TABLE_HEIGHT);
  panel(ctx, 340, 168, 600, 384);
  const won = state.screen === 'win';
  drawSuitIcon(ctx, won ? 'ember' : 'tide', 640, 238, 74, won ? '#ffb37a' : '#7fc4e8');
  centredText(ctx, won ? 'VICTORY' : 'DEFEAT', 640, 322, `bold 68px ${SERIF}`, won ? GOLD : '#a8c6d8');
  centredText(
    ctx,
    won ? 'The ledger is settled. The Keeper bows to your hand.' : 'The Keeper closes the ledger on your name — this time.',
    640,
    372,
    `18px ${SANS}`,
    INK,
  );
  centredText(ctx, `Rounds ${state.round}   ·   Lanes won ${state.lanesWonPlayer} — ${state.lanesWonFoe}`, 640, 418, `bold 20px ${SANS}`, INK);
  centredText(ctx, `Your life ${Math.max(0, state.playerLife)}   ·   Keeper life ${Math.max(0, state.foeLife)}`, 640, 450, `18px ${SANS}`, 'rgba(243,233,210,0.9)');
  const again = { id: 'again', x: 490, y: 478, w: 300, h: 54 };
  ctx.fillStyle = won ? '#b3541e' : '#274b5c';
  roundedRect(ctx, again.x, again.y, again.w, again.h, 13);
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  centredText(ctx, 'PLAY AGAIN', 640, 506, `bold 24px ${SERIF}`, '#ffffff');
  hits.push(again);
  drawFloatersAndParticles(ctx, state, now);
}

// Paints one frame and returns its click targets.
export function drawGame(ctx, state, now) {
  drawTableBackground(ctx);
  const hits = [];
  if (state.screen === 'title') drawTitle(ctx, state, now, hits);
  else if (state.screen === 'win' || state.screen === 'loss') drawEnding(ctx, state, now, hits);
  else drawTable(ctx, state, now, hits);
  return hits;
}
