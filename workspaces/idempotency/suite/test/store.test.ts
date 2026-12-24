// Idempotency (nvl-64), the store: how long a key lives, what a restart and a second process do
// to it, what a start without a store does, the keys in memory outside development, and whose keys
// are whose.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { apps } from './apps.ts';
import {
  alarmsOf,
  CHARGE,
  exitWith,
  KEY_ENV,
  ledger,
  post,
  ROWS,
  sleep,
  tokenOf,
  withShops,
} from './calls.ts';

const TIMEOUT_MS = 60_000;
const FIRST = { id: 'ch_1', ...CHARGE };
/** The lifetime of a key in the lifetime scenario. */
const TTL_MS = 2_000;

describe('idempotency: the store', () => {
  test(
    '[nvl-t572] the lifetime of a key, set to 2 s (CALLER_IDEMPOTENCY_TTL_MS on Leyyo, the ttl option on NestJS): the first result is answered within it; after it the key is forgotten and the same POST charges again on both; the hand-written map never forgets',
    async () => {
      const starts = [
        ['leyyo', 'main', { CALLER_IDEMPOTENCY_TTL_MS: String(TTL_MS) }],
        ['nest', 'main', { IDEMPOTENCY_TTL_MS: String(TTL_MS) }],
        ['nest', 'hand.main'],
      ] as const;
      await withShops(starts, async (leyyo, nest, hand) => {
        const shops = [leyyo, nest, hand];
        for (const shop of shops) {
          await post(shop, { key: 'pay-1' });
          const within = await post(shop, { key: 'pay-1' });
          assert.deepEqual([within.status, within.body], [201, FIRST]);
        }
        await sleep(TTL_MS + 500);
        const after = [];
        for (const shop of shops) {
          after.push([await post(shop, { key: 'pay-1' }), await ledger(shop)] as const);
        }
        const [onLeyyo, onNest, onHand] = after;
        assert.deepEqual(
          [onLeyyo?.[0].body['id'], onLeyyo?.[0].replayed, onLeyyo?.[1]],
          ['ch_2', null, { charges: 2, refunds: 0 }],
        );
        assert.deepEqual(
          [onNest?.[0].body['id'], onNest?.[0].replayed, onNest?.[1]],
          ['ch_2', null, { charges: 2, refunds: 0 }],
        );
        assert.deepEqual([onHand?.[0].body, onHand?.[1]], [FIRST, { charges: 1, refunds: 0 }]);
      });
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t573] a store in the memory of the process, all three rows: after a restart the key is gone and the same POST runs again; a second process of the service does not know the key of the first and runs it too',
    async () => {
      for (const [framework, entry] of ROWS) {
        const one = await apps.start(framework, entry);
        const two = await apps.start(framework, entry);
        try {
          const first = await post(one, { key: 'pay-1' });
          const elsewhere = await post(two, { key: 'pay-1' });
          assert.deepEqual([first.status, first.replayed], [201, null]);
          assert.deepEqual([elsewhere.status, elsewhere.replayed], [201, null]);
          assert.deepEqual(await ledger(one), { charges: 1, refunds: 0 });
          assert.deepEqual(await ledger(two), { charges: 1, refunds: 0 });
        } finally {
          await Promise.all([one.stop(), two.stop()]);
        }
        const restarted = await apps.start(framework, entry);
        try {
          const again = await post(restarted, { key: 'pay-1' });
          assert.deepEqual([again.status, again.replayed], [201, null]);
          assert.deepEqual(await ledger(restarted), { charges: 1, refunds: 0 });
        } finally {
          await restarted.stop();
        }
      }
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t574] no store set up, in development: neither side has anything to forget. Leyyo with nothing attached makes its two memory stores by itself at the start (it refused to start with leyyo.caller.idempotency.no-store before @leyyo/caller-idempotency 0.1.15, and made the lock store at the first call with a key before 0.1.16): the start logs two developer warnings, leyyo.caller.idempotency.memory and then leyyo.lock.memory (the other order on 0.1.16), each naming the store to attach, the server listens and only then says it started, the calls with a key log nothing more, and the key is kept; NestJS names its in-memory default in the log of the start',
    async () => {
      const nest = await apps.start('nest');
      try {
        assert.match(
          nest.output,
          /LOG \[IdempotencyModule\] IdempotencyStorage: InMemoryIdempotencyStore \(the default: state is lost on restart and not shared between instances\)/,
        );
        assert.doesNotMatch(nest.output, /WARN|ERROR/);
      } finally {
        await nest.stop();
      }
      const leyyo = await apps.start('leyyo', 'main', { DEPLOY_ENV: 'development' });
      try {
        const output = await leyyo.outputMatching(/"message":"application started"/, 5_000);
        const lines = output.trim().split('\n');
        const atStart = alarmsOf(output);
        assert.equal(atStart.length, 2, output);
        const [keys = '', held = ''] = atStart;
        // The verify hook checks the store of the keys first, then resolves the lock store.
        assert.match(held, /"level":"warn","logger":"leyyo\.core\.DeveloperWarning"/);
        assert.match(held, /"code":"leyyo\.lock\.memory"/);
        assert.match(held, /"message":"The locks of main are held in memory"/);
        assert.match(
          held,
          /"fix":"Attach a store: LockRecords\.create\('main'\)\.configure\(\{ store: 'main' \}\)\.attach\(\) of @leyyo\/lock-records, or LockCache\.create\('main'\)\.configure\(\{ cache: 'main' \}\)\.attach\(\) of @leyyo\/lock-cache\."/,
        );
        // It is a line of the start, not of a call: no route stands on it.
        assert.match(held, /"context":\{"kind":"app",/);
        assert.doesNotMatch(held, /"code\.function\.name"/);
        assert.match(keys, /"level":"warn","logger":"leyyo\.core\.DeveloperWarning"/);
        assert.match(keys, /"code":"leyyo\.caller\.idempotency\.memory"/);
        assert.match(keys, /"message":"The idempotency store main keeps its keys in memory"/);
        assert.match(
          keys,
          /"fix":"Attach a store: IdempotencyRecords\.create\('main'\)\.configure\(\{ store: 'main' \}\)\.attach\(\) of @leyyo\/caller-idempotency-records\."/,
        );
        assert.match(keys, /"context":\{"kind":"app",/);
        // The server listens in the last stage of the start, after the verify hook that made and
        // checked both stores.
        const first = lines.indexOf(keys);
        const second = lines.indexOf(held);
        const listening = lines.findIndex((l) => l.includes('"message":"http server listening"'));
        const done = lines.findIndex((l) => l.includes('"message":"application started"'));
        assert.ok(first < second && second < listening && listening < done, output);
        assert.doesNotMatch(output, /"message":"application start failed"/);
        // The keys are kept, and the calls with a key add no warning: both stores exist already.
        const charged = await post(leyyo, { key: 'pay-1' });
        const again = await post(leyyo, { key: 'pay-1' });
        await post(leyyo, { key: 'pay-2' });
        assert.deepEqual([charged.status, charged.replayed], [201, null]);
        assert.deepEqual([again.status, again.body, again.replayed], [201, FIRST, 'true']);
        assert.deepEqual(await ledger(leyyo), { charges: 2, refunds: 0 });
        assert.deepEqual(alarmsOf(leyyo.output), atStart);
      } finally {
        await leyyo.stop();
      }
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t575] the keys in memory outside development: both refuse to start in production and both start with a stated exception. NestJS refuses under NODE_ENV=production only (it starts on memory under NODE_ENV=staging and with NODE_ENV not set) and starts with allowInMemoryStorage: true; Leyyo exits with 1 before the server listens under DEPLOY_ENV=production, staging and with no environment set: one failed start names both of its memory stores, a leyyo.core.LifecycleHookError caused by one leyyo.core.MultipleError whose two refusals, the keys and then the locks, follow it as causes with their codes and fixes, both variables named; it starts only with both CALLER_IDEMPOTENCY_MEMORY_REASON and LOCK_MEMORY_REASON, logging each reason once at the start; with one reason alone it exits with 1 on the refusal of the other store, a leyyo.core.DeveloperError with its code and its fix (it started and answered 500 to every call with a key before 0.1.16)',
    async () => {
      const production = { NODE_ENV: 'production', DEPLOY_ENV: 'production' };
      const staging = { NODE_ENV: 'staging', DEPLOY_ENV: 'staging' };
      const unset = { NODE_ENV: '', DEPLOY_ENV: '' };
      const reason = 'one pod, a demo shop';

      // NestJS: only NODE_ENV=production refuses the default store.
      await assert.rejects(
        apps.start('nest', 'main', production),
        /IdempotencyStorage: no IdempotencyStore is registered, and NODE_ENV is "production": in memory, idempotency records would be lost on restart and not shared between instances\. Implement IdempotencyStore in a provider that injects IdempotencyStorage and calls `storage\.registerSource\(this\)` in its constructor, or set `allowInMemoryStorage: true` in the IdempotencyModule options to run in memory anyway\./,
      );
      const onMemory = [
        ['nest', 'main', { ...production, IDEMPOTENCY_IN_MEMORY: 'true' }],
        ['nest', 'main', staging],
        ['nest', 'main', unset],
      ] as const;
      await withShops(onMemory, async (...shops) => {
        for (const shop of shops) {
          await post(shop, { key: 'pay-1' });
          const second = await post(shop, { key: 'pay-1' });
          assert.deepEqual([second.status, second.replayed], [201, 'true']);
          assert.match(
            shop.output,
            /LOG \[IdempotencyModule\] IdempotencyStorage: InMemoryIdempotencyStore \(the default: state is lost on restart and not shared between instances\)/,
          );
          assert.doesNotMatch(shop.output, /WARN|ERROR/);
        }
      });

      // Leyyo: every environment but development and test refuses the memory stores at the start.
      // The verify hook checks the store of the keys and then the lock store before either stops
      // the start, so one failed start names both.
      // Since @leyyo/lock 2.0.5 and @leyyo/caller-idempotency 0.1.18 the fix leads with the one
      // line of a single pod, then the shared store for several pods.
      const fixOf = (variable: string, area: string, records: string): RegExp =>
        new RegExp(
          `"fix":"For an application that runs one pod, state why memory is fine; one line is enough:\\\\n${variable}='one pod'\\\\n\\(or ${area}\\.attachMemory\\('main', \\{ memory: \\{ reason: 'one pod' \\} \\}\\)\\)\\. With several pods, attach a shared store: ${records}\\.create\\('main'\\)\\.configure\\(\\{ store: 'main' \\}\\)\\.attach\\(\\)\\."`,
        );
      const LOCK_FIX = fixOf('LOCK_MEMORY_REASON', 'locks', 'LockRecords');
      const KEYS_FIX = fixOf(
        'CALLER_IDEMPOTENCY_MEMORY_REASON',
        'idempotency',
        'IdempotencyRecords',
      );
      /** The last line of a start that failed, the only error of the log, of this error name. */
      const failureOf = (output: string, name: string): string => {
        const lines = output.trim().split('\n');
        const failed = lines.findIndex((l) => l.includes('"message":"application start failed"'));
        assert.equal(failed, lines.length - 1, output);
        const log = lines[failed] ?? '';
        assert.match(log, /"level":"error","logger":"leyyo\.core\.Lifecycle"/);
        assert.ok(log.includes(`"error":{"name":"${name}",`), log);
        assert.equal(lines.filter((l) => l.includes('"level":"error"')).length, 1, output);
        assert.doesNotMatch(output, /"message":"http server listening"/);
        assert.doesNotMatch(output, /"message":"application started"/);
        return log;
      };
      const refusals = [
        [production, 'production'],
        [staging, 'staging'],
        [unset, 'production'],
      ] as const;
      for (const [env, environment] of refusals) {
        const leyyo = await exitWith('leyyo', env);
        assert.equal(leyyo.code, 1, leyyo.output);
        const log = failureOf(leyyo.output, 'leyyo.core.LifecycleHookError');
        assert.ok(
          log.includes(
            '"message":"verify hook IdempotencyHost.check failed","params":{"stage":"verify","target":"IdempotencyHost","member":"check"}',
          ),
          log,
        );
        // One error carries both refusals. Since `@leyyo/core` 2.0.211 the log lists them after it
        // as causes of their own, each with its code and its fix, the keys first: what to set is
        // in this start's log, both variables.
        const causes = (
          JSON.parse(log) as {
            error: {
              causes: { name: string; message: string; code?: string; params?: { fix?: string } }[];
            };
          }
        ).error.causes;
        assert.deepEqual(
          causes.map((c) => [c.name, c.message, c.code]),
          [
            ['leyyo.core.MultipleError', 'The stores of idempotency cannot start', undefined],
            [
              'leyyo.core.DeveloperError',
              `The idempotency store main would keep its keys in memory in ${environment}`,
              'leyyo.caller.idempotency.memory-refused',
            ],
            [
              'leyyo.core.DeveloperError',
              `The locks of main would be held in memory in ${environment}`,
              'leyyo.lock.memory-refused',
            ],
          ],
        );
        assert.match(
          causes[1]?.params?.fix ?? '',
          /^For an application that runs one pod, state why memory is fine; one line is enough:\nCALLER_IDEMPOTENCY_MEMORY_REASON='one pod'\n/,
        );
        assert.match(
          causes[2]?.params?.fix ?? '',
          /^For an application that runs one pod, state why memory is fine; one line is enough:\nLOCK_MEMORY_REASON='one pod'\n/,
        );
        // Only the start without any environment says which one it took.
        const alarms = alarmsOf(leyyo.output);
        assert.equal(alarms.length, env === unset ? 2 : 1, leyyo.output);
        assert.equal(
          (alarms[0] ?? '').includes(
            '"message":"DEPLOY_ENV is not set: the security checks act as in production"',
          ),
          env === unset,
        );
      }

      // One reason alone: the start fails on the other store, whichever reason was given, after
      // the warning of the stated one. Nothing is served half-configured. A single refusal is
      // thrown as it is, so it shows its code and its fix.
      const keysOnly = await exitWith('leyyo', {
        ...production,
        CALLER_IDEMPOTENCY_MEMORY_REASON: reason,
      });
      assert.equal(keysOnly.code, 1, keysOnly.output);
      const noLockReason = failureOf(keysOnly.output, 'leyyo.core.DeveloperError');
      assert.match(noLockReason, /"code":"leyyo\.lock\.memory-refused"/);
      assert.match(
        noLockReason,
        /"message":"The locks of main would be held in memory in production","params":\{"locks":"main","environment":"production"/,
      );
      assert.match(noLockReason, LOCK_FIX);
      const [statedKeys = '', ...afterKeys] = alarmsOf(keysOnly.output);
      assert.match(
        statedKeys,
        /"level":"warn".*"code":"leyyo\.caller\.idempotency\.memory\.exception".*"reason":"one pod, a demo shop"/,
      );
      assert.deepEqual(afterKeys, [noLockReason]);

      const locksOnly = await exitWith('leyyo', { ...production, LOCK_MEMORY_REASON: reason });
      assert.equal(locksOnly.code, 1, locksOnly.output);
      const noKeysReason = failureOf(locksOnly.output, 'leyyo.core.DeveloperError');
      assert.match(noKeysReason, /"code":"leyyo\.caller\.idempotency\.memory-refused"/);
      assert.match(
        noKeysReason,
        /"message":"The idempotency store main would keep its keys in memory in production","params":\{"name":"main","environment":"production"/,
      );
      assert.match(noKeysReason, KEYS_FIX);
      const [stated = '', ...rest] = alarmsOf(locksOnly.output);
      assert.match(
        stated,
        /"level":"warn".*"code":"leyyo\.lock\.memory\.exception".*"reason":"one pod, a demo shop"/,
      );
      assert.deepEqual(rest, [noKeysReason]);

      // Both reasons: it serves, and each memory store is logged once with its reason, at the
      // start, the keys first.
      const both = {
        ...production,
        CALLER_IDEMPOTENCY_MEMORY_REASON: reason,
        LOCK_MEMORY_REASON: reason,
      };
      await withShops([['leyyo', 'main', both]] as const, async (shop) => {
        const atStart = alarmsOf(
          await shop.outputMatching(/"message":"application started"/, 5_000),
        );
        const [keys = '', held = '', ...others] = atStart;
        assert.deepEqual(others, []);
        assert.match(held, /"level":"warn","logger":"leyyo\.core\.DeveloperWarning"/);
        assert.match(held, /"code":"leyyo\.lock\.memory\.exception"/);
        assert.match(
          held,
          /"message":"The locks of main are held in memory in production","params":\{"locks":"main","environment":"production","reason":"one pod, a demo shop","hint":"The reason is taken as given and cannot be checked\. A memory store holds the locks of one process, so two pods take the same key at once\."\}/,
        );
        assert.match(keys, /"level":"warn","logger":"leyyo\.core\.DeveloperWarning"/);
        assert.match(keys, /"code":"leyyo\.caller\.idempotency\.memory\.exception"/);
        assert.match(
          keys,
          /"message":"The idempotency store main keeps its keys in memory in production","params":\{"name":"main","environment":"production","reason":"one pod, a demo shop","hint":"The reason is taken as given and cannot be checked\. A memory store is lost on a restart and not shared by the pods, so a retry that reaches another pod runs again\."\}/,
        );
        const lines = shop.output.split('\n');
        const listening = lines.findIndex((l) => l.includes('"message":"http server listening"'));
        const done = lines.findIndex((l) => l.includes('"message":"application started"'));
        assert.ok(
          lines.indexOf(keys) < lines.indexOf(held) &&
            lines.indexOf(held) < listening &&
            listening < done,
          shop.output,
        );
        await post(shop, { key: 'pay-1' });
        const second = await post(shop, { key: 'pay-1' });
        await post(shop, { key: 'pay-2' });
        assert.deepEqual([second.status, second.body, second.replayed], [201, FIRST, 'true']);
        assert.deepEqual(await ledger(shop), { charges: 2, refunds: 0 });
        assert.deepEqual(alarmsOf(shop.output), atStart);
      });
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t576] two signed-in customers send the same key and body: Leyyo keeps the keys per user with no code and charges each; NestJS does so with the scope option; without the option the second customer gets the receipt of the first and is not charged, and NestJS logs a warning that names the option',
    async () => {
      const starts = [
        ['leyyo', 'secured.main', KEY_ENV],
        ['nest', 'scoped.main', KEY_ENV],
        ['nest', 'unscoped.main', KEY_ENV],
      ] as const;
      await withShops(starts, async (leyyo, scoped, unscoped) => {
        const ada = tokenOf('ada-lindqvist');
        const bo = tokenOf('bo-nakamura');
        const answers = [];
        for (const shop of [leyyo, scoped, unscoped]) {
          answers.push([
            await post(shop, { key: 'pay-1', token: ada }),
            await post(shop, { key: 'pay-1', token: bo }),
            await post(shop, { key: 'pay-1', token: bo }),
            await post(shop, { key: 'pay-1' }),
            await ledger(shop),
          ] as const);
        }
        for (const [first, other, again, anonymous, books] of answers.slice(0, 2)) {
          assert.deepEqual([first.status, first.body['id'], first.replayed], [201, 'ch_1', null]);
          assert.deepEqual([other.status, other.body['id'], other.replayed], [201, 'ch_2', null]);
          assert.deepEqual([again.status, again.body['id'], again.replayed], [201, 'ch_2', 'true']);
          assert.equal(anonymous.status, 401);
          assert.deepEqual(books, { charges: 2, refunds: 0 });
        }
        const [first, other, , , books] = answers[2] ?? [];
        assert.deepEqual([first?.status, first?.body['id'], first?.replayed], [201, 'ch_1', null]);
        assert.deepEqual(
          [other?.status, other?.body['id'], other?.replayed],
          [201, 'ch_1', 'true'],
        );
        assert.deepEqual(books, { charges: 1, refunds: 0 });
        const log = await unscoped.outputMatching(/key namespace/);
        assert.match(
          log,
          /WARN \[IdempotencyModule\] SecuredChargesController\.charge was called by a signed-in user \(req\.user is set\), but no `scope` applies to http calls, so all users share one key namespace/,
        );
        assert.doesNotMatch(scoped.output, /WARN/);
      });
    },
    TIMEOUT_MS,
  );
});
