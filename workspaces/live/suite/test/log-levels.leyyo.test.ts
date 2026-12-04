// Part A on Leyyo: the hub's logger area sets the level of named loggers on every process.
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import type { ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';
import { TextServer } from './text-server.ts';
import { HookServer } from './hook-server.ts';
import { ALL_LINES, linesOf, recordsOf, written } from './log-lines.ts';
import { PODS, startLeyyoPod, startLeyyoPods, TEST_TIMEOUT_MS, type PodPair } from './pods.ts';

const CHANNEL = 'logger.levels-changed';
/** What the todo asks for: billing down to warn, reports off, nothing else touched. */
const QUIETER = { 'velo.billing': 'warn', 'velo.reports': 'silent' } as const;
const QUIET_LINES = linesOf({
  'velo.billing': ['warn', 'error'],
  'velo.reports': [],
  'velo.orders': ['debug', 'info', 'warn', 'error'],
});

describe('log levels changed through the hub: Leyyo', () => {
  let hook: HookServer;
  let text: TextServer;
  let pods: PodPair;

  /** Waits until both processes wrote the audit line of a version of the levels. */
  const applied = async (version: number): Promise<void> => {
    for (const pod of PODS) {
      const output = await pods
        .of(pod)
        .outputMatching(
          new RegExp(
            `"log levels change from the hub","fields":\\{"kind":"a change","version":${String(version)},`,
          ),
          5_000,
        );
      assert.match(output, new RegExp(`"kind":"a change","version":${String(version)},`), pod);
    }
  };

  beforeAll(async () => {
    hook = await HookServer.start();
    text = await TextServer.start();
    hook.setState('logger.levels', { version: 0, levels: {} });
    pods = await startLeyyoPods(hook, text);
    await hook.polled(PODS, CHANNEL);
  }, TEST_TIMEOUT_MS);

  afterAll(async () => {
    await pods.stop();
    await text.stop();
    await hook.stop();
  });

  test(
    '[nvl-t282] Leyyo: a hub command sets velo.billing to warn and velo.reports to silent; on both processes only those loggers change',
    async () => {
      for (const pod of PODS) {
        assert.deepEqual(await written(pods.of(pod), 'before'), ALL_LINES, pod);
      }
      await hook.push(CHANNEL, { version: 1, levels: QUIETER, reason: 'too much noise' });
      await applied(1);
      for (const pod of PODS) {
        assert.deepEqual(await written(pods.of(pod), 'after'), QUIET_LINES, pod);
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t283] Leyyo: the change is written by the audit loggers of each process before it applies, and a `*: silent` sent over the hub silences neither them nor the next change',
    async () => {
      for (const pod of PODS) {
        const app = pods.of(pod);
        const [atStart, hub] = recordsOf(app, 'leyyo.audit.hub');
        // The state the process took at its start is audited the same way.
        assert.deepEqual(
          atStart?.fields,
          { kind: 'the state at start', version: 0, levels: {} },
          pod,
        );
        assert.deepEqual(
          { level: hub?.level, message: hub?.message, fields: hub?.fields },
          {
            level: 'warn',
            message: 'log levels change from the hub',
            fields: { kind: 'a change', version: 1, levels: QUIETER, reason: 'too much noise' },
          },
          pod,
        );
        const levels = recordsOf(app, 'leyyo.audit.LogLevels').find(
          (r) => r.fields?.['reason'] === 'too much noise',
        );
        assert.deepEqual(
          { level: levels?.level, message: levels?.message, fields: levels?.fields },
          {
            level: 'warn',
            message: 'log levels changed',
            fields: { source: 'ota', actor: 'hub', reason: 'too much noise', changes: QUIETER },
          },
          pod,
        );
        // Written before the levels applied: the audit lines stand before the first quieter run.
        assert.ok(
          app.output.indexOf('"logger":"leyyo.audit.hub"') < app.output.indexOf('after warn'),
          pod,
        );
      }
      await hook.push(CHANNEL, { version: 2, levels: { '*': 'silent' } });
      await applied(2);
      await hook.push(CHANNEL, { version: 3, levels: { 'velo.orders': 'error' } });
      await applied(3);
      for (const pod of PODS) {
        const app = pods.of(pod);
        await app.send({ method: 'GET', path: '/logs/silenced' });
        await app.outputMatching(/silenced error/, 500);
        // `*` is the general level: the loggers with a rule of their own keep it.
        assert.deepEqual(
          [...app.output.matchAll(/"logger":"(velo\.[a-z]+)","message":"silenced (\w+)"/g)].map(
            (m) => `${String(m[1])} ${String(m[2])}`,
          ),
          ['velo.billing warn', 'velo.billing error', 'velo.orders error'],
          pod,
        );
        assert.deepEqual(
          recordsOf(app, 'leyyo.audit.hub').map((r) => r.fields?.['version']),
          [0, 1, 2, 3],
          pod,
        );
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t284] Leyyo: a command with `null` for the same loggers reverts the change on both processes',
    async () => {
      await hook.push(CHANNEL, {
        version: 4,
        levels: { 'velo.billing': null, 'velo.reports': null, 'velo.orders': null, '*': null },
        reason: 'back to normal',
      });
      await applied(4);
      for (const pod of PODS) {
        assert.deepEqual(await written(pods.of(pod), 'reverted'), ALL_LINES, pod);
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t285] Leyyo: a command without the signature of the central application is dropped with a warning; no level changes',
    async () => {
      hook.pushUnsigned(CHANNEL, { version: 5, levels: { 'velo.orders': 'silent' } });
      for (const pod of PODS) {
        const app = pods.of(pod);
        const output = await app.outputMatching(
          /"a hub message without a valid signature is dropped","fields":\{"channel":"logger\.levels-changed"/,
          5_000,
        );
        assert.match(
          output,
          /"level":"warn","logger":"leyyo\.core\.Hub","message":"a hub message without a valid signature is dropped","fields":\{"channel":"logger\.levels-changed","reason":"unsigned"\}/,
          pod,
        );
        assert.deepEqual(await written(app, 'unsigned'), ALL_LINES, pod);
        assert.deepEqual(
          recordsOf(app, 'leyyo.audit.hub').map((r) => r.fields?.['version']),
          [0, 1, 2, 3, 4],
          pod,
        );
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t286] Leyyo: a process that starts after the change asks the hub for the levels at its start and has them with no new command, before its server listens',
    async () => {
      hook.setState('logger.levels', { version: 6, levels: QUIETER });
      let late: ShopApp | undefined;
      try {
        late = await startLeyyoPod(hook, text, 'pod-c');
        // Since @leyyo/core 2.0.166 the server listens in the last stage of the start, so the
        // state is asked for and applied before the port is open: no request meets the old levels.
        const output = await late.outputMatching(/"message":"application started"/, 5_000);
        assert.match(output, /"kind":"the state at start","version":6/);
        const lines = output.trim().split('\n');
        const indexOf = (part: string): number => lines.findIndex((l) => l.includes(part));
        const asked = indexOf('"kind":"the state at start"');
        const applied = indexOf('"logger":"leyyo.audit.LogLevels","message":"log levels changed"');
        const listening = indexOf('"message":"http server listening"');
        assert.ok(asked !== -1 && asked < applied, output);
        assert.ok(applied < listening, output);
        assert.ok(listening < indexOf('"message":"application started"'), output);
        assert.deepEqual(await written(late, 'late'), QUIET_LINES);
        const [hub] = recordsOf(late, 'leyyo.audit.hub');
        assert.deepEqual(hub?.fields, { kind: 'the state at start', version: 6, levels: QUIETER });
      } finally {
        await late?.stop();
      }
    },
    TEST_TIMEOUT_MS,
  );
});
