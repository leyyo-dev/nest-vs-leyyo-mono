// Part C (nvl-40): `price` becomes `priceCents`. The places each side touches, and what the
// clients written for `price` do: stop compiling, or run and answer wrong.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import {
  at,
  bodyFieldsOf,
  changeOf,
  documentOf,
  fieldsOf,
  frontEndCheck,
  get,
  patch,
  post,
  TEST_TIMEOUT_MS,
  typeCheck,
  withPair,
  withServer,
} from './rows.ts';

const SIDES = ['leyyo', 'nest'] as const;
type Side = (typeof SIDES)[number];

const each = async <T>(scenario: (side: Side) => Promise<T>): Promise<Record<Side, T>> => {
  const [leyyo, nest] = await Promise.all(SIDES.map(scenario));
  return { leyyo, nest } as Record<Side, T>;
};

const answerOf = (side: Side): string => (side === 'leyyo' ? 'velo.shop.BikeDto' : 'Bike');
const DROPPED =
  /"level":"warn","logger":"leyyo\.core\.Dto","message":"undeclared input fields were dropped"/;

describe('a renamed field, price to priceCents', () => {
  test(
    '[nvl-t356] every place changed: both sides answer and take priceCents, refuse a body with price, and document the new name; four files on Leyyo, three on NestJS',
    async () => {
      const runs = await each((side) =>
        withServer(side, 'cents', async (server) => ({
          replies: [
            await get(server, '/bikes/bike-1'),
            await post(server, '/bikes', { model: 'Road Pro', priceCents: 99900 }),
            await post(server, '/bikes', { model: 'Road Pro', price: 99900 }),
          ],
          document: await documentOf(side, server),
        })),
      );
      for (const side of SIDES) {
        const [one, created, refused] = runs[side].replies;
        assert.deepEqual(
          one?.body,
          { id: 'bike-1', model: 'Gravel One', priceCents: 189900 },
          side,
        );
        assert.equal(created?.status, 201, side);
        assert.deepEqual(
          created.body,
          { id: 'bike-3', model: 'Road Pro', priceCents: 99900 },
          side,
        );
        assert.equal(refused?.status, side === 'leyyo' ? 422 : 400, side);
        assert.match(
          JSON.stringify(refused.body),
          side === 'leyyo' ? /"path":"\$\.priceCents"/ : /priceCents must be an integer number/,
          side,
        );
        const { document } = runs[side];
        assert.deepEqual(fieldsOf(document, answerOf(side)), ['id', 'model', 'priceCents'], side);
        assert.deepEqual(bodyFieldsOf(document, '/bikes', 'post'), ['model', 'priceCents'], side);
      }
      assert.deepEqual(changeOf('leyyo', 'v1', 'cents'), {
        files: [
          'contract/bike.dto.ts +1 -1',
          'contract/new-bike.dto.ts +1 -1',
          'server/bike.record.ts +1 -1',
          'server/bike.repository.ts +2 -2',
        ],
        added: 5,
        removed: 5,
      });
      assert.deepEqual(changeOf('nest', 'v1', 'cents'), {
        files: [
          'bikes/bikes.repository.ts +2 -2',
          'bikes/dto/create-bike.dto.ts +1 -1',
          'bikes/entities/bike.entity.ts +1 -1',
        ],
        added: 4,
        removed: 4,
      });
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t1132] the NestJS desk with the DTO classes of its server as its types, shared as a library of a NestJS monorepo: the unchanged desk stops compiling on both changed contracts, once on color (TS2345) and at the four uses of price on the rename, as the Leyyo desk does (nvl-t353, nvl-t357)',
    async () => {
      const color = await typeCheck('nest', 'tsconfig.shared-color.json');
      assert.notEqual(color.code, 0);
      assert.match(
        color.output,
        /src\/client-shared\/desk\.controller\.ts\(\d+,\d+\): error TS2345: .*\n {2}Property 'color' is missing in type '\{ model: string; price: number; \}' but required in type 'ShapeOf<CreateBikeDto>'\./,
      );
      assert.equal(color.output.match(/error TS/g)?.length, 1);

      const cents = await typeCheck('nest', 'tsconfig.shared-cents.json');
      assert.notEqual(cents.code, 0);
      assert.equal(
        cents.output.match(/src\/client-shared\/desk\.controller\.ts\(\d+,\d+\): error TS/g)
          ?.length,
        4,
      );
      assert.equal(cents.output.match(/error TS/g)?.length, 4);
      assert.equal(
        cents.output.match(/error TS2339: Property 'price' does not exist on type 'Bike'\./g)
          ?.length,
        2,
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t357] at compile time: the Leyyo desk fails at its four uses of price against the renamed contract; the front end of both sides fails once its types are regenerated',
    async () => {
      const desk = await typeCheck('leyyo', 'tsconfig.contract-cents.json');
      assert.notEqual(desk.code, 0);
      assert.equal(
        desk.output.match(/src\/client\/desk\.controller\.ts\(\d+,\d+\): error TS/g)?.length,
        4,
      );
      assert.equal(desk.output.match(/error TS/g)?.length, 4);
      assert.equal(
        desk.output.match(/error TS2339: Property 'price' does not exist on type 'BikeDto'\./g)
          ?.length,
        2,
      );
      assert.match(
        desk.output,
        /error TS2353: Object literal may only specify known properties, and 'price' does not exist in type 'Shape<NewBikeDto>'\./,
      );
      assert.match(
        desk.output,
        /error TS2353: Object literal may only specify known properties, and 'price' does not exist in type 'Shape<BikePatchDto>'\./,
      );

      const documents = await each((side) => withServer(side, 'cents', (s) => documentOf(side, s)));
      const leyyo = await frontEndCheck('leyyo', documents.leyyo);
      const nest = await frontEndCheck('nest', documents.nest);
      assert.notEqual(leyyo.code, 0);
      assert.notEqual(nest.code, 0);
      assert.match(
        leyyo.output,
        /bike-card\.ts\(\d+,\d+\): error TS2339: Property 'price' does not exist on type 'VeloShopBikeDto'\./,
      );
      // Since `@leyyo/doc-openapi` 2.0.36 the body is a `$ref`, so the generated type has a
      // name, as on NestJS; before, it was written in place.
      assert.match(
        leyyo.output,
        /bike-card\.ts\(\d+,\d+\): error TS2353: Object literal may only specify known properties, and 'price' does not exist in type 'VeloShopNewBikeDto'\./,
      );
      assert.match(
        nest.output,
        /bike-card\.ts\(\d+,\d+\): error TS2339: Property 'price' does not exist on type 'Bike'\./,
      );
      assert.match(
        nest.output,
        /bike-card\.ts\(\d+,\d+\): error TS2353: Object literal may only specify known properties, and 'price' does not exist in type 'CreateBikeDto'\./,
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t358] at run, reads through the client written for price: the Leyyo desk answers 502 and logs the field; the NestJS desk answers 200 with the label "Gravel One: NaN EUR"',
    async () => {
      const runs = await each((side) =>
        withPair(side, 'cents', async ({ desk }) => ({
          replies: [await get(desk, '/desk/count'), await get(desk, '/desk/labels/bike-1')],
          output: side === 'leyyo' ? await desk.outputMatching(/cannot be read/) : desk.output,
        })),
      );
      assert.deepEqual(runs.nest.replies, [
        { status: 200, body: { count: 2 } },
        { status: 200, body: { label: 'Gravel One: NaN EUR' } },
      ]);
      assert.doesNotMatch(runs.nest.output, /WARN|ERROR/);

      assert.deepEqual(
        runs.leyyo.replies.map((r) => r.status),
        [502, 502],
      );
      for (const reply of runs.leyyo.replies) {
        // The answer says nothing of the field; the desk's log does.
        assert.partialDeepStrictEqual(reply.body, {
          name: 'leyyo.core.InternalError',
          message: 'Internal error',
          params: {},
          status: 502,
        });
      }
      assert.match(
        runs.leyyo.output,
        /"level":"error","logger":"velo\.shop\.DeskController","message":"handler failed","fields":\{"context":"http","target":"velo\.shop\.DeskController\.label","status":502\},"error":\{"name":"leyyo\.http\.HttpClientBodyError","group":"connection","message":"GET http:\/\/127\.0\.0\.1:\d+\/bikes\/bike-1 answered a body that cannot be read"/,
      );
      assert.match(
        runs.leyyo.output,
        /Suppressed: TypeMismatchError: Expected leyyo\.core\.Integer at \$\.price, got undefined/,
      );
      assert.match(
        runs.leyyo.output,
        /"message":"undeclared input fields were dropped","fields":\{"key":"leyyo\.core\.dto\.input\.dropped","type":"velo\.shop\.BikeDto","keys":\["priceCents"\]/,
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t359] at run, a create through the client written for price: 422 naming $.priceCents through the Leyyo desk, 500 through the NestJS desk; no bike is added on either',
    async () => {
      const runs = await each((side) =>
        withPair(side, 'cents', async ({ server, desk }) => ({
          reply: await post(desk, '/desk/bikes', { model: 'Road Pro', price: 99900 }),
          after: await get(server, '/bikes/bike-3'),
          desk: side === 'nest' ? await desk.outputMatching(/status code 400/) : desk.output,
          server: side === 'leyyo' ? await server.outputMatching(DROPPED) : server.output,
        })),
      );
      assert.equal(runs.leyyo.reply.status, 422);
      assert.partialDeepStrictEqual(runs.leyyo.reply.body, {
        name: 'leyyo.core.ValidationError',
        params: { type: 'velo.shop.NewBikeDto' },
        items: [
          {
            name: 'leyyo.core.TypeMismatchError',
            message: 'Expected leyyo.core.Integer at $.priceCents, got undefined',
          },
        ],
      });
      assert.equal(runs.leyyo.after.status, 404);
      // The service logs the field the desk sent and it dropped.
      assert.match(
        runs.leyyo.server,
        /"message":"undeclared input fields were dropped","fields":\{"key":"leyyo\.core\.dto\.input\.dropped","type":"velo\.shop\.NewBikeDto","keys":\["price"\]/,
      );

      assert.deepEqual(runs.nest.reply, {
        status: 500,
        body: { statusCode: 500, message: 'Internal server error' },
      });
      assert.equal(runs.nest.after.status, 404);
      assert.match(
        runs.nest.desk,
        /ERROR \[ExceptionsHandler\] AxiosError: Request failed with status code 400/,
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t360] at run, a price change through the client written for price: the price stays on both; the Leyyo desk answers 502 and the service logs the dropped field, the NestJS desk answers 200 with an empty object and nothing is logged',
    async () => {
      const runs = await each((side) =>
        withPair(side, 'cents', async ({ server, desk }) => ({
          reply: await patch(desk, '/desk/prices/bike-1', { price: 5 }),
          after: await get(server, '/bikes/bike-1'),
          server: side === 'leyyo' ? await server.outputMatching(DROPPED) : server.output,
          desk: side === 'leyyo' ? await desk.outputMatching(/cannot be read/) : desk.output,
        })),
      );
      for (const side of SIDES) {
        assert.equal(at(runs[side].after.body, 'priceCents'), 189900, side);
      }
      assert.deepEqual(runs.nest.reply, { status: 200, body: {} });
      assert.doesNotMatch(runs.nest.server + runs.nest.desk, /WARN|ERROR/);

      // The service answered 200 with a body the desk could not read: the caller is told the
      // change failed, and it did.
      assert.equal(runs.leyyo.reply.status, 502);
      assert.match(
        runs.leyyo.server,
        /"message":"undeclared input fields were dropped","fields":\{"key":"leyyo\.core\.dto\.input\.dropped","type":"velo\.shop\.BikePatchDto","keys":\["price"\]/,
      );
      assert.match(
        runs.leyyo.desk,
        /PATCH http:\/\/127\.0\.0\.1:\d+\/bikes\/bike-1 answered a body that cannot be read/,
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t361] at run, a caller with no types (a form, a script) that still sends price: both services answer 200 and change nothing; Leyyo logs the dropped field with its DTO, NestJS logs nothing',
    async () => {
      const runs = await each((side) =>
        withServer(side, 'cents', async (server) => ({
          reply: await patch(server, '/bikes/bike-1', { price: 5 }),
          output: side === 'leyyo' ? await server.outputMatching(DROPPED) : server.output,
        })),
      );
      for (const side of SIDES) {
        assert.deepEqual(
          runs[side].reply,
          { status: 200, body: { id: 'bike-1', model: 'Gravel One', priceCents: 189900 } },
          side,
        );
      }
      assert.match(
        runs.leyyo.output,
        /"message":"undeclared input fields were dropped","fields":\{"key":"leyyo\.core\.dto\.input\.dropped","type":"velo\.shop\.BikePatchDto","keys":\["price"\]/,
      );
      assert.doesNotMatch(runs.nest.output, /WARN|ERROR|price/);
    },
    TEST_TIMEOUT_MS,
  );
});
