// Builds the two price lists, then the shared workspace and both applications of the topic,
// once, before its test files start them.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { apps } from './apps.ts';

export default async function setup(): Promise<void> {
  for (const library of ['prices-leyyo', 'prices-nest']) {
    const built = spawnSync('npm', ['run', 'build'], {
      cwd: fileURLToPath(new URL(`../../${library}`, import.meta.url)),
      stdio: 'inherit',
    });
    if (built.status !== 0) {
      throw new Error(`${library} did not build`);
    }
  }
  await apps.build();
}
