// Builds the shared workspace and both applications of the topic once, before its test files
// start them, and removes the changed copies of the applications when the run ends.
import { apps } from './apps.ts';
import { removeCopies } from './sides.ts';

export default async function setup(): Promise<() => void> {
  removeCopies();
  await apps.build();
  return removeCopies;
}
