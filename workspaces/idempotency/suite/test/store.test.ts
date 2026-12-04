// Idempotency (nvl-64), the store: how long a key lives, what a restart and a second process do
// to it, what a forgotten store does, and whose keys are whose.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { apps } from './apps.ts';
import { CHARGE, KEY_ENV, ledger, post, ROWS, sleep, tokenOf, withShops } from './calls.ts';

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
    '[nvl-t574] no store set up: Leyyo (idempotency.use forgotten) does not start: the verify hook of @leyyo/caller-idempotency stops the start with the developer error leyyo.caller.idempotency.no-store, which names the controller and the fix, and the process exits with 1 before the server listens (a start with the store listens, then says it started); NestJS has nothing to forget and names its in-memory default in the log of the start',
    async () => {
      const nest = await apps.start('nest');
      try {
        assert.match(
          nest.output,
          /LOG \[IdempotencyModule\] IdempotencyStorage: InMemoryIdempotencyStore \(the default: state is lost on restart and not shared between instances\)/,
        );
      } finally {
        await nest.stop();
      }
      const leyyo = await apps.exit('leyyo', 'no-store.main');
      assert.equal(leyyo.code, 1);
      const lines = leyyo.output.trim().split('\n');
      const failed = lines.findIndex((l) => l.includes('"message":"application start failed"'));
      const log = lines[failed] ?? '';
      assert.match(log, /"level":"error","logger":"leyyo\.core\.Lifecycle"/);
      assert.match(log, /"name":"leyyo\.core\.DeveloperError"/);
      assert.match(log, /"code":"leyyo\.caller\.idempotency\.no-store"/);
      assert.match(
        log,
        /"message":"@Idempotent is used \(ChargesController\), but idempotency has no store"/,
      );
      assert.match(log, /"classes":\["ChargesController"\]/);
      assert.match(
        log,
        /Attach a store at startup, before the start ends: idempotency\.use\(store\)/,
      );
      // Since @leyyo/core 2.0.166 the server listens in the last stage of the start, after the
      // verify hooks: the failed start never opened the port.
      assert.doesNotMatch(leyyo.output, /"message":"http server listening"/);
      assert.equal(failed, lines.length - 1);
      assert.doesNotMatch(leyyo.output, /"message":"application started"/);
      // The same application with its store: it listens, and only then says it started.
      const withStore = await apps.start('leyyo');
      try {
        const output = await withStore.outputMatching(/"message":"application started"/, 5_000);
        const started = output.trim().split('\n');
        const listening = started.findIndex((l) => l.includes('"message":"http server listening"'));
        const done = started.findIndex((l) => l.includes('"message":"application started"'));
        assert.ok(listening !== -1 && listening < done, output);
        assert.doesNotMatch(output, /"message":"application start failed"/);
      } finally {
        await withStore.stop();
      }
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t575] production with the keys in memory: NestJS refuses to start under NODE_ENV=production and names the interface to implement; Leyyo with the memory stores of its test kits logs one warning of leyyo.caller.IdempotencyHost at the start under DEPLOY_ENV=production and NODE_ENV=production, which names the fix, then starts and serves; under DEPLOY_ENV=development it logs no warning',
    async () => {
      const production = { NODE_ENV: 'production', DEPLOY_ENV: 'production' };
      await assert.rejects(
        apps.start('nest', 'main', production),
        /IdempotencyStorage: no IdempotencyStore is registered, and NODE_ENV is "production": in memory, idempotency records would be lost on restart and not shared between instances\. Implement IdempotencyStore/,
      );
      const starts = [
        ['leyyo', 'main', production],
        ['leyyo', 'main', { DEPLOY_ENV: 'development' }],
      ] as const;
      await withShops(starts, async (leyyo, development) => {
        for (const shop of [leyyo, development]) {
          await post(shop, { key: 'pay-1' });
          const second = await post(shop, { key: 'pay-1' });
          assert.deepEqual([second.status, second.replayed], [201, 'true']);
        }
        const warnings = leyyo.output.split('\n').filter((l) => /"level":"(warn|error)"/.test(l));
        assert.equal(warnings.length, 1);
        assert.match(
          warnings[0] ?? '',
          /"level":"warn","logger":"leyyo\.caller\.IdempotencyHost","message":"the memory store of the tests keeps the idempotency keys in production"/,
        );
        assert.match(warnings[0] ?? '', /"classes":\["ChargesController"\]/);
        assert.match(
          warnings[0] ?? '',
          /Attach a durable store: idempotency\.use\(store\), e\.g\. recordsIdempotencyStore\(\) of @leyyo\/caller-idempotency-records/,
        );
        assert.match(leyyo.output, /"message":"application started"/);
        assert.doesNotMatch(development.output, /"level":"(warn|error)"/);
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
