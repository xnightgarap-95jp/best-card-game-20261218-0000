// Ember Ledger — lane scoring: how a pile of cards becomes a number.
// Three separate ways to combine, all readable on the table:
//   pair      two or more cards of one suit in a lane: +3
//   run       powers in sequence (4-5-6): +2 per step in the longest run
//   counter   a suit that beats a rival suit present in the lane: +2 each
// plus the lane's favoured suit (+2 per matching card, surge cards +2 more).

import { COUNTERS } from './deck.js';

export const LANE_COUNT = 3;
export const LANE_CAPACITY = 3;
export const STARTING_LIFE = 20;
export const HAND_SIZE = 5;

// Energy grows by one each round, capped, so late rounds play bigger hands.
export function energyForRound(round) {
  return Math.min(4 + Math.floor((round - 1) / 2), 7);
}

// Which suit each lane favours this round; rotates so no lane stays best.
export function laneFavoursForRound(round) {
  const order = ['ember', 'tide', 'grove', 'storm'];
  return [0, 1, 2].map((lane) => order[(round + lane) % order.length]);
}

// Scores one side of one lane against the rival cards facing it.
// Returns the total plus a short list of the bonuses that fired, which the
// table prints under the lane so every point can be audited at a glance.
export function scoreLaneSide(cards, rivalCards, favouredSuit) {
  if (cards.length === 0) return { total: 0, notes: [] };
  let total = 0;
  const notes = [];

  for (const card of cards) {
    total += card.power;
    if (card.suit === favouredSuit) {
      total += 2;
      if (card.trait === 'surge') total += 2;
    }
  }
  const favouredCount = cards.filter((card) => card.suit === favouredSuit).length;
  if (favouredCount > 0) notes.push(`favoured +${favouredCount * 2}`);

  const suitCounts = new Map();
  for (const card of cards) suitCounts.set(card.suit, (suitCounts.get(card.suit) ?? 0) + 1);
  for (const count of suitCounts.values()) {
    if (count >= 2) {
      total += 3;
      notes.push('pair +3');
      break;
    }
  }

  const powers = [...new Set(cards.map((card) => card.power))].sort((a, b) => a - b);
  let longestRun = 1;
  let currentRun = 1;
  for (let i = 1; i < powers.length; i += 1) {
    currentRun = powers[i] === powers[i - 1] + 1 ? currentRun + 1 : 1;
    longestRun = Math.max(longestRun, currentRun);
  }
  if (longestRun >= 2) {
    const bonus = (longestRun - 1) * 2;
    total += bonus;
    notes.push(`run +${bonus}`);
  }

  const rivalSuits = new Set(rivalCards.map((card) => card.suit));
  let counterBonus = 0;
  for (const card of cards) {
    if (rivalSuits.has(COUNTERS[card.suit])) counterBonus += 2;
  }
  counterBonus = Math.min(counterBonus, 6);
  if (counterBonus > 0) {
    total += counterBonus;
    notes.push(`counter +${counterBonus}`);
  }

  return { total, notes };
}

// Ward cards soften a lost lane: each one absorbs 2 of the damage.
export function wardAbsorption(cards) {
  return cards.filter((card) => card.trait === 'ward').length * 2;
}

// Resolves all three lanes at the end of a round.
// Returns per-lane winners and the damage each duellist takes.
export function resolveRound(lanes) {
  const laneResults = lanes.map((lane, index) => {
    const mine = scoreLaneSide(lane.player, lane.foe, lane.favours);
    const theirs = scoreLaneSide(lane.foe, lane.player, lane.favours);
    const margin = mine.total - theirs.total;
    // Damage is the margin, capped per lane so one stacked lane cannot
    // end the duel in a single round; ward cards absorb first.
    let damageToPlayer = 0;
    let damageToFoe = 0;
    if (margin > 0) damageToFoe = Math.min(6, Math.max(0, margin - wardAbsorption(lane.foe)));
    if (margin < 0) damageToPlayer = Math.min(6, Math.max(0, -margin - wardAbsorption(lane.player)));
    return { lane: index, mine, theirs, margin, damageToPlayer, damageToFoe };
  });
  return {
    laneResults,
    damageToPlayer: laneResults.reduce((sum, r) => sum + r.damageToPlayer, 0),
    damageToFoe: laneResults.reduce((sum, r) => sum + r.damageToFoe, 0),
    lanesWonByPlayer: laneResults.filter((r) => r.margin > 0).length,
    lanesWonByFoe: laneResults.filter((r) => r.margin < 0).length,
  };
}
