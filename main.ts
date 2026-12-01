import { mkdirSync, readdirSync, readFileSync, writeFileSync, chmodSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

function copyTree(srcDir: string, dstDir: string): void {
  mkdirSync(dstDir, { recursive: true, mode: 0o755 });
  chmodSync(dstDir, 0o755);
  for (const entry of readdirSync(srcDir, { withFileTypes: true })) {
    const srcFile = join(srcDir, entry.name);
    const dstFile = join(dstDir, entry.name);
    if (entry.isDirectory()) copyTree(srcFile, dstFile);
    else {
      writeFileSync(dstFile, readFileSync(srcFile), { mode: 0o644 });
      chmodSync(dstFile, 0o644);
    }
  }
}

// The hand-in is a deterministic copy of the actual playable game and captures.
const repository = dirname(fileURLToPath(import.meta.url));
const output = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');
// The sandbox owns the output mount; create and chmod only its contents.
for (const directory of ['game', 'screenshots']) {
  copyTree(join(repository, directory), join(output, directory));
}
const dossier = buildDossier(output, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
});
const dossierFile = join(output, 'dossier.json');
writeFileSync(dossierFile, dossier, { mode: 0o644 });
chmodSync(dossierFile, 0o644);
console.log(`Wickfen packaged: game/, screenshots/, dossier.json (${dossier.byteLength} bytes)`);
