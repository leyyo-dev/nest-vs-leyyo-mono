// Builds the shared workspace and the applications of the topic once, before its test files start them.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { apps, official } from './apps.ts';

export default async function setup(): Promise<void> {
  await apps.build();
  await promisify(execFile)('npm', ['run', 'build'], { cwd: official.folderOf('nest') });
}
