import { defineLeyyoConfig } from '../../../vitest.shared.ts';

export default defineLeyyoConfig({
  include: ['test/**/*.test.ts'],
  coverage: [],
  globalSetup: ['test/build.setup.ts'],
});
