// Ember Ledger — deterministic screenshot states (?shot=table|title|win|loss).
// Each state is a real game state the renderer paints exactly as in play:
// a mid-duel table with both hands, filled lanes and the telegraphed
// intent; the title; and the two endings over the finished table.

import { namedCard } from './deck.js';
import { describeIntent } from './ai.js';

function placed(card) {
  card.playedAt = -10000;
  card.dealtAt = -10000;
  return card;
}

function midDuelState() {
  const lanes = [
    {
      favours: 'grove',
      foe: [placed(namedCard('grove', 2, 's-f1')), placed(namedCard('tide', 0, 's-f2'))],
      player: [placed(namedCard('ember', 2, 's-p1')), placed(namedCard('ember', 0, 's-p2'))],
    },
    {
      favours: 'storm',
      foe: [placed(namedCard('storm', 3, 's-f3'))],
      player: [placed(namedCard('grove', 3, 's-p3'))],
    },
    {
      favours: 'tide',
      foe: [placed(namedCard('ember', 4, 's-f4')), placed(namedCard('storm', 1, 's-f5'))],
      player: [placed(namedCard('tide', 2, 's-p5'))],
    },
  ];
  const intent = { card: namedCard('storm', 4, 's-intent'), laneIndex: 1 };
  return {
    screen: 'table',
    round: 4,
    playerLife: 14,
    foeLife: 11,
    energy: 3,
    maxEnergy: 5,
    playerHand: [
      placed(namedCard('ember', 5, 's-h1')),
      placed(namedCard('tide', 4, 's-h2')),
      placed(namedCard('grove', 1, 's-h3')),
      placed(namedCard('grove', 2, 's-h4')),
      placed(namedCard('storm', 1, 's-h5')),
    ],
    foeHandCount: 5,
    lanes,
    intent,
    intentText: describeIntent(intent, lanes),
    selectedCard: 3,
    selectedLane: 1,
    message: 'Thorn Stag counters Storm — play Lane 2!',
    log: ['Round 4: lanes favour Grove, Storm, Tide.', 'Keeper telegraphs Thunder Caller.'],
    lanesWonPlayer: 5,
    lanesWonFoe: 4,
    floaters: [],
    particles: [],
    shakeUntil: 0,
    muted: false,
  };
}

function endingState(screen) {
  const state = midDuelState();
  state.screen = screen;
  state.round = 7;
  state.selectedCard = -1;
  state.intent = null;
  state.intentText = 'The duel is over.';
  if (screen === 'win') {
    state.playerLife = 9;
    state.foeLife = 0;
    state.lanesWonPlayer = 11;
    state.lanesWonFoe = 7;
    state.message = 'The Keeper is out of life.';
  } else {
    state.playerLife = 0;
    state.foeLife = 8;
    state.lanesWonPlayer = 6;
    state.lanesWonFoe = 12;
    state.message = 'Your life is spent.';
  }
  return state;
}

// Returns a frozen state for the requested shot, or null for normal play.
// Particles are pre-aged so the win flourish is mid-burst in the still.
export function screenshotState(name, now) {
  if (name === 'title') {
    const state = midDuelState();
    state.screen = 'title';
    return state;
  }
  if (name === 'table') return midDuelState();
  if (name === 'win' || name === 'loss') {
    const state = endingState(name);
    const colors = name === 'win'
      ? ['#ffd94d', '#ff8a5c', '#58c96b', '#35a7e8', '#f3e9d2']
      : ['#8aa3b0', '#5c7180', '#a8c6d8'];
    for (let i = 0; i < 90; i += 1) {
      const angle = (i / 90) * Math.PI * 2;
      const speed = 130 + ((i * 37) % 190);
      state.particles.push({
        x: 640,
        y: 300,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 190,
        color: colors[i % colors.length],
        size: 7 + (i % 4) * 3,
        spin: 2 + (i % 5),
        born: now - 420,
        life: 2.4,
      });
    }
    return state;
  }
  return null;
}
