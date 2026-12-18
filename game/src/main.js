// Ember Ledger — game state and turn flow.
// A duel in rounds: the Keeper telegraphs its first play, the player
// answers with any cards their energy affords, then the Keeper spends
// the rest of its energy and all three lanes settle at once. Lane margin
// becomes damage; first duellist at zero life loses the ledger.

import { buildShuffledDeck, makeRng } from './deck.js';
import {
  HAND_SIZE,
  LANE_CAPACITY,
  STARTING_LIFE,
  energyForRound,
  laneFavoursForRound,
  resolveRound,
} from './rules.js';
import { chooseKeeperPlay, describeIntent } from './ai.js';
import { drawGame, TABLE_WIDTH, TABLE_HEIGHT } from './render.js';
import { attachInput } from './input.js';
import { screenshotState } from './shots.js';
import {
  damageSound,
  dealSound,
  isMuted,
  lossSound,
  playCardSound,
  roundSound,
  toggleMute,
  winSound,
} from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const frozenState = shotName ? screenshotState(shotName, performance.now()) : null;

let hits = [];
let state = freshTitleState();
let playerDeck = [];
let foeDeck = [];
let foeHand = [];
let foeEnergy = 0;
let busy = false;

function freshTitleState() {
  return {
    screen: 'title',
    round: 1,
    playerLife: STARTING_LIFE,
    foeLife: STARTING_LIFE,
    energy: 0,
    maxEnergy: 0,
    playerHand: [],
    foeHandCount: 0,
    lanes: laneFavoursForRound(1).map((favours) => ({ favours, player: [], foe: [] })),
    intent: null,
    intentText: 'The Keeper is waiting.',
    selectedCard: -1,
    selectedLane: 1,
    message: '',
    log: [],
    lanesWonPlayer: 0,
    lanesWonFoe: 0,
    floaters: [],
    particles: [],
    shakeUntil: 0,
    muted: isMuted(),
  };
}

function announce(text) {
  state.message = text;
  statusLine.textContent = text;
}

function logEvent(text) {
  state.log.push(text);
  if (state.log.length > 8) state.log.shift();
}

function drawCards(deck, hand, count, now) {
  for (let i = 0; i < count && deck.length > 0; i += 1) {
    const card = deck.pop();
    card.dealtAt = now + i * 90;
    hand.push(card);
    dealSound(i);
  }
}

function startDuel() {
  const rng = makeRng((Date.now() % 2147483647) + 1);
  playerDeck = buildShuffledDeck(rng, 'you');
  foeDeck = buildShuffledDeck(rng, 'keeper');
  foeHand = [];
  state = freshTitleState();
  state.screen = 'table';
  const now = performance.now();
  drawCards(playerDeck, state.playerHand, HAND_SIZE, now);
  drawCards(foeDeck, foeHand, HAND_SIZE, now);
  beginRound();
}

function beginRound() {
  const now = performance.now();
  state.maxEnergy = energyForRound(state.round);
  state.energy = state.maxEnergy;
  foeEnergy = state.maxEnergy;
  const favours = laneFavoursForRound(state.round);
  state.lanes = favours.map((suit) => ({ favours: suit, player: [], foe: [] }));
  state.selectedCard = -1;
  state.selectedLane = 1;
  state.foeHandCount = foeHand.length;
  const plan = chooseKeeperPlay(foeHand, state.lanes, foeEnergy);
  state.intent = plan ? { card: plan.card, laneIndex: plan.laneIndex } : null;
  state.intentText = describeIntent(state.intent, state.lanes);
  announce(
    state.intent
      ? `Round ${state.round}: counter the Keeper's ${state.intent.card.name} in Lane ${state.intent.laneIndex + 1}, then end your turn.`
      : `Round ${state.round}: the Keeper cannot play. Take the lanes.`,
  );
  logEvent(`Round ${state.round} begins.`);
  drawCards(playerDeck, state.playerHand, Math.max(0, HAND_SIZE - state.playerHand.length), now);
}

// Trait effects that fire the moment a card lands.
function applyPlayedTrait(card, side) {
  const now = performance.now();
  if (card.trait === 'spark') {
    if (side === 'player') state.foeLife -= 1;
    else state.playerLife -= 1;
    state.floaters.push({
      x: side === 'player' ? 100 : 100,
      y: side === 'player' ? 150 : 520,
      text: '-1',
      color: '#ff9d7a',
      born: now,
    });
    damageSound(1);
  } else if (card.trait === 'mend') {
    if (side === 'player') state.playerLife = Math.min(STARTING_LIFE, state.playerLife + 1);
    else state.foeLife = Math.min(STARTING_LIFE, state.foeLife + 1);
  } else if (card.trait === 'draw' && side === 'player') {
    drawCards(playerDeck, state.playerHand, 1, now);
  }
}

function playSelectedCard(laneIndex) {
  if (busy || state.screen !== 'table') return;
  const card = state.playerHand[state.selectedCard];
  if (!card) {
    announce('Pick a card first — click it or press 1-5.');
    return;
  }
  const lane = state.lanes[laneIndex];
  if (lane.player.length >= LANE_CAPACITY) {
    announce(`Lane ${laneIndex + 1} is full. Choose another lane.`);
    return;
  }
  if (card.cost > state.energy) {
    announce(`${card.name} costs ${card.cost}; you have ${state.energy} energy.`);
    return;
  }
  state.energy -= card.cost;
  state.playerHand.splice(state.selectedCard, 1);
  card.playedAt = performance.now();
  lane.player.push(card);
  state.selectedCard = -1;
  state.selectedLane = laneIndex;
  playCardSound();
  applyPlayedTrait(card, 'player');
  announce(`${card.name} snaps into Lane ${laneIndex + 1}.`);
  checkForEnding();
}

function keeperTakesTurn() {
  // The telegraphed card always goes first, exactly as promised.
  let first = true;
  while (true) {
    const plan = first && state.intent
      ? {
          card: state.intent.card,
          handIndex: foeHand.indexOf(state.intent.card),
          laneIndex: state.intent.laneIndex,
        }
      : chooseKeeperPlay(foeHand, state.lanes, foeEnergy);
    first = false;
    if (!plan || plan.handIndex < 0 || plan.card.cost > foeEnergy) break;
    if (state.lanes[plan.laneIndex].foe.length >= LANE_CAPACITY) break;
    foeEnergy -= plan.card.cost;
    foeHand.splice(plan.handIndex, 1);
    plan.card.playedAt = performance.now();
    state.lanes[plan.laneIndex].foe.push(plan.card);
    applyPlayedTrait(plan.card, 'foe');
    logEvent(`Keeper plays ${plan.card.name} → Lane ${plan.laneIndex + 1}.`);
  }
  state.foeHandCount = foeHand.length;
  state.intent = null;
  state.intentText = 'The Keeper has committed.';
}

function settleRound() {
  const result = resolveRound(state.lanes);
  state.playerLife -= result.damageToPlayer;
  state.foeLife -= result.damageToFoe;
  state.lanesWonPlayer += result.lanesWonByPlayer;
  state.lanesWonFoe += result.lanesWonByFoe;
  const now = performance.now();
  result.laneResults.forEach((laneResult) => {
    const laneX = 196 + laneResult.lane * 300 + 144;
    if (laneResult.damageToFoe > 0) {
      state.floaters.push({ x: laneX, y: 190, text: `-${laneResult.damageToFoe}`, color: '#8fe3a8', born: now });
    }
    if (laneResult.damageToPlayer > 0) {
      state.floaters.push({ x: laneX, y: 420, text: `-${laneResult.damageToPlayer}`, color: '#ff9d7a', born: now });
    }
  });
  if (result.damageToPlayer > 0) {
    state.shakeUntil = now + 420;
    damageSound(result.damageToPlayer);
  } else if (result.damageToFoe > 0) {
    roundSound();
  }
  logEvent(
    `Round ${state.round}: you deal ${result.damageToFoe}, take ${result.damageToPlayer}.`,
  );
  announce(
    `Lanes settle: Keeper takes ${result.damageToFoe}, you take ${result.damageToPlayer}.`,
  );
}

function burstParticles(won) {
  const now = performance.now();
  const colors = won
    ? ['#ffd94d', '#ff8a5c', '#58c96b', '#35a7e8', '#f3e9d2']
    : ['#8aa3b0', '#5c7180', '#a8c6d8'];
  for (let i = 0; i < 110; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 120 + Math.random() * 280;
    state.particles.push({
      x: TABLE_WIDTH / 2,
      y: 300,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 230,
      color: colors[i % colors.length],
      size: 6 + Math.random() * 9,
      spin: 2 + Math.random() * 6,
      born: now,
      life: 2.6,
    });
  }
}

function checkForEnding() {
  if (state.screen !== 'table') return false;
  if (state.foeLife <= 0 && state.playerLife > 0) {
    state.screen = 'win';
    burstParticles(true);
    winSound();
    announce('Victory — the ledger is settled.');
    return true;
  }
  if (state.playerLife <= 0) {
    state.screen = 'loss';
    burstParticles(false);
    lossSound();
    announce('Defeat — the Keeper closes the ledger.');
    return true;
  }
  return false;
}

function endTurn() {
  if (busy || state.screen !== 'table') return;
  busy = true;
  state.selectedCard = -1;
  keeperTakesTurn();
  playCardSound();
  window.setTimeout(() => {
    settleRound();
    busy = false;
    if (checkForEnding()) return;
    state.round += 1;
    const now = performance.now();
    drawCards(foeDeck, foeHand, Math.max(0, HAND_SIZE - foeHand.length), now);
    beginRound();
  }, 850);
}

const handlers = {
  onTarget(hit) {
    if (hit.id === 'start' || hit.id === 'again') startDuel();
    else if (hit.id === 'mute') state.muted = toggleMute();
    else if (hit.id === 'end-turn') endTurn();
    else if (hit.id === 'card') {
      state.selectedCard = state.selectedCard === hit.cardIndex ? -1 : hit.cardIndex;
      if (state.selectedCard >= 0) {
        const card = state.playerHand[hit.cardIndex];
        announce(`${card.name} selected — now click a lane, or ←/→ then Enter.`);
      }
    } else if (hit.id === 'lane') {
      state.selectedLane = hit.laneIndex;
      if (state.selectedCard >= 0) playSelectedCard(hit.laneIndex);
    }
  },
  onEmptyTable() {
    state.selectedCard = -1;
  },
  onSelectCard(index) {
    if (state.screen === 'table' && index < state.playerHand.length) {
      state.selectedCard = index;
      announce(`${state.playerHand[index].name} selected — ←/→ lane, Enter to play.`);
    }
  },
  onMoveLane(delta) {
    state.selectedLane = Math.max(0, Math.min(2, state.selectedLane + delta));
  },
  onConfirm() {
    if (state.screen === 'title' || state.screen === 'win' || state.screen === 'loss') startDuel();
    else playSelectedCard(state.selectedLane);
  },
  onEndTurn: endTurn,
  onToggleMute() {
    state.muted = toggleMute();
  },
  onClearSelection() {
    state.selectedCard = -1;
  },
};

attachInput(canvas, () => hits, handlers);

function fitCanvas() {
  const scale = Math.min(window.innerWidth / TABLE_WIDTH, window.innerHeight / TABLE_HEIGHT);
  canvas.width = Math.round(TABLE_WIDTH * scale * window.devicePixelRatio);
  canvas.height = Math.round(TABLE_HEIGHT * scale * window.devicePixelRatio);
  canvas.style.width = `${Math.round(TABLE_WIDTH * scale)}px`;
  canvas.style.height = `${Math.round(TABLE_HEIGHT * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function frame(now) {
  const view = frozenState ?? state;
  ctx.setTransform(canvas.width / TABLE_WIDTH, 0, 0, canvas.height / TABLE_HEIGHT, 0, 0);
  hits = drawGame(ctx, view, now);
  // Prune spent effects so a long duel stays light.
  state.floaters = state.floaters.filter((floater) => now - floater.born < 1700);
  state.particles = state.particles.filter((particle) => now - particle.born < particle.life * 1000);
  window.requestAnimationFrame(frame);
}
window.requestAnimationFrame(frame);
