'use strict';

// Lints the repository one topic at a time. One ESLint process over every workspace keeps the
// type information of all of them and runs out of memory; a process per topic stays small.
// Usage: node commands/lint.cjs [--fix]

const { spawnSync } = require('node:child_process');
const { readdirSync } = require('node:fs');
const { join } = require('node:path');

const root = join(__dirname, '..');
const eslint = join(root, 'node_modules', 'eslint', 'bin', 'eslint.js');
const extra = process.argv.slice(2);
const topics = readdirSync(join(root, 'workspaces'), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => join('workspaces', entry.name))
  .sort();
const runs = [['.', '--ignore-pattern', 'workspaces/'], ...topics.map((topic) => [topic])];

let failed = 0;
for (const args of runs) {
  const result = spawnSync(
    process.execPath,
    ['--max-old-space-size=8192', eslint, '--no-error-on-unmatched-pattern', ...args, ...extra],
    { cwd: root, stdio: 'inherit' },
  );
  if (result.status !== 0) {
    failed += 1;
    console.error(`lint failed: ${args[0]}`);
  }
}
process.exit(failed === 0 ? 0 : 1);
