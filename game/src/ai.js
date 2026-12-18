// Ember Ledger — the rival, "the Ledger Keeper".
// Its whole plan is telegraphed: before the player commits a single card,
// the table shows the exact card and lane the Keeper will play first.
// The Keeper is greedy but legible — it favours its lane's suit, hunts
// counters against cards already down, and protects a lane it is losing.

import { COUNTERS } from './deck.js';
import { scoreLaneSide, LANE_CAPACITY } from './rules.js';

// How much the Keeper likes putting `card` into `lane` right now.
function placementAppeal(card, lane) {
  if (lane.foe.length >= LANE_CAPACITY) return -Infinity;
  let appeal = card.power * 2 - card.cost;
  if (card.suit === lane.favours) appeal += 5;
  if (lane.foe.some((other) => other.suit === card.suit)) appeal += 4; // pair
  if (lane.foe.some((other) => Math.abs(other.power - card.power) === 1)) appeal += 3; // run
  if (lane.player.some((other) => COUNTERS[card.suit] === other.suit)) appeal += 5; // counter
  const mine = scoreLaneSide(lane.foe, lane.player, lane.favours).total;
  const theirs = scoreLaneSide(lane.player, lane.foe, lane.favours).total;
  if (theirs > mine && mine + card.power >= theirs) appeal += 6; // flip a lane
  if (lane.player.length === 0 && lane.foe.length > 0) appeal -= 3; // don't pile on
  return appeal;
}

// Picks the Keeper's best affordable play, or null when it must pass.
// The first pick of a round becomes the telegraphed intent.
export function chooseKeeperPlay(hand, lanes, energy) {
  let best = null;
  hand.forEach((card, handIndex) => {
    if (card.cost > energy) return;
    lanes.forEach((lane, laneIndex) => {
      const appeal = placementAppeal(card, lane);
      if (best === null || appeal > best.appeal) {
        best = { card, handIndex, laneIndex, appeal };
      }
    });
  });
  return best;
}

// One plain sentence explaining the telegraphed intent, printed on the
// table so the player can plan a counter instead of guessing.
export function describeIntent(intent, lanes) {
  if (!intent) return 'The Keeper has no play this round.';
  const lane = lanes[intent.laneIndex];
  const reasons = [];
  if (intent.card.suit === lane.favours) reasons.push('favoured suit');
  if (lane.player.some((other) => COUNTERS[intent.card.suit] === other.suit)) {
    reasons.push('counters your card');
  }
  if (lane.foe.some((other) => other.suit === intent.card.suit)) reasons.push('makes a pair');
  const why = reasons.length > 0 ? ` (${reasons.join(', ')})` : '';
  return `Keeper will play ${intent.card.name} into Lane ${intent.laneIndex + 1}${why}.`;
}
