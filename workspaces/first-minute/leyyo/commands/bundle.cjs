'use strict';
/*
 * What the Leyyo side writes to be bundled: every built entry of `dist/` into one ES module of
 * `dist-bundle/`, as a function package carries it, (`node dist-bundle/main.mjs`).
 *
 *   node commands/bundle.cjs
 */
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const esbuild = require('esbuild');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'dist-bundle');
const SPLIT = path.join(ROOT, 'dist-split');
const MODULES = path.resolve(ROOT, '..', '..', '..', 'node_modules');

for (const entry of ['main', 'units-main', 'eager-main']) {
  esbuild.buildSync({
    entryPoints: [path.join(ROOT, 'dist', `${entry}.js`)],
    outfile: path.join(OUT, `${entry}.mjs`),
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node24',
    // Leyyo finds a lazy class by the FQN of its class name; esbuild renames a class that shares
    // its name with another (`RentalsController2`) unless the names are kept.
    keepNames: true,
    logLevel: 'error',
    // The CommonJS packages inside the ES module `require` the built-ins of Node.js.
    banner: {
      js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);",
    },
  });
}

// The same entries split (`splitting`): one small file per entry and the code they share, or
// that a lazy area imports, in chunks beside them, loaded when first imported.
esbuild.buildSync({
  entryPoints: Object.fromEntries(['main', 'units-main', 'eager-main'].map((e) => [e, path.join(ROOT, 'dist', `${e}.js`)])),
  outdir: SPLIT,
  splitting: true,
  outExtension: { '.js': '.mjs' },
  // pdfkit reads its data files beside the file its code is in: the chunks stay beside the entries.
  chunkNames: '[name]-[hash]',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node24',
    keepNames: true,
  logLevel: 'error',
  banner: {
    js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);",
  },
});

// The files pdfkit reads beside its own file at run time; `/reports` fails without them. And, as
// "Next to a bundle" of the README of @leyyo/build says, the assets of the application and of its
// packages (`leyyo-build assets`): the records of `leyyo extract` among them, without which the core
// does not start in production (`leyyo.core.di.records.missing`, since @leyyo/core 2.0.29x).
for (const out of [OUT, SPLIT]) {
  execFileSync(path.join(MODULES, '.bin', 'leyyo-build'), ['assets', out], {
    cwd: ROOT,
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  fs.copyFileSync(path.join(MODULES, 'unicode-properties', 'data.trie'), path.join(out, 'data.trie'));
  for (const folder of ['data', 'standard-fonts']) {
    fs.cpSync(path.join(MODULES, 'pdfkit', 'js', folder), path.join(out, folder), { recursive: true });
  }
}
