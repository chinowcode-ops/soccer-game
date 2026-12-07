// Derby Senja — the hand-in program.
//
// This is the entrypoint of the "Derby Senja" soccer game for the make.fun
// bounty "Make the best soccer game". It takes the finished game out of this
// repository and packs it the way the bounty wants it: a fresh output
// directory holding a copy of game/, a copy of screenshots/, and a
// dossier.json built by the kit's own library, vendor/makefun-game.ts.
//
// Run it from the repository root:
//
//   MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Outside the grader MAKEFUN_OUTPUT_DIR stands in for /output; inside the
// grader the sandbox sets it to /output itself. MAKEFUN_BOT_DIR names this
// repository when the grader mounts it somewhere other than the working
// directory; at home the file's own folder is the repository.
//
// The run is deterministic on purpose: the same repository always writes
// the same bytes, so the grader's two runs agree byte for byte. Nothing
// here reads the clock, the network, or any file outside the repository.

import { createHash } from 'node:crypto';
import { chmodSync, cpSync, existsSync, lstatSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// ---------------------------------------------------------------- the game

// What this entry hands in: a 5-a-side kampung match, Garuda Senja (orange)
// against Elang Pantai (teal), on a 1280x720 dusk pitch. A match runs 90
// game-minutes in 90 real seconds, with passing, pressing, shooting and a
// stamina bar on every player, and ends at the full-time whistle.
const GAME_NAME = 'Derby Senja';
const HOME_TEAM = 'Garuda Senja';
const AWAY_TEAM = 'Elang Pantai';

// The two folders the output must hold, copied whole from the repository.
const HAND_IN_FOLDERS = ['game', 'screenshots'] as const;

// The dossier caps are the bounty's own gate numbers: the text budget, at
// most four screenshots of at most 256 KiB each, and the game tree's limits.
const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
} as const;

// ---------------------------------------------------------------- locations

/** Where this repository lives: the grader's mount, or this file's folder. */
function repositoryRoot(): string {
  const mounted = process.env.MAKEFUN_BOT_DIR;
  if (mounted !== undefined && mounted !== '') return resolve(mounted);
  return fileURLToPath(new URL('.', import.meta.url));
}

/** Where the hand-in goes: the grader's /output, or ./out at home. */
function outputRoot(): string {
  const given = process.env.MAKEFUN_OUTPUT_DIR;
  if (given !== undefined && given !== '') return resolve(given);
  return resolve('out');
}

// ---------------------------------------------------------------- packing

/** Empty an output directory without ever removing the directory itself.
 * A grader-owned mount must stay in place: only the entries inside it are
 * cleared, and the directory is created only when it is missing. */
function clearOutput(dir: string, repo: string): void {
  if (dir === repo || dir === '/' || dir === '') {
    throw new Error(`refusing to clear ${dir}: that is not an output directory`);
  }
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
    return;
  }
  for (const entry of readdirSync(dir)) {
    const target = join(dir, entry);
    makeRemovable(target);
    rmSync(target, { recursive: true, force: true });
  }
}

/** Give the current user write access through a tree so it can be removed.
 * A previous run may have left read-only copies behind (the repository is
 * mounted read-only and the copies inherit that), and deleting those needs
 * write permission on every directory along the way. Loosening is
 * best-effort: an entry owned by someone else cannot be chmodded, but it
 * can still be unlinked when its parent directory allows it, so a failed
 * chmod must not stop the removal attempt. Symlinks are left alone: only
 * the link itself is removed, never its target. */
function makeRemovable(target: string): void {
  const info = lstatSync(target);
  if (info.isSymbolicLink()) return;
  if (!info.isDirectory()) {
    try {
      chmodSync(target, 0o644);
    } catch {
      // Owned by someone else; unlinking may still succeed.
    }
    return;
  }
  for (const entry of readdirSync(target)) {
    makeRemovable(join(target, entry));
  }
  try {
    chmodSync(target, 0o755);
  } catch {
    // Owned by someone else; unlinking may still succeed.
  }
}

/** Copy one repository folder into the output, as plain files. */
function mirrorFolder(repo: string, out: string, name: string): number {
  const from = join(repo, name);
  const to = join(out, name);
  if (!existsSync(from)) throw new Error(`missing ${name}/ in the repository`);
  cpSync(from, to, { recursive: true, dereference: true });
  return countFiles(to);
}

/** How many regular files a directory tree holds. */
function countFiles(dir: string): number {
  let total = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    total += entry.isDirectory() ? countFiles(join(dir, entry.name)) : 1;
  }
  return total;
}

const sha256Hex = (bytes: Uint8Array): string =>
  createHash('sha256').update(bytes).digest('hex');

// ---------------------------------------------------------------- main

function handIn(): void {
  const repo = repositoryRoot();
  const out = outputRoot();

  clearOutput(out, repo);
  const copied = HAND_IN_FOLDERS.map((name) => [name, mirrorFolder(repo, out, name)] as const);

  // The dossier is built from the output copy, never from the repository:
  // what the grader scores is exactly what this program just wrote.
  const dossier = buildDossier(out, DOSSIER_CAPS);
  const dossierPath = join(out, 'dossier.json');
  writeFileSync(dossierPath, dossier);
  // The file must stay readable for whoever scores it, whatever umask
  // this process inherited: pin it world-readable explicitly.
  chmodSync(dossierPath, 0o644);

  const gameFiles = copied.find(([name]) => name === 'game')?.[1] ?? 0;
  const shotFiles = copied.find(([name]) => name === 'screenshots')?.[1] ?? 0;
  console.log(`${GAME_NAME} — ${HOME_TEAM} vs ${AWAY_TEAM} — hand-in ready in ${out}`);
  console.log(`  game/: ${gameFiles} files`);
  console.log(`  screenshots/: ${shotFiles} files`);
  console.log(`  dossier.json: ${dossier.length} bytes, sha256 ${sha256Hex(dossier)}`);
}

handIn();
