#!/usr/bin/env node
/**
 * Build Image Prompt Studio for Lumiverse Spindle.
 * Concatenates src/frontend/*.js in filename order, injects JSON data,
 * and copies the backend. No bundler, no dependencies.
 */
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');

const dir = join(root, 'src/frontend');
const parts = readdirSync(dir).filter((f) => f.endsWith('.js')).sort();
const template = parts.map((f) => `/* ---- ${f} ---- */\n` + read(join('src/frontend', f))).join('\n\n');
const styles = read('src/styles.css');
const backend = read('src/backend.js');

const data = {
  library: JSON.parse(read('src/data/library.json')),
  vocab: JSON.parse(read('src/data/vocab.json')),
  presets: JSON.parse(read('src/data/presets.json')),
  characters: JSON.parse(read('src/data/characters.json')),
};

for (const token of ['__STYLES__', '__LIB__', '__VOCAB__', '__PRESETS__', '__CHARS__']) {
  if (!template.includes(token)) throw new Error(`frontend is missing ${token}`);
}

const frontend = template
  .replace('__STYLES__', JSON.stringify(styles))
  .replace('__LIB__', JSON.stringify(data.library))
  .replace('__VOCAB__', JSON.stringify(data.vocab))
  .replace('__PRESETS__', JSON.stringify(data.presets))
  .replace('__CHARS__', JSON.stringify(data.characters));

mkdirSync(join(root, 'dist'), { recursive: true });
writeFileSync(join(root, 'dist/frontend.js'), frontend, 'utf8');
writeFileSync(join(root, 'dist/backend.js'), backend, 'utf8');

console.log(`parts        ${parts.length}`);
console.log(`frontend.js  ${frontend.length.toLocaleString()} bytes`);
console.log(`backend.js   ${backend.length.toLocaleString()} bytes`);
console.log(`library      ${data.library.length} pieces`);
