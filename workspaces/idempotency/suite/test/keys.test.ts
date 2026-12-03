// Idempotency (nvl-64), the key: no key, a key the route requires, keys that are not valid, and
// one key on two routes.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { CHARGE, errorOf, ledger, post, ROWS, withShops } from './calls.ts';

const TIMEOUT_MS = 60_000;
const FIRST = { id: 'ch_1', ...CHARGE };

describe('idempotency: the key', () => {
  test(
    '[nvl-t569] no key: the same POST twice is two charges on all three rows; a route marked required refuses a request without a key with 400 on Leyyo and NestJS before the card is charged',
    async () => {
      await withShops(ROWS, async (leyyo, nest, hand) => {
        for (const shop of [leyyo, nest, hand]) {
          const answers = [await post(shop), await post(shop)];
          assert.deepEqual(
            answers.map((a) => [a.status, a.body['id'], a.replayed]),
            [
              [201, 'ch_1', null],
              [201, 'ch_2', null],
            ],
          );
          assert.deepEqual(await ledger(shop), { charges: 2, refunds: 0 });
        }
        const onLeyyo = await post(leyyo, { path: '/payments' });
        const onNest = await post(nest, { path: '/payments' });
        assert.deepEqual(errorOf(onLeyyo.body), {
          name: 'leyyo.caller.IdempotencyKeyMissingError',
          message: 'The Idempotency-Key header is required',
          params: { header: 'Idempotency-Key' },
          status: 400,
        });
        assert.deepEqual(onNest.body, {
          statusCode: 400,
          error: 'Bad Request',
          code: 'IDEMPOTENCY_KEY_REQUIRED',
          message: 'An idempotency key is required for this operation.',
        });
        assert.deepEqual(await ledger(leyyo), { charges: 2, refunds: 0 });
        assert.deepEqual(await ledger(nest), { charges: 2, refunds: 0 });
      });
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t570] keys that are not valid: a key of 256 characters is 400 on Leyyo and NestJS; an empty key is 400 on Leyyo and no key for NestJS, which charges; the quoted form of the IETF draft is the same key as the bare one on both; X-Idempotency-Key is the key on Leyyo and no key for NestJS, which charges again',
    async () => {
      await withShops([['leyyo'], ['nest']], async (leyyo, nest) => {
        const long = 'k'.repeat(256);
        const onLeyyo = {
          first: await post(leyyo, { key: 'pay-1' }),
          long: await post(leyyo, { key: long }),
          empty: await post(leyyo, { key: '' }),
          quoted: await post(leyyo, { key: '"pay-1"' }),
          alias: await post(leyyo, { headers: { 'X-Idempotency-Key': 'pay-1' } }),
        };
        assert.deepEqual(errorOf(onLeyyo.long.body), {
          name: 'leyyo.caller.IdempotencyKeyInvalidError',
          message: 'The Idempotency-Key header is not a valid idempotency key',
          params: { header: 'Idempotency-Key', maxKeyLength: 255 },
          status: 400,
        });
        assert.deepEqual(errorOf(onLeyyo.empty.body), errorOf(onLeyyo.long.body));
        assert.deepEqual(
          [onLeyyo.quoted.status, onLeyyo.quoted.body, onLeyyo.quoted.replayed],
          [201, FIRST, 'true'],
        );
        assert.deepEqual(
          [onLeyyo.alias.status, onLeyyo.alias.body, onLeyyo.alias.replayed],
          [201, FIRST, 'true'],
        );
        assert.deepEqual(await ledger(leyyo), { charges: 1, refunds: 0 });

        const onNest = {
          first: await post(nest, { key: 'pay-1' }),
          long: await post(nest, { key: long }),
          empty: await post(nest, { key: '' }),
          quoted: await post(nest, { key: '"pay-1"' }),
          alias: await post(nest, { headers: { 'X-Idempotency-Key': 'pay-1' } }),
          emptyRequired: await post(nest, { path: '/payments', key: '' }),
        };
        assert.deepEqual(onNest.long.body, {
          statusCode: 400,
          error: 'Bad Request',
          code: 'IDEMPOTENCY_KEY_INVALID',
          message: 'The idempotency key must be 1 to 255 printable ASCII characters.',
        });
        assert.deepEqual(
          [onNest.empty.status, onNest.empty.body['id'], onNest.empty.replayed],
          [201, 'ch_2', null],
        );
        assert.deepEqual(
          [onNest.quoted.status, onNest.quoted.body, onNest.quoted.replayed],
          [201, FIRST, 'true'],
        );
        assert.deepEqual(
          [onNest.alias.status, onNest.alias.body['id'], onNest.alias.replayed],
          [201, 'ch_3', null],
        );
        assert.deepEqual(
          [onNest.emptyRequired.status, onNest.emptyRequired.body['code']],
          [400, 'IDEMPOTENCY_KEY_REQUIRED'],
        );
        assert.deepEqual(await ledger(nest), { charges: 3, refunds: 0 });
      });
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t571] one key on two routes (a charge, then a refund with the same key and body): Leyyo keeps a key per route and makes the refund; NestJS keeps a key per caller and refuses the refund with 422; the hand-written interceptor answers the refund with the stored charge and makes no refund',
    async () => {
      await withShops(ROWS, async (leyyo, nest, hand) => {
        const answers = [];
        for (const shop of [leyyo, nest, hand]) {
          await post(shop, { key: 'pay-1' });
          answers.push([
            await post(shop, { path: '/refunds', key: 'pay-1' }),
            await ledger(shop),
          ] as const);
        }
        const [onLeyyo, onNest, onHand] = answers;
        assert.deepEqual(
          [onLeyyo?.[0].status, onLeyyo?.[0].body, onLeyyo?.[0].replayed, onLeyyo?.[1]],
          [201, { id: 're_1', ...CHARGE }, null, { charges: 1, refunds: 1 }],
        );
        assert.deepEqual(
          [onNest?.[0].status, onNest?.[0].body['code'], onNest?.[1]],
          [422, 'IDEMPOTENCY_KEY_REUSED', { charges: 1, refunds: 0 }],
        );
        assert.deepEqual(
          [onHand?.[0].status, onHand?.[0].body, onHand?.[1]],
          [201, FIRST, { charges: 1, refunds: 0 }],
        );
      });
    },
    TIMEOUT_MS,
  );
});
