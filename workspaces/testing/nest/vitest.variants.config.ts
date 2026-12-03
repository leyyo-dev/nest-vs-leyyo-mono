import { mergeConfig } from 'vitest/config';
import base from './vitest.config.ts';

// The observations of the topic in `test/variants/`, kept out of the team's own `npm test`.
// `globals` is for Suites: its Vitest doubles read `vi` as a global ("vi is not defined" without it).
export default mergeConfig(base, {
  test: { include: ['test/variants/*.test.ts'], globals: true },
});
