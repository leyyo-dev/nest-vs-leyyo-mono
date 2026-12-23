// Builds the shared workspace and both applications of the topic once, before its test files start them.
import { apps } from './apps.ts';

export default async function setup(): Promise<void> {
  await apps.build();
}
