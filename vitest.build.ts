// Builds every workspace once (`npm run build`), before the scenario suites of all topics start
// their applications from their builds.
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

export default async function setup(): Promise<void> {
  await promisify(execFile)('npm', ['run', 'build'], {
    cwd: fileURLToPath(new URL('.', import.meta.url)),
  });
}
