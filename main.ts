// Emberfall Isle — hand-in program.
//
// Copies game/ and screenshots/ from this repository into the output
// directory and writes /output/dossier.json with buildDossier from
// vendor/makefun-game.ts. Node 22, standard library only, no network.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output.
//
// The run is deterministic: files are copied in sorted order with identical
// bytes, and buildDossier writes canonical JSON, so two runs produce the
// same bytes.
import { copyFileSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const REPO_ROOT = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Copy a directory tree in sorted entry order, so the copy itself is
// deterministic even on filesystems that list entries in hash order.
function copyTree(srcDir: string, dstDir: string): number {
  mkdirSync(dstDir, { recursive: true });
  let files = 0;
  const entries = readdirSync(srcDir).sort();
  for (const name of entries) {
    const src = join(srcDir, name);
    const dst = join(dstDir, name);
    if (statSync(src).isDirectory()) {
      files += copyTree(src, dst);
    } else {
      copyFileSync(src, dst);
      files += 1;
    }
  }
  return files;
}

function main(): void {
  // Start from a clean output directory so a stale file can never leak in.
  // Clear only the entries inside it: the output directory itself may be a
  // mount point owned by someone else, and deleting it would fail.
  mkdirSync(OUT_DIR, { recursive: true });
  for (const name of readdirSync(OUT_DIR)) {
    rmSync(join(OUT_DIR, name), { recursive: true, force: true });
  }

  // Copy the game and its screenshots, byte for byte.
  const gameFiles = copyTree(join(REPO_ROOT, 'game'), join(OUT_DIR, 'game'));
  const shotFiles = copyTree(join(REPO_ROOT, 'screenshots'), join(OUT_DIR, 'screenshots'));

  // The dossier is byte for byte what the kit's library writes from the
  // copied files, under the bounty's caps.
  const dossier = buildDossier(OUT_DIR, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
  });
  writeFileSync(join(OUT_DIR, 'dossier.json'), dossier);
  console.log(
    `Emberfall Isle: ${gameFiles} game files, ${shotFiles} screenshots, ` +
      `dossier.json ${dossier.length} bytes -> ${OUT_DIR}`,
  );
}

main();
