'use strict';
/*
 * Puts a second copy of an installed package next to the built files of a "plugin" of an
 * application of this topic (mistake 10: two copies of the framework in node_modules):
 *
 *   node ../commands/second-copy.cjs @leyyo/core dist/second-copy/plugin
 *
 * It copies `node_modules/<package>` (found upwards from the current folder, as Node.js resolves
 * it) to `<target>/node_modules/<package>`. The files in `<target>` then load that copy, every
 * other file of the application the installed one, as when a dependency brings its own version.
 * Nothing outside the application's `dist/` is written.
 */
const fs = require('node:fs');
const path = require('node:path');

const [name, target] = process.argv.slice(2);
if (!name || !target) {
  console.error('usage: second-copy.cjs <package> <target folder>');
  process.exit(2);
}

function installedFolderOf(packageName) {
  let folder = process.cwd();
  for (;;) {
    const candidate = path.join(folder, 'node_modules', packageName);
    if (fs.existsSync(path.join(candidate, 'package.json'))) {
      return candidate;
    }
    const parent = path.dirname(folder);
    if (parent === folder) {
      console.error(`${packageName} is not installed above ${process.cwd()}`);
      process.exit(1);
    }
    folder = parent;
  }
}

const copy = path.join(target, 'node_modules', name);
fs.rmSync(copy, { recursive: true, force: true });
fs.cpSync(installedFolderOf(name), copy, { recursive: true, dereference: true });
