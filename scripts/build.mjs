// Bundles the renderer with esbuild into build/renderer (no network access needed at runtime).
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const out = path.join(root, 'build', 'renderer');
const watch = process.argv.includes('--watch');
const dev = watch || process.argv.includes('--dev');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

const common = {
  bundle: true, target: ['chrome120'], minify: !dev, sourcemap: dev ? 'inline' : false,
  loader: { '.json': 'json' }, logLevel: 'info', legalComments: 'none',
};
const builds = [
  { ...common, entryPoints: [path.join(root, 'src/renderer/app.js')], outfile: path.join(out, 'app.js'), format: 'iife' },
  { ...common, entryPoints: [path.join(root, 'src/renderer/games/chess/worker.js')], outfile: path.join(out, 'chess-worker.js'), format: 'iife' },
];
fs.copyFileSync(path.join(root, 'src/renderer/index.html'), path.join(out, 'index.html'));
fs.copyFileSync(path.join(root, 'node_modules/sql.js/dist/sql-wasm-browser.wasm'), path.join(out, 'sql-wasm.wasm'));

if (watch) {
  for (const b of builds) (await esbuild.context(b)).watch();
} else {
  await Promise.all(builds.map((b) => esbuild.build(b)));
  console.log('Renderer built →', path.relative(root, out));
}
