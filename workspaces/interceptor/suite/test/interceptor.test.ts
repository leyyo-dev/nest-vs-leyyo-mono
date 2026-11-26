// A15, a global interceptor and a guard that refuses: Nest runs guards before interceptors, so
// an audit interceptor never sees a 401 or a 403. Leyyo's default interceptor wraps the handler
// and does not see them either; one that wraps the whole call (`wraps: 'call'`) sees them. This
// is also the end-to-end test B6 of common-1392 on the Leyyo side.
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import type { ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';

type Json = Record<string, unknown>;

const SETUP_TIMEOUT_MS = 60_000;
const TEST_TIMEOUT_MS = 30_000;

let leyyo: ShopApp;
let nest: ShopApp;

beforeAll(async () => {
  [leyyo, nest] = await Promise.all([apps.start('leyyo'), apps.start('nest')]);
}, SETUP_TIMEOUT_MS);

afterAll(async () => {
  await Promise.all([leyyo.stop(), nest.stop()]);
});

const CUSTOMER = { authorization: 'Bearer customer-token' };

describe('interceptors', () => {
  test(
    "[samples-t20] A15 a 401 and a 403: Nest's global interceptor sees neither, Leyyo's sees both when it wraps the call",
    async () => {
      for (const app of [leyyo, nest]) {
        assert.equal((await app.send({ method: 'GET', path: '/staff/orders' })).status, 401);
        const reports = { method: 'GET', path: '/staff/reports', headers: CUSTOMER } as const;
        assert.equal((await app.send(reports)).status, 403);
        const orders = { method: 'GET', path: '/staff/orders', headers: CUSTOMER } as const;
        assert.equal((await app.send(orders)).status, 200);
      }
      const staffOf = async (app: ShopApp): Promise<Json[]> =>
        ((await app.send({ method: 'GET', path: '/audit' })).body as Json[]).filter((e) =>
          String(e['handler']).startsWith('StaffController.'),
        );
      // Nest: only the call that passed the guards.
      assert.deepEqual(await staffOf(nest), [{ handler: 'StaffController.orders', outcome: 'ok' }]);
      // Leyyo: the default interceptor sees what Nest's sees; the one around the call sees all.
      assert.deepEqual(await staffOf(leyyo), [
        { wraps: 'call', handler: 'StaffController.orders', outcome: 'UnauthorizedError' },
        { wraps: 'call', handler: 'StaffController.reports', outcome: 'ForbiddenError' },
        { wraps: 'handler', handler: 'StaffController.orders', outcome: 'ok' },
        { wraps: 'call', handler: 'StaffController.orders', outcome: 'ok' },
      ]);
    },
    TEST_TIMEOUT_MS,
  );
});
