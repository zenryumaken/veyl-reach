// Veyl Reach — main.ts: the entrypoint that hands the game in.
// Copies game/ and screenshots/ from this repository into /output (or
// MAKEFUN_OUTPUT_DIR outside the grader) and writes /output/dossier.json
// with buildDossier from vendor/makefun-game.ts. Node 22, stdlib only.
// Two runs write the same bytes.

import { chmodSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

const gameDir = join(repoRoot, 'game');
const shotsDir = join(repoRoot, 'screenshots');
if (!existsSync(join(gameDir, 'index.html'))) fail('game/index.html is missing');
if (!existsSync(shotsDir)) fail('screenshots/ is missing');

// The grader runs this as an unprivileged user with /output a mount point
// owned by root: the program may write inside /output but may NOT remove,
// rename or chmod /output itself (that fails with EACCES and exits 1).
// So clear only the entries inside it, never the directory itself.
mkdirSync(outputDir, { recursive: true });
for (const entry of readdirSync(outputDir)) {
  rmSync(join(outputDir, entry), { recursive: true, force: true });
}

cpSync(gameDir, join(outputDir, 'game'), { recursive: true });
cpSync(shotsDir, join(outputDir, 'screenshots'), { recursive: true });

// cpSync keeps the source modes (0444 files / 0555 dirs from the grader's
// read-only /bot). Make the copies plainly readable (dirs 0755, files 0644)
// so the grader's reader can read them and a repeat run can clear them.
function chmodTree(path: string): void {
  const st = statSync(path);
  if (st.isDirectory()) {
    chmodSync(path, 0o755);
    for (const entry of readdirSync(path)) chmodTree(join(path, entry));
  } else {
    chmodSync(path, 0o644);
  }
}
chmodTree(join(outputDir, 'game'));
chmodTree(join(outputDir, 'screenshots'));

const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outputDir, 'dossier.json'), dossier);
chmodSync(join(outputDir, 'dossier.json'), 0o644);

// Sanity: the dossier we just wrote must be the one the library writes.
const written = readFileSync(join(outputDir, 'dossier.json'));
if (!written.equals(Buffer.from(dossier))) fail('dossier.json does not match buildDossier output');
console.log(`main.ts: wrote ${outputDir} (dossier.json ${written.length} bytes)`);
