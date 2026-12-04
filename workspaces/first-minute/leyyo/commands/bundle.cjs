'use strict';
/*
 * What the Leyyo side writes to be bundled: every built entry of `dist/` into one ES module of
 * `dist-bundle/`, as a function package carries it (`node dist-bundle/main.mjs`).
 *
 *   node commands/bundle.cjs
 */
const fs = require('node:fs');
const path = require('node:path');
const esbuild = require('esbuild');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'dist-bundle');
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

// The files pdfkit reads beside its own file at run time; `/reports` fails without them.
fs.copyFileSync(path.join(MODULES, 'unicode-properties', 'data.trie'), path.join(OUT, 'data.trie'));
for (const folder of ['data', 'standard-fonts']) {
  fs.cpSync(path.join(MODULES, 'pdfkit', 'js', folder), path.join(OUT, folder), { recursive: true });
}
