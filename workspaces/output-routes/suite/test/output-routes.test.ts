// Output and routes, side by side: every scenario sends the same request to the NestJS application
// (the documented default: a global `ValidationPipe({ whitelist: true, transform: true })` and
// nothing more) and to the Leyyo application, both started from their build as `npm start`
// starts them, and asserts what each really answers. Where Nest does not show a reported pitfall
// on its current major, the test records what it does instead.
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import type { ShopApp, ShopReply, ShopRequest } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';

type Json = Record<string, unknown>;

const SETUP_TIMEOUT_MS = 120_000;
const TEST_TIMEOUT_MS = 30_000;

const JURGEN = 'jurgen-weissenborn';
const RONDINE = 'bike-000001';
const REIGER = 'bike-000003';

let leyyo: ShopApp;
let nest: ShopApp;

/** The same request to both applications. */
const both = async (request: ShopRequest): Promise<{ leyyo: ShopReply; nest: ShopReply }> => {
  const [fromLeyyo, fromNest] = await Promise.all([leyyo.send(request), nest.send(request)]);
  return { leyyo: fromLeyyo, nest: fromNest };
};

const jsonOf = (reply: ShopReply): Json => reply.body as Json;
const listOf = (reply: ShopReply): Json[] => reply.body as Json[];

beforeAll(async () => {
  [leyyo, nest] = await Promise.all([apps.start('leyyo'), apps.start('nest')]);
}, SETUP_TIMEOUT_MS);

afterAll(async () => {
  await Promise.all([leyyo.stop(), nest.stop()]);
});

describe('routes', () => {
  // A14. The Stack Overflow questions on `/:id` shadowing `/me`: Express takes the first route
  // that matches, so `GET /bikes/:id` declared before `GET /bikes/featured` takes "featured" as
  // an id. Leyyo lets a fixed segment win in any order.
  test(
    '[samples-t9] A14 /bikes/featured after /bikes/:id: Nest looks for a bike named featured, Leyyo serves the page',
    async () => {
      const reply = await both({ method: 'GET', path: '/bikes/featured' });
      assert.equal(reply.nest.status, 404);
      assert.equal(jsonOf(reply.nest)['message'], 'Bike featured not found');
      assert.equal(reply.leyyo.status, 200);
      assert.deepEqual(
        listOf(reply.leyyo).map((b) => b['id']),
        [REIGER],
      );
    },
    TEST_TIMEOUT_MS,
  );
});

describe('output', () => {
  // A10. The output leaks of Nest: a handler returns the stored record and every field of it
  // leaves, unless the application adds ClassSerializerInterceptor and @Exclude() on the entity
  // (not part of the default setup). Leyyo's @Output is a whitelist.
  test(
    '[samples-t10] A10 a customer returned as stored: Nest sends the password hash, Leyyo only the declared fields',
    async () => {
      const reply = await both({ method: 'GET', path: `/customers/${JURGEN}` });
      assert.equal(reply.nest.status, 200);
      assert.match(String(jsonOf(reply.nest)['passwordHash']), /^sha256:/);
      assert.equal(reply.leyyo.status, 200);
      assert.ok(!('passwordHash' in jsonOf(reply.leyyo)));
      assert.equal(jsonOf(reply.leyyo)['email'], 'jurgen.weissenborn@mail.example');
    },
    TEST_TIMEOUT_MS,
  );

  // A11. "TypeError: Converting circular structure to JSON" (Nest issues and Stack Overflow):
  // an entity with a back reference, as ORM relations make them. Through a declared @Output the
  // Leyyo answer takes only the declared fields, so the back reference never reaches JSON.
  test(
    '[samples-t11] A11 a branch whose bikes point back to it: Nest answers 500, Leyyo answers its DTO',
    async () => {
      const reply = await both({ method: 'GET', path: '/branches/krakow' });
      assert.equal(reply.nest.status, 500);
      const circular = /Converting circular structure to JSON/;
      assert.match(await nest.outputMatching(circular), circular);
      assert.equal(reply.leyyo.status, 200);
      assert.deepEqual(
        (jsonOf(reply.leyyo)['bikes'] as Json[]).map((b) => [b['id'], 'branch' in b]),
        [
          [RONDINE, false],
          [REIGER, false],
        ],
      );
    },
    TEST_TIMEOUT_MS,
  );

  // A11, bug to bug: the same cycle through an answer of any shape (`@Output('unknown')`) fails
  // on Leyyo too. Both answer 500; Leyyo's log names the handler and the developer error
  // `leyyo.core.handler.circular-output` with a fix, Nest's the TypeError of JSON.stringify.
  test(
    '[samples-t12] A11 the same cycle with no answer type: both answer 500, Leyyo names the handler',
    async () => {
      const reply = await both({ method: 'GET', path: '/branches/krakow/raw' });
      assert.equal(reply.nest.status, 500);
      assert.equal(reply.leyyo.status, 500);
      const named = /"target":"BranchesController\.raw".*leyyo\.core\.handler\.circular-output/;
      assert.match(await leyyo.outputMatching(named), named);
    },
    TEST_TIMEOUT_MS,
  );
});
