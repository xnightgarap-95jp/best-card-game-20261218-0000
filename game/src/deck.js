// Ember Ledger — the four suits and the card pool.
// Each suit owns a colour AND a silhouette, so a card reads at thumbnail
// size without leaning on its text: Ember is a flame triangle, Tide a
// droplet, Grove a leaf, Storm a lightning bolt.

export const SUITS = {
  ember: { id: 'ember', name: 'Ember', shape: 'flame', color: '#ff6a3d', deep: '#7a2410', pale: '#ffd9c4' },
  tide: { id: 'tide', name: 'Tide', shape: 'drop', color: '#35a7e8', deep: '#0d3d5c', pale: '#cdebfd' },
  grove: { id: 'grove', name: 'Grove', shape: 'leaf', color: '#58c96b', deep: '#174d24', pale: '#d3f4d8' },
  storm: { id: 'storm', name: 'Storm', shape: 'bolt', color: '#ffc93d', deep: '#6b4d05', pale: '#fff0c2' },
};

export const SUIT_ORDER = ['ember', 'tide', 'grove', 'storm'];

// The counter cycle, shown on the table: Ember dries Tide, Tide drowns
// Grove, Grove grounds Storm, Storm scatters Ember.
export const COUNTERS = { ember: 'tide', tide: 'grove', grove: 'storm', storm: 'ember' };

// One row per card design: [name, cost, power, trait].
// Traits are real rules, resolved in rules.js / main.js:
//   surge  +2 power while its lane favours its suit
//   spark  deals 1 damage to the rival when played
//   draw   draws a card when played
//   mend   restores 1 life when played
//   ward   the lane it sits in takes 2 less damage
const DESIGNS = {
  ember: [
    ['Cinder Imp', 1, 3, 'spark'],
    ['Ash Runner', 1, 2, 'draw'],
    ['Coal Hound', 2, 5, 'surge'],
    ['Forge Knight', 3, 7, 'ward'],
    ['Pyre Herald', 3, 6, 'spark'],
    ['Magma Titan', 4, 10, 'surge'],
  ],
  tide: [
    ['Pond Sprite', 1, 3, 'mend'],
    ['Reef Scout', 1, 2, 'draw'],
    ['Current Rider', 2, 5, 'surge'],
    ['Pearl Warden', 3, 7, 'ward'],
    ['Riptide Dancer', 3, 6, 'spark'],
    ['Abyss Leviathan', 4, 10, 'surge'],
  ],
  grove: [
    ['Seed Keeper', 1, 3, 'mend'],
    ['Fern Archer', 1, 2, 'draw'],
    ['Thorn Stag', 2, 5, 'surge'],
    ['Oak Sentinel', 3, 7, 'ward'],
    ['Bloom Witch', 3, 6, 'mend'],
    ['Elder Worldtree', 4, 10, 'surge'],
  ],
  storm: [
    ['Static Moth', 1, 3, 'spark'],
    ['Gale Courier', 1, 2, 'draw'],
    ['Volt Hound', 2, 5, 'surge'],
    ['Cloud Bastion', 3, 7, 'ward'],
    ['Thunder Caller', 3, 6, 'spark'],
    ['Tempest Roc', 4, 10, 'surge'],
  ],
};

export const TRAIT_TEXT = {
  surge: 'Surge: +2 in a favoured lane',
  spark: 'Spark: deal 1 when played',
  draw: 'Draw: draw 1 when played',
  mend: 'Mend: restore 1 life',
  ward: 'Ward: lane takes 2 less',
};

// Small deterministic PRNG so screenshot states and shuffles can repeat.
export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Builds one shuffled 48-card deck: every design twice, unique ids.
export function buildShuffledDeck(rng, owner) {
  const cards = [];
  let serial = 0;
  for (const suitId of SUIT_ORDER) {
    for (const [name, cost, power, trait] of DESIGNS[suitId]) {
      for (let copy = 0; copy < 2; copy += 1) {
        serial += 1;
        cards.push({
          id: `${owner}-${serial}`,
          name,
          suit: suitId,
          cost,
          power,
          trait,
          dealtAt: 0,
          playedAt: 0,
        });
      }
    }
  }
  for (let i = cards.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

// A single named card, used by the deterministic screenshot table.
export function namedCard(suitId, designIndex, id) {
  const [name, cost, power, trait] = DESIGNS[suitId][designIndex];
  return { id, name, suit: suitId, cost, power, trait, dealtAt: 0, playedAt: 0 };
}
