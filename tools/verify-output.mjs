import { readFileSync, readdirSync, lstatSync, existsSync } from 'node:fs';
import { resolve, join, relative, extname } from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { buildDossier, htmlFacts, resolveGamePath, sourceImports } from '../vendor/makefun-game.ts';

const root = resolve(process.argv[2] || 'out');
const caps = { text_max_bytes: 163840, screenshots: { max: 4, max_bytes: 262144 }, game_max_files: 993, game_max_bytes: 48 * 1024 * 1024, game_path_max_bytes: 1000 };
const manifest = [], checks = [];
function check(id, ok, actual) { checks.push({ id, status: ok ? 'PASS' : 'FAIL', actual }); assert.ok(ok, `${id}: ${JSON.stringify(actual)}`); }
function walk(directory) {
  for (const entry of readdirSync(directory).sort()) {
    const file = join(directory, entry), stat = lstatSync(file), name = relative(root, file).replaceAll('\\', '/');
    assert.ok(!stat.isSymbolicLink() && (stat.isDirectory() || stat.isFile()), `Non-regular output: ${name}`);
    if (stat.isDirectory()) { manifest.push({ path: `${name}/`, bytes: 0 }); walk(file); }
    else { const bytes = readFileSync(file); manifest.push({ path: name, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') }); }
  }
}
walk(root);
check('output-limits', manifest.length <= 1000 && manifest.reduce((n, f) => n + f.bytes, 0) <= 64 * 1024 * 1024, { entries: manifest.length, bytes: manifest.reduce((n, f) => n + f.bytes, 0) });
const actualDossier = readFileSync(join(root, 'dossier.json')), rebuiltDossier = Buffer.from(buildDossier(root, caps));
check('official-library-dossier-matches', actualDossier.equals(rebuiltDossier), { bytes: actualDossier.length, sha256: createHash('sha256').update(actualDossier).digest('hex') });
check('dossier-cap', actualDossier.length <= 1.5 * 1024 * 1024, actualDossier.length);
const game = join(root, 'game'), index = readFileSync(join(game, 'index.html'), 'utf8'), facts = htmlFacts(index);
const reachable = new Set(), references = [];
check('single-import-map', facts.importMaps.length <= 1 && facts.importMaps.every(m => m.error === null), facts.importMaps.length);
assert.equal(facts.importMaps.length, 0, 'This local checker intentionally expects the game to use relative imports, without an import map.');
function reference(ref, from) {
  if (ref.startsWith('data:')) { references.push({ from, ref: 'data:', local: true }); return null; }
  const file = resolveGamePath(ref, from);
  assert.ok(file && existsSync(join(game, file)) && lstatSync(join(game, file)).isFile(), `Nonlocal or missing reference ${from} -> ${ref}`);
  references.push({ from, ref, file, local: true }); return file;
}
function script(file) {
  if (reachable.has(file)) return;
  reachable.add(file);
  const source = readFileSync(join(game, file), 'utf8');
  const parse = spawnSync(process.execPath, ['--check', '--input-type=module'], { input: source, encoding: 'utf8' });
  assert.equal(parse.status, 0, `${file} does not parse: ${parse.stderr}`);
  for (const specifier of sourceImports(source)) { const target = reference(specifier, file); if (target && /\.(m?js)$/.test(target)) script(target); }
}
for (const item of facts.links) reference(item.href, 'index.html');
for (const item of facts.resources) reference(item.src, 'index.html');
for (const item of facts.scripts) {
  if (item.src) { const file = reference(item.src, 'index.html'); if (file) script(file); }
  else if (item.type === 'module') for (const specifier of sourceImports(item.text)) { const file = reference(specifier, 'index.html'); if (file) script(file); }
}
check('reachable-local-references-and-module-syntax', true, { reachableScripts: reachable.size, references: references.length });
const screenshots = [];
for (const name of readdirSync(join(root, 'screenshots')).filter(name => !name.startsWith('.')).sort()) {
  assert.ok(/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(name));
  const bytes = readFileSync(join(root, 'screenshots', name));
  assert.ok(bytes.length <= 262144 && bytes[0] === 255 && bytes[1] === 216 && bytes.at(-2) === 255 && bytes.at(-1) === 217, `Invalid or oversized JPEG: ${name}`);
  let width = 0, height = 0, offset = 2;
  while (offset < bytes.length - 8) {
    if (bytes[offset++] !== 255) continue;
    let marker = bytes[offset++]; while (marker === 255) marker = bytes[offset++];
    if (marker === 0xDA || marker === 0xD9) break;
    if (marker === 0x01 || (marker >= 0xD0 && marker <= 0xD7)) continue;
    const length = bytes.readUInt16BE(offset);
    if ([0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF].includes(marker)) { height = bytes.readUInt16BE(offset + 3); width = bytes.readUInt16BE(offset + 5); break; }
    assert.ok(length >= 2 && offset + length <= bytes.length); offset += length;
  }
  assert.ok(Math.max(width, height) <= 1280 && Math.min(width, height) >= 480, `Screenshot dimensions ${name}: ${width}x${height}`);
  screenshots.push({ name, width, height, bytes: bytes.length });
}
check('real-capture-file-dimensions-and-count', screenshots.length >= 3 && screenshots.length <= 4, screenshots);
console.log(JSON.stringify({ status: 'PASS', checks, manifest, references, note: 'Local structural checks using the official dossier library, not the sealed server scorer. File dimensions do not authenticate screenshot provenance; the separate browser traces do.' }, null, 2));
