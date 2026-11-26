import { defineLeyyoConfig } from './vitest.shared.ts';

// Every topic at once; each topic also has its own config for its own `npm test`. The root builds
// every workspace once before (`vitest.build.ts`), instead of each topic's own build setup.
export default defineLeyyoConfig({
  include: ['workspaces/*/suite/test/**/*.test.ts'],
  coverage: [],
  globalSetup: ['vitest.build.ts'],
});
