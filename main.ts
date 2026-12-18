// Ember Ledger — entrypoint for best-card-game-20261218-0000 (Node 22,
// standard library only). The playable game is the static game/ folder
// beside this file: a three-lane card duel that runs offline in a desktop
// browser, no build step and no network request. This program hands the
// entry in: it copies game/ and screenshots/ to the output directory and
// writes dossier.json there with the vendored make.fun library.
//
// Local run:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play it:    node serve.ts   then open http://localhost:8080

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// What is being handed in, named once so the summary below and the copy
// steps can never drift apart.
const ENTRY = {
  competition: 'best-card-game-20261218-0000',
  game: 'Ember Ledger',
  handle: '@zeee-fc-airdrop',
  features: [
    'three-lane card duel against a telegraphing AI rival',
    'four suits told apart by colour and silhouette',
    'pair, power-run and suit-counter combinations',
    'rotating favoured-suit lane modifiers',
    'title, table, win and loss screens',
    'keyboard and mouse, oscillator sound with mute',
  ],
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's caps: dossier text budget, at most four screenshots of at
// most 256 KiB each, and the game tree's file/byte/path limits.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function listFiles(root: string, prefix = ''): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(join(root, prefix), { withFileTypes: true })) {
    const rel = prefix === '' ? entry.name : `${prefix}/${entry.name}`;
    if (entry.isDirectory()) found.push(...listFiles(root, rel));
    else if (entry.isFile()) found.push(rel);
  }
  return found.sort();
}

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);

  // Identity and feature summary, printed after the dossier is written.
  // It reads the copied output back, so what it reports is what ships.
  const gameFiles = listFiles(join(out, 'game'));
  const shots = readdirSync(join(out, 'screenshots')).sort();
  const gameBytes = gameFiles.reduce(
    (sum, rel) => sum + statSync(join(out, 'game', rel)).size,
    0,
  );
  console.log(`${ENTRY.game} — ${ENTRY.competition} by ${ENTRY.handle}`);
  for (const feature of ENTRY.features) console.log(`  - ${feature}`);
  console.log(`game/: ${gameFiles.length} files, ${gameBytes} bytes (${gameFiles.join(', ')})`);
  console.log(`screenshots/: ${shots.join(', ')}`);
  console.log(`dossier.json: ${Buffer.byteLength(dossier)} bytes`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // Name every screenshot and its size beside the refusal, so the local
  // run shows exactly which cap to fix instead of a bare failure.
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  const shotsDir = join(out, 'screenshots');
  if (existsSync(shotsDir)) {
    for (const name of readdirSync(shotsDir).sort()) {
      console.error(`  screenshots/${name}: ${statSync(join(shotsDir, name)).size} bytes`);
    }
  }
  process.exitCode = 1;
}
