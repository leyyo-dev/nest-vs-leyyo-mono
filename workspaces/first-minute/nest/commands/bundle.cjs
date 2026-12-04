'use strict';
/*
 * What the NestJS side writes to be bundled: every built entry of `dist/` into one ES module of
 * `dist-bundle/`, as a function package carries it (`node dist-bundle/lazy-main.mjs`).
 *
 *   node commands/bundle.cjs
 */
const fs = require('node:fs');
const path = require('node:path');
const esbuild = require('esbuild');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'dist-bundle');
const MODULES = path.resolve(ROOT, '..', '..', '..', 'node_modules');

// The packages NestJS loads with a `require` in a `try`, or only when a transport is used; left
// out of the file. Those that are not installed stop the build when they are not listed.
const OPTIONAL = [
  '@nats-io/transport-node',
  '@nestjs/platform-socket.io',
  'amqp-connection-manager',
  'amqplib',
  'ioredis',
  'mqtt',
  '@grpc/grpc-js',
  '@grpc/proto-loader',
];

for (const entry of ['eager-main', 'lazy-main']) {
  esbuild.buildSync({
    entryPoints: [path.join(ROOT, 'dist', `${entry}.js`)],
    outfile: path.join(OUT, `${entry}.mjs`),
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node24',
    external: OPTIONAL,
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
