// Idempotency (nvl-64), the retry: the same `POST /charges` again with one `Idempotency-Key`.
// Leyyo with `@Idempotent()` of `@leyyo/caller-idempotency`, NestJS with `@Idempotent()` of
// `@nestjs/idempotency` as its documentation writes it, and NestJS with an interceptor written by
// hand. Every charge that reaches the provider is counted by the application (`GET /ledger`), so
// a double charge is `charges: 2`.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { CHARGE, errorOf, ledger, nextCharge, post, ROWS, sleep, withShops } from './calls.ts';

const TIMEOUT_MS = 60_000;
const FIRST = { id: 'ch_1', ...CHARGE };

describe('idempotency: the same POST again', () => {
  test(
    '[nvl-t562] the same POST twice with one key: one charge on all three rows, the second answer is the first one again (201, the same body); Leyyo marks it with Idempotent-Replayed, the key and Cache-Status, NestJS with Idempotent-Replayed, the hand-written interceptor with nothing',
    async () => {
      await withShops(ROWS, async (leyyo, nest, hand) => {
        for (const shop of [leyyo, nest, hand]) {
          const first = await post(shop, { key: 'pay-1' });
          const second = await post(shop, { key: 'pay-1' });
          assert.deepEqual([first.status, first.body, first.replayed], [201, FIRST, null]);
          assert.deepEqual([second.status, second.body], [201, FIRST]);
          assert.deepEqual(await ledger(shop), { charges: 1, refunds: 0 });
        }
        const [onLeyyo, onNest, onHand] = await Promise.all(
          [leyyo, nest, hand].map((shop) => post(shop, { key: 'pay-1' })),
        );
        assert.deepEqual(
          [onLeyyo?.replayed, onLeyyo?.key, onLeyyo?.cacheStatus],
          ['true', 'pay-1', 'leyyo-idempotency; hit'],
        );
        assert.deepEqual(
          [onNest?.replayed, onNest?.key, onNest?.cacheStatus],
          ['true', null, null],
        );
        assert.deepEqual([onHand?.replayed, onHand?.key, onHand?.cacheStatus], [null, null, null]);
      });
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t563] two requests at once with one key: one charge on all three rows; the other request is refused with 409, with Retry-After: 1 on Leyyo and NestJS and without it by hand; after that wait the same key answers the first result',
    async () => {
      await withShops(ROWS, async (leyyo, nest, hand) => {
        const races = await Promise.all(
          [leyyo, nest, hand].map(async (shop) => {
            const pair = await Promise.all([
              post(shop, { key: 'pay-1' }),
              post(shop, { key: 'pay-1' }),
            ]);
            return pair.toSorted((a, b) => a.status - b.status);
          }),
        );
        for (const [won, lost] of races) {
          assert.deepEqual([won?.status, won?.body], [201, FIRST]);
          assert.equal(lost?.status, 409);
        }
        const [onLeyyo, onNest, onHand] = races.map((r) => r[1]);
        assert.deepEqual(errorOf(onLeyyo?.body ?? {}), {
          name: 'leyyo.caller.IdempotencyKeyRunningError',
          message: 'A request with this idempotency key is still running',
          params: { retryAfterSeconds: 1 },
          status: 409,
        });
        assert.deepEqual(onNest?.body, {
          statusCode: 409,
          error: 'Conflict',
          code: 'IDEMPOTENCY_KEY_IN_USE',
          message: 'A request with this idempotency key is still being processed.',
        });
        assert.deepEqual(
          [onLeyyo?.retryAfter, onNest.retryAfter, onHand?.retryAfter],
          ['1', '1', null],
        );
        await sleep(1_000);
        for (const shop of [leyyo, nest, hand]) {
          const later = await post(shop, { key: 'pay-1' });
          assert.deepEqual([later.status, later.body], [201, FIRST]);
          assert.deepEqual(await ledger(shop), { charges: 1, refunds: 0 });
        }
      });
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t564] the same key with another body: 422 and no second charge on all three rows; the same body with its fields in another order is the same request on Leyyo and NestJS, and another request (422) for the hand-written JSON.stringify',
    async () => {
      await withShops(ROWS, async (leyyo, nest, hand) => {
        const other = { orderId: 'ord-1001', amountCents: 9990 };
        const reordered = '{"amountCents":4990,"orderId":"ord-1001"}';
        const answers = [];
        for (const shop of [leyyo, nest, hand]) {
          await post(shop, { key: 'pay-1' });
          answers.push([
            await post(shop, { key: 'pay-1', body: other }),
            await post(shop, { key: 'pay-1', body: reordered }),
          ] as const);
          assert.deepEqual(await ledger(shop), { charges: 1, refunds: 0 });
        }
        const [onLeyyo, onNest, onHand] = answers;
        assert.deepEqual(errorOf(onLeyyo?.[0].body ?? {}), {
          name: 'leyyo.caller.IdempotencyKeyReusedError',
          message: 'The idempotency key was used with another request',
          params: {},
          status: 422,
        });
        assert.deepEqual(onNest?.[0].body, {
          statusCode: 422,
          error: 'Unprocessable Entity',
          code: 'IDEMPOTENCY_KEY_REUSED',
          message: 'This idempotency key was already used for a different request.',
        });
        assert.deepEqual(onHand?.[0].body, {
          message: 'Idempotency-Key was used for another request',
          error: 'Unprocessable Entity',
          statusCode: 422,
        });
        assert.deepEqual(
          [onLeyyo?.[1].status, onNest[1].status, onHand[1].status],
          [201, 201, 422],
        );
        assert.deepEqual([onLeyyo?.[1].body, onNest[1].body], [FIRST, FIRST]);
      });
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t565] a key whose first request failed with 500 before the card was charged: the key is free again on all three rows, the retry runs and charges once',
    async () => {
      await withShops(ROWS, async (leyyo, nest, hand) => {
        for (const shop of [leyyo, nest, hand]) {
          await nextCharge(shop, 'down');
          const failed = await post(shop, { key: 'pay-1' });
          assert.equal(failed.status, 500);
          assert.deepEqual(await ledger(shop), { charges: 0, refunds: 0 });
          const retry = await post(shop, { key: 'pay-1' });
          assert.deepEqual([retry.status, retry.body, retry.replayed], [201, FIRST, null]);
          assert.deepEqual(await ledger(shop), { charges: 1, refunds: 0 });
        }
      });
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t566] a key whose first request failed with 500 after the card was charged: the key is free again as well, so the retry charges a second time on all three rows',
    async () => {
      await withShops(ROWS, async (leyyo, nest, hand) => {
        for (const shop of [leyyo, nest, hand]) {
          await nextCharge(shop, 'late');
          const failed = await post(shop, { key: 'pay-1' });
          assert.equal(failed.status, 500);
          assert.deepEqual(await ledger(shop), { charges: 1, refunds: 0 });
          const retry = await post(shop, { key: 'pay-1' });
          assert.deepEqual([retry.status, retry.replayed], [201, null]);
          assert.deepEqual(await ledger(shop), { charges: 2, refunds: 0 });
        }
      });
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t1136] the same failure after the charge on a route that keeps a 5xx (Leyyo keepServerErrors, NestJS storeIf): the retry gets the 500 again and the card is charged once',
    async () => {
      await withShops(ROWS, async (leyyo, nest) => {
        for (const shop of [leyyo, nest]) {
          await nextCharge(shop, 'late');
          const failed = await post(shop, { key: 'pay-1', path: '/charges/kept' });
          assert.equal(failed.status, 500);
          const retry = await post(shop, { key: 'pay-1', path: '/charges/kept' });
          assert.deepEqual([retry.status, retry.replayed], [500, 'true']);
          assert.deepEqual(await ledger(shop), { charges: 1, refunds: 0 });
        }
      });
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t567] a key whose first request was refused by the handler with 402: Leyyo and NestJS keep the 402 and answer it again without running the handler; the hand-written interceptor keeps no error, its retry runs and charges',
    async () => {
      await withShops(ROWS, async (leyyo, nest, hand) => {
        const answers = [];
        for (const shop of [leyyo, nest, hand]) {
          await nextCharge(shop, 'declined');
          const declined = await post(shop, { key: 'pay-1' });
          assert.equal(declined.status, 402);
          // The provider declines the next charge only: a handler that ran again would charge.
          answers.push([declined, await post(shop, { key: 'pay-1' }), await ledger(shop)] as const);
        }
        const [onLeyyo, onNest, onHand] = answers;
        assert.deepEqual(
          [onLeyyo?.[1].status, onLeyyo?.[1].replayed, onLeyyo?.[2]],
          [402, 'true', { charges: 0, refunds: 0 }],
        );
        assert.deepEqual(errorOf(onLeyyo?.[1].body ?? {}), errorOf(onLeyyo?.[0].body ?? {}));
        assert.deepEqual(
          [onNest?.[1].status, onNest?.[1].replayed, onNest?.[2]],
          [402, 'true', { charges: 0, refunds: 0 }],
        );
        assert.deepEqual(onNest?.[1].body, onNest?.[0].body);
        assert.deepEqual(
          [onHand?.[1].status, onHand?.[1].body, onHand?.[2]],
          [201, FIRST, { charges: 1, refunds: 0 }],
        );
      });
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t568] a key whose first request failed validation: NestJS keeps the 400 and refuses the corrected body under that key with 422; Leyyo (422) and the hand-written interceptor (400) validate before the key is taken, keep nothing, and the corrected body runs under the same key',
    async () => {
      await withShops(ROWS, async (leyyo, nest, hand) => {
        const wrong = { orderId: 'ord-1001', amountCents: 'a lot' };
        const answers = [];
        for (const shop of [leyyo, nest, hand]) {
          answers.push([
            await post(shop, { key: 'pay-1', body: wrong }),
            await post(shop, { key: 'pay-1', body: wrong }),
            await post(shop, { key: 'pay-1' }),
            await ledger(shop),
          ] as const);
        }
        const [onLeyyo, onNest, onHand] = answers;
        assert.deepEqual(
          [onLeyyo?.[0], onLeyyo?.[1], onLeyyo?.[2]].map((a) => [a?.status, a?.replayed]),
          [
            [422, null],
            [422, null],
            [201, null],
          ],
        );
        assert.equal(onLeyyo?.[0].body['name'], 'leyyo.core.ValidationError');
        assert.deepEqual(onLeyyo[3], { charges: 1, refunds: 0 });
        assert.deepEqual(
          [onNest?.[0], onNest?.[1], onNest?.[2]].map((a) => [a?.status, a?.replayed]),
          [
            [400, null],
            [400, 'true'],
            [422, null],
          ],
        );
        assert.equal(onNest?.[2].body['code'], 'IDEMPOTENCY_KEY_REUSED');
        assert.deepEqual(onNest[3], { charges: 0, refunds: 0 });
        assert.deepEqual(
          [onHand?.[0], onHand?.[1], onHand?.[2]].map((a) => [a?.status, a?.replayed]),
          [
            [400, null],
            [400, null],
            [201, null],
          ],
        );
        assert.deepEqual(onHand?.[3], { charges: 1, refunds: 0 });
      });
    },
    TIMEOUT_MS,
  );
});
