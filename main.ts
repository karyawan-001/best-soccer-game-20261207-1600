// Neon Kickoff — the hand-in program (Node 22, standard library only).
//
// It copies this folder's game/ and screenshots/ into the output
// directory and writes dossier.json there, using buildDossier from the
// kit's vendored library. Outside the grader, MAKEFUN_OUTPUT_DIR stands
// in for /output:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The program runs twice and both runs must write the same bytes, so it
// does nothing time- or order-dependent: plain copies, then the dossier
// the library builds from the copied files.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DossierError,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this competition: the dossier text budget, at
// most four screenshots of at most 256 KiB each, and the game tree limits.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outDir, { recursive: true });
cpSync(join(here, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
} catch (err) {
  if (err instanceof DossierError) {
    console.error('main.ts: no dossier.json written — the entry is refused:');
    for (const problem of listProblems(outDir)) console.error(`  ${problem}`);
    console.error(`  (buildDossier stopped at: ${err.message})`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}

// ---- what is wrong with the output, in plain words --------------------
// buildDossier stops at the first problem it meets, so when it refuses
// this helper lists every problem it can see, each with the file and the
// cap it breaks. It only reads directory listings and file sizes.

import { lstatSync, readdirSync } from 'node:fs';

function listProblems(outDir: string): string[] {
  const problems: string[] = [];
  const count = (n: number): string => n.toLocaleString('en-US');

  const gameDir = join(outDir, 'game');
  let gameEntries = 0;
  let gameBytes = 0;
  try {
    const stack = [gameDir];
    while (stack.length > 0) {
      const dir = stack.pop()!;
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        gameEntries++;
        const full = join(dir, entry.name);
        if (entry.isDirectory()) stack.push(full);
        else if (entry.isFile()) gameBytes += lstatSync(full).size;
        else problems.push(`game/${full.slice(gameDir.length + 1)} is not a plain file`);
      }
    }
  } catch {
    problems.push('game/ cannot be read');
  }
  if (gameEntries > 993) problems.push(`game/ holds ${count(gameEntries)} entries (max 993)`);
  if (gameBytes > 50331648) problems.push(`game/ is ${count(gameBytes)} bytes (max 50,331,648)`);
  try {
    const indexBytes = lstatSync(join(gameDir, 'index.html')).size;
    if (indexBytes > 1048576) problems.push(`game/index.html is ${count(indexBytes)} bytes (max 1,048,576)`);
  } catch {
    problems.push('game/index.html is missing');
  }

  const shotsDir = join(outDir, 'screenshots');
  try {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) problems.push('screenshots/ holds no image');
    if (shots.length > 4) problems.push(`screenshots/ holds ${shots.length} files (max 4)`);
    for (const name of shots) {
      const bytes = lstatSync(join(shotsDir, name)).size;
      if (bytes > 262144) problems.push(`screenshots/${name} is ${count(bytes)} bytes (max 262,144)`);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        problems.push(`screenshots/${name} has a name the gate will not take`);
      }
    }
  } catch {
    problems.push('screenshots/ cannot be read');
  }

  return problems;
}
