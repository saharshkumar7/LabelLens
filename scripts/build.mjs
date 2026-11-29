#!/usr/bin/env node
// Zero-dependency validate + build.   node scripts/build.mjs [--check]
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, resolve, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const errors = [];
const isLocal = u => !/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(u);

// 1. local assets referenced by index.html
const html = readFileSync(join(root, 'index.html'), 'utf8');
const refs = new Set([...html.matchAll(/\b(?:src|href)="([^"#]+)"/g)].map(m => m[1]).filter(isLocal).map(u => u.split('?')[0]));

// 2. files listed in the service worker's offline cache
const sw = readFileSync(join(root, 'sw.js'), 'utf8');
const shell = sw.match(/const SHELL = \[([\s\S]*?)\];/);
if (shell) { for (const m of shell[1].matchAll(/'([^']+)'/g)) if (m[1] !== './') refs.add(m[1]); }
else errors.push('Could not find SHELL list in sw.js');

for (const f of refs) if (!existsSync(join(root, f))) errors.push(`Missing file: ${f}`);

// 3. JS syntax
const jsFiles = [...readdirSync(join(root, 'js')).filter(f => extname(f) === '.js').map(f => join('js', f)), 'sw.js'];
for (const f of jsFiles) {
  try { execFileSync(process.execPath, ['--check', join(root, f)], { stdio: 'pipe' }); }
  catch (e) { errors.push(`Syntax error in ${f}\n${e.stderr?.toString() ?? e.message}`); }
}

if (errors.length) { console.error('\n✖ Check failed:\n' + errors.map(e => '  - ' + e).join('\n')); process.exit(1); }
console.log(`✔ Checks passed (${refs.size} referenced files, ${jsFiles.length} JS files)`);
if (process.argv.includes('--check')) process.exit(0);

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
for (const e of ['index.html', 'manifest.webmanifest', 'sw.js', 'assets', 'css', 'js'])
  if (existsSync(join(root, e))) cpSync(join(root, e), join(dist, e), { recursive: true });
writeFileSync(join(dist, '.nojekyll'), '');
const size = d => readdirSync(d, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? size(join(d, e.name)) : statSync(join(d, e.name)).size), 0);
console.log(`✔ Built ./dist (${(size(dist) / 1024).toFixed(0)} KB) with Node ${process.version}`);
