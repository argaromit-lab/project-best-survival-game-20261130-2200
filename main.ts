import { cpSync, mkdirSync, readdirSync, statSync, writeFileSync, chmodSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// The hand-in is a deterministic copy of the actual playable game and captures.
const repository = dirname(fileURLToPath(import.meta.url));
const output = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');
mkdirSync(output, { recursive: true, mode: 0o755 });
for (const directory of ['game', 'screenshots']) {
  cpSync(join(repository, directory), join(output, directory), {
    recursive: true,
    dereference: false,
    errorOnExist: false,
    force: true,
  });
}
const dossier = buildDossier(output, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
});
writeFileSync(join(output, 'dossier.json'), dossier, { mode: 0o644 });
function makeReadable(directory: string): void {
  chmodSync(directory, 0o755);
  for (const name of readdirSync(directory)) {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) makeReadable(path);
    else chmodSync(path, 0o644);
  }
}
makeReadable(output);
console.log(`Wickfen packaged: game/, screenshots/, dossier.json (${dossier.byteLength} bytes)`);
