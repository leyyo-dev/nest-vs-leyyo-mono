'use strict';
/*
 * Bundles the built entries of one application of the cold-start topic into one file each, with
 * esbuild: `dist/<entry>.js` becomes `dist-bundle/<entry>.mjs`. The last step of each
 * application's `npm run build`.
 *
 *   node ../commands/bundle.cjs leyyo     # in workspaces/cold-start/leyyo
 *   node ../commands/bundle.cjs nest      # in workspaces/cold-start/nest
 *
 * The method is that of `workspaces/lazy/commands/stats.cjs` (nvl-9): the output of `tsc` is
 * bundled, not the sources (esbuild writes no decorator type metadata, which NestJS needs), every
 * package inside, the class names kept (`keepNames`: Leyyo takes an FQN from a class name), a
 * `require` for the CommonJS packages, no minifying and no code splitting. What a side needs
 * beyond that is said at its entry below.
 *
 * NestJS gets one bundle more, `dist-bundle/naive/express-50.main.mjs`, with class-validator and
 * class-transformer inside like every other package: the suite starts it to show what it answers
 * (nvl-t844); it is not measured.
 */
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const TOPIC = path.resolve(__dirname, '..');
const REPO = path.resolve(TOPIC, '..', '..');

const SIDES = {
  leyyo: {
    entries: ['main-50', 'main-200'],
    external: [],
    naive: [],
    // "Next to a bundle" of the README of @leyyo/build: the assets of the packages (texts, type
    // records) are copied beside the bundle, where `packageAssets` of the core reads them.
    after: (cwd) => {
      execFileSync(path.join(REPO, 'node_modules', '.bin', 'leyyo-build'), ['assets', 'dist-bundle'], {
        cwd,
        stdio: ['ignore', 'ignore', 'inherit'],
      });
    },
  },
  nest: {
    entries: ['express-50.main', 'express-200.main', 'fastify-50.main', 'fastify-200.main'],
    // What NestJS imports only when it is installed or when a feature is used, and what an
    // installation of this application does not have: left out, as a bundle of the application
    // built on its own would have to (there esbuild fails on each of them). The list of nvl-9 and
    // the optional packages of the core and of the Fastify platform. In this repository other
    // topics install most of them, so without the list they would be bundled in.
    external: [
      '@nats-io/transport-node',
      '@nestjs/platform-socket.io',
      'amqp-connection-manager',
      'amqplib',
      'ioredis',
      'mqtt',
      '@grpc/grpc-js',
      '@grpc/proto-loader',
      '@nestjs/microservices',
      '@nestjs/websockets',
      '@fastify/multipart',
      '@fastify/static',
      '@fastify/view',
    ],
    // `PartialType` of @nestjs/mapped-types reads class-validator and class-transformer through
    // `createRequire(import.meta.url)`, which esbuild leaves out of a bundle without a warning
    // (the comment of `loadPackageSync` in @nestjs/common says so, and that an application
    // bundled with esbuild has to mark such a package as external). So the two are left out and
    // deployed beside the bundle (`deploy.cjs`): one copy, the one `ValidationPipe` uses too.
    beside: ['class-validator', 'class-transformer'],
    naive: ['express-50.main'],
    after: () => undefined,
  },
};

function bundle(side) {
  const esbuild = require(path.join(REPO, 'node_modules', 'esbuild'));
  const { entries, external, beside = [], naive, after } = SIDES[side];
  const cwd = path.join(TOPIC, side);
  const out = path.join(cwd, 'dist-bundle');
  fs.rmSync(out, { recursive: true, force: true });
  const builds = [
    ...entries.map((entry) => ({ entry, folder: out, left: [...external, ...beside] })),
    ...naive.map((entry) => ({ entry, folder: path.join(out, 'naive'), left: external })),
  ];
  for (const { entry, folder, left } of builds) {
    esbuild.buildSync({
      entryPoints: [path.join(cwd, 'dist', `${entry}.js`)],
      outfile: path.join(folder, `${entry}.mjs`),
      bundle: true,
      platform: 'node',
      format: 'esm',
      target: 'node24',
      keepNames: true,
      external: left.flatMap((name) => [name, `${name}/*`]),
      logLevel: 'error',
      banner: {
        js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);",
      },
    });
  }
  after(cwd);
}

if (require.main === module) {
  const side = process.argv[2];
  if (!(side in SIDES)) {
    process.stderr.write('usage: bundle.cjs leyyo|nest\n');
    process.exit(2);
  }
  bundle(side);
}

module.exports = { SIDES };
