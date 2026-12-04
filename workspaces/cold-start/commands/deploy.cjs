'use strict';
/*
 * Copies a built application of the cold-start topic out of the repository, as it is deployed:
 *
 *   <target>/<side>/          package.json, dist/ and node_modules/ with the production packages
 *   <target>/<side>-bundle/   the files of dist-bundle/: no package.json, and no node_modules but
 *                             the packages the side leaves out of its bundle (`beside` in
 *                             bundle.cjs: class-validator and class-transformer for NestJS)
 *   <target>/nest-bundle-naive/   the NestJS bundle with every package inside, nothing beside it
 *
 * Why not start from the workspace: the monorepo hoists the packages of every topic into one
 * `node_modules`, and NestJS loads `@nestjs/microservices` and `@nestjs/websockets` at its start
 * whenever they can be found (`optionalRequire` in `nest-application.js`). Other topics install
 * them, this application does not, so a start from the workspace would load packages that an
 * installation of this application never has. The same holds for a bundle: a package left out of
 * it must not be found beside it.
 *
 * The production packages are what `npm install --omit=dev` would install for the application
 * alone: its `dependencies`, theirs, their `optionalDependencies` when installed, and the peers a
 * package does not mark optional. They are copied from the repository's `node_modules` with their
 * places kept (a nested copy stays nested), so nothing is downloaded and the versions are those of
 * `package-lock.json`.
 *
 *   node workspaces/cold-start/commands/deploy.cjs <target>   # both sides, prints what was copied
 */
const fs = require('node:fs');
const path = require('node:path');

const TOPIC = path.resolve(__dirname, '..');
const REPO = path.resolve(TOPIC, '..', '..');
const MODULES = path.join(REPO, 'node_modules');

const { SIDES } = require('./bundle.cjs');

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

/** The folder of package `name` as code in `from` resolves it, inside the repository. */
function resolvePackage(name, from) {
  let dir = from;
  for (;;) {
    const candidate = path.join(dir, 'node_modules', name);
    if (fs.existsSync(path.join(candidate, 'package.json'))) return fs.realpathSync(candidate);
    if (dir === REPO) return undefined;
    dir = path.dirname(dir);
  }
}

/**
 * The production packages of the application in `appDir`, or only those of its dependencies in
 * `roots`: folders under the repository's node_modules.
 */
function productionPackages(appDir, roots) {
  const found = new Set();
  const queue = [appDir];
  if (roots !== undefined) {
    queue.pop();
    for (const name of roots) {
      const folder = resolvePackage(name, appDir);
      found.add(folder);
      queue.push(folder);
    }
  }
  while (queue.length > 0) {
    const dir = queue.pop();
    const pkg = readJson(path.join(dir, 'package.json'));
    const optionalPeers = Object.entries(pkg.peerDependenciesMeta ?? {})
      .filter(([, meta]) => meta.optional === true)
      .map(([name]) => name);
    const required = [
      ...Object.keys(pkg.dependencies ?? {}),
      ...Object.keys(pkg.peerDependencies ?? {}).filter((name) => !optionalPeers.includes(name)),
    ];
    const optional = Object.keys(pkg.optionalDependencies ?? {});
    for (const name of new Set([...required, ...optional])) {
      const folder = resolvePackage(name, dir);
      if (folder === undefined) {
        if (optional.includes(name)) continue;
        throw new Error(`${name} of ${pkg.name} is not installed`);
      }
      if (!folder.startsWith(MODULES + path.sep)) {
        throw new Error(`${name} of ${pkg.name} is a workspace, not an installed package`);
      }
      if (found.has(folder)) continue;
      found.add(folder);
      queue.push(folder);
    }
  }
  return [...found].sort();
}

/** The files and bytes under a folder. */
function sizeOf(dir) {
  let files = 0;
  let bytes = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true, recursive: true })) {
    if (!entry.isFile()) continue;
    files += 1;
    bytes += fs.statSync(path.join(entry.parentPath, entry.name)).size;
  }
  return { files, bytes };
}

/**
 * Copies one side into `target` and answers what it copied: the packages and the sizes of the
 * installation, of `dist/` and of the bundle's folder.
 */
function deploy(side, target) {
  const appDir = path.join(TOPIC, side);
  const plain = path.join(target, side);
  const bundle = path.join(target, `${side}-bundle`);
  fs.rmSync(plain, { recursive: true, force: true });
  fs.rmSync(bundle, { recursive: true, force: true });
  fs.mkdirSync(plain, { recursive: true });
  fs.copyFileSync(path.join(appDir, 'package.json'), path.join(plain, 'package.json'));
  fs.cpSync(path.join(appDir, 'dist'), path.join(plain, 'dist'), { recursive: true });
  const install = (folders, to) => {
    for (const folder of folders) {
      // A package's own nested node_modules are copied only when they are in the list themselves.
      fs.cpSync(folder, path.join(to, 'node_modules', path.relative(MODULES, folder)), {
        recursive: true,
        dereference: true,
        filter: (source) => path.basename(source) !== 'node_modules',
      });
    }
  };
  const named = (folders) =>
    folders.map((folder) => {
      const name = path.relative(MODULES, folder).split(`${path.sep}node_modules${path.sep}`).pop();
      return `${name}@${readJson(path.join(folder, 'package.json')).version}`;
    });
  const packages = productionPackages(appDir);
  install(packages, plain);
  const naive = path.join(appDir, 'dist-bundle', 'naive');
  fs.cpSync(path.join(appDir, 'dist-bundle'), bundle, {
    recursive: true,
    filter: (source) => source !== naive,
  });
  const beside = SIDES[side].beside ?? [];
  const besidePackages = beside.length > 0 ? productionPackages(appDir, beside) : [];
  install(besidePackages, bundle);
  if (fs.existsSync(naive)) {
    const to = path.join(target, `${side}-bundle-naive`);
    fs.rmSync(to, { recursive: true, force: true });
    fs.cpSync(naive, to, { recursive: true });
  }
  return {
    plain,
    bundle,
    packages: named(packages),
    besidePackages: named(besidePackages),
    installed: sizeOf(path.join(plain, 'node_modules')),
    dist: sizeOf(path.join(plain, 'dist')),
    bundled: sizeOf(bundle),
  };
}

if (require.main === module) {
  const target = process.argv[2];
  if (target === undefined) {
    process.stderr.write('usage: deploy.cjs <target folder>\n');
    process.exit(2);
  }
  for (const side of ['leyyo', 'nest']) {
    const { packages, besidePackages, installed, dist, bundled } = deploy(side, path.resolve(target));
    process.stdout.write(
      `${JSON.stringify({ side, packages: packages.length, besidePackages, installed, dist, bundled })}\n`,
    );
  }
}

module.exports = { deploy };
