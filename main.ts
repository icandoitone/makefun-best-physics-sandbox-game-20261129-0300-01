// Tumbleworks — the hand-in program (Node 22, standard library only).
//
// It copies this repository's game/ and screenshots/ to /output (or to
// MAKEFUN_OUTPUT_DIR outside the grader) and writes /output/dossier.json,
// the summary the judge reads, with the vendored make.fun library.
//
// Run it locally the same way the grader does:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The gate's own caps, so a local run refuses exactly what the scorer
// would refuse: at most 4 screenshots of 256 KiB, game/ within 993 files
// and 48 MiB with paths under 1,000 bytes, and a dossier under 160 KiB
// of source text.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  // Confirm what was handed in: the dossier's own size, so a local run
  // shows the entry is complete before anyone submits it.
  const dossierBytes = statSync(join(out, 'dossier.json')).size;
  console.log(`main.ts: wrote ${out}/dossier.json (${dossierBytes.toLocaleString('en-US')} bytes)`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
