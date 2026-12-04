// Builds both applications of the topic once (tsc and the bundles), before the test file starts them.
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

export default async function setup(): Promise<void> {
  for (const side of ['leyyo', 'nest']) {
    await promisify(execFile)('npm', ['run', 'build'], {
      cwd: fileURLToPath(new URL(`../../${side}`, import.meta.url)),
    });
  }
}
