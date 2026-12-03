// Builds the shared workspace and the six packages of the topic once, before its test files start them.
import { buildAll } from './apps.ts';

export default async function setup(): Promise<void> {
  await buildAll();
}
