// Part A on NestJS: the built-in logger, a hand-written logger per context, and nestjs-pino.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { ALL_LINES, linesOf, written } from './log-lines.ts';
import { PODS, startNestPods, TEST_TIMEOUT_MS } from './pods.ts';

const WARN_UP = ['warn', 'error'];
const EVERY_LOGGER_WARN = linesOf({
  'velo.billing': WARN_UP,
  'velo.reports': WARN_UP,
  'velo.orders': WARN_UP,
});

describe('log levels changed while running: NestJS', () => {
  test(
    '[nvl-t287] NestJS: `Logger.overrideLogger(levels)` behind a route of the team changes every context of the process it reaches; the other process is not told and nothing is written about the change',
    async () => {
      const pods = await startNestPods('main');
      try {
        for (const pod of PODS) {
          assert.deepEqual(await written(pods.of(pod), 'before'), ALL_LINES, pod);
        }
        const a = pods.of('pod-a');
        const lengthBefore = a.output.length;
        const reply = await a.send({
          method: 'POST',
          path: '/admin/log-levels',
          body: { levels: ['warn', 'error'] },
        });
        assert.equal(reply.status, 204);
        await new Promise((resolve) => {
          setTimeout(resolve, 300);
        });
        assert.equal(a.output.length, lengthBefore);
        // No level per context: billing, reports and orders move together.
        assert.deepEqual(await written(a, 'after'), EVERY_LOGGER_WARN);
        assert.deepEqual(await written(pods.of('pod-b'), 'after'), ALL_LINES);
      } finally {
        await pods.stop();
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t288] NestJS, hand-written: a ConsoleLogger subclass with a table per context and its route do what the todo asks on the process that is called; the other process waits for its own call',
    async () => {
      const pods = await startNestPods('per-context.main');
      const quiet = linesOf({
        'velo.billing': WARN_UP,
        'velo.reports': [],
        'velo.orders': ['debug', 'info', 'warn', 'error'],
      });
      const put = (pod: (typeof PODS)[number], context: string, body: unknown): Promise<number> =>
        pods
          .of(pod)
          .send({ method: 'POST', path: `/admin/log-levels/${context}`, body })
          .then((r) => r.status);
      try {
        assert.equal(await put('pod-a', 'velo.billing', { levels: ['warn', 'error'] }), 204);
        assert.equal(await put('pod-a', 'velo.reports', { levels: [] }), 204);
        assert.deepEqual(await written(pods.of('pod-a'), 'after'), quiet);
        assert.deepEqual(await written(pods.of('pod-b'), 'after'), ALL_LINES);
        // Nothing is written about the change itself.
        assert.doesNotMatch(
          pods.of('pod-a').output.split('successfully started')[1] ?? '',
          /admin|levels/i,
        );
        // Reverted the same way, one call per context and process.
        assert.equal(await put('pod-a', 'velo.billing', {}), 204);
        assert.equal(await put('pod-a', 'velo.reports', {}), 204);
        assert.deepEqual(await written(pods.of('pod-a'), 'reverted'), ALL_LINES);
      } finally {
        await pods.stop();
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t289] NestJS with nestjs-pino: `PinoLogger.root.level` behind a route, the runtime path of its README, is one level for every context of the process it reaches',
    async () => {
      const pods = await startNestPods('pino.main');
      try {
        for (const pod of PODS) {
          assert.deepEqual(await written(pods.of(pod), 'before'), ALL_LINES, pod);
        }
        const reply = await pods
          .of('pod-a')
          .send({ method: 'POST', path: '/admin/pino-level', body: { level: 'warn' } });
        assert.equal(reply.status, 204);
        assert.deepEqual(await written(pods.of('pod-a'), 'after'), EVERY_LOGGER_WARN);
        assert.deepEqual(await written(pods.of('pod-b'), 'after'), ALL_LINES);
      } finally {
        await pods.stop();
      }
    },
    TEST_TIMEOUT_MS,
  );
});
