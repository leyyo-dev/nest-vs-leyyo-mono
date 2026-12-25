// Part B (nvl-39): `Bike` gains a required `color`. The places each row changes, and for each
// place what happens when it is forgotten: the compiler stops (a type check of the variant), or
// the service runs and answers wrong (the variant started as a process).
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { apps } from './apps.ts';
import {
  at,
  bodyFieldsOf,
  changeOf,
  documentOf,
  fieldsOf,
  frontEndCheck,
  get,
  listOf,
  patch,
  post,
  ROWS,
  TEST_TIMEOUT_MS,
  typeCheck,
  withPair,
  withServer,
  type Row,
} from './rows.ts';

const each = async <T>(scenario: (row: Row) => Promise<T>): Promise<Record<Row, T>> => {
  const [leyyo, nest, plugin] = await Promise.all(ROWS.map(scenario));
  return { leyyo, nest, plugin } as Record<Row, T>;
};

const RED = { model: 'Road Pro', price: 99900, color: 'red' };
const answerOf = (row: Row): string => (row === 'leyyo' ? 'velo.shop.BikeDto' : 'Bike');
const patchPathOf = (row: Row): string => (row === 'leyyo' ? '/bikes/{bikeId}' : '/bikes/{id}');

describe('a new field, Bike.color', () => {
  test(
    '[nvl-t348] every place changed: the three rows answer color, ask for it on create, take it on update and document it; Leyyo changed three declarations, NestJS two',
    async () => {
      const runs = await each((row) =>
        withServer(row, 'color', async (server) => ({
          replies: [
            await get(server, '/bikes/bike-1'),
            await post(server, '/bikes', RED),
            await post(server, '/bikes', { model: 'Road Pro', price: 99900 }),
            await patch(server, '/bikes/bike-1', { color: 'green' }),
          ],
          document: await documentOf(row, server),
        })),
      );
      for (const row of ROWS) {
        const [one, created, refused, updated] = runs[row].replies;
        assert.deepEqual(
          one?.body,
          { id: 'bike-1', model: 'Gravel One', price: 189900, color: 'sand' },
          row,
        );
        assert.equal(created?.status, 201, row);
        assert.deepEqual(created.body, { id: 'bike-3', ...RED }, row);
        assert.equal(refused?.status, row === 'leyyo' ? 422 : 400, row);
        assert.match(
          JSON.stringify(refused.body),
          row === 'leyyo' ? /"path":"\$\.color"/ : /color must be a string/,
          row,
        );
        assert.equal(at(updated?.body, 'color'), 'green', row);

        const { document } = runs[row];
        assert.deepEqual(fieldsOf(document, answerOf(row)), ['id', 'model', 'price', 'color'], row);
        assert.deepEqual(
          bodyFieldsOf(document, '/bikes', 'post'),
          ['model', 'price', 'color'],
          row,
        );
        assert.deepEqual(
          bodyFieldsOf(document, patchPathOf(row), 'patch'),
          ['model', 'price', 'color'],
          row,
        );
      }

      // The change, file by file, in code lines; the two lines of the repository are the two
      // bikes of the start on every row.
      assert.deepEqual(changeOf('leyyo', 'v1', 'color'), {
        files: [
          'contract/bike.dto.ts +2 -0',
          'contract/new-bike.dto.ts +2 -0',
          'server/bike.record.ts +1 -0',
          'server/bike.repository.ts +2 -2',
        ],
        added: 7,
        removed: 2,
      });
      assert.deepEqual(changeOf('nest', 'v1', 'color'), {
        files: [
          'bikes/bikes.repository.ts +2 -2',
          'bikes/dto/create-bike.dto.ts +4 -0',
          'bikes/entities/bike.entity.ts +2 -0',
        ],
        added: 8,
        removed: 2,
      });
      assert.deepEqual(changeOf('nest', 'plugin/v1', 'plugin/color'), {
        files: [
          'bikes/bikes.repository.ts +2 -2',
          'bikes/dto/create-bike.dto.ts +3 -0',
          'bikes/entities/bike.entity.ts +1 -0',
        ],
        added: 6,
        removed: 2,
      });
    },
    TEST_TIMEOUT_MS,
  );

  // Each variant is the `color` state with one place left as it was (`src/assets/unbuilt`).
  test(
    '[nvl-t349] forgotten places the compiler stops: the body of POST on both sides (TS2345), and on Leyyo the record the shop keeps (TS2416)',
    async () => {
      const [leyyoNew, leyyoRecord, nestDto] = await Promise.all([
        typeCheck('leyyo', 'src/assets/unbuilt/forgot-new'),
        typeCheck('leyyo', 'src/assets/unbuilt/forgot-record'),
        typeCheck('nest', 'src/assets/unbuilt/forgot-create-dto'),
      ]);
      assert.notEqual(leyyoNew.code, 0);
      assert.match(
        leyyoNew.output,
        /server\/bike\.service\.ts\(\d+,\d+\): error TS2345: Argument of type 'NewBikeDto' is not assignable to parameter of type 'Omit<BikeRecord, "id">'\.\n {2}Property 'color' is missing in type 'NewBikeDto' but required in type 'Omit<BikeRecord, "id">'\./,
      );
      assert.equal(leyyoNew.output.match(/error TS/g)?.length, 1);

      assert.notEqual(leyyoRecord.code, 0);
      assert.match(
        leyyoRecord.output,
        /server\/bike\.controller\.ts\(\d+,\d+\): error TS2416: Property 'one' in type 'BikeController' is not assignable to the same property in base type 'BikeApi'\./,
      );
      assert.match(
        leyyoRecord.output,
        /Property 'color' is missing in type 'BikeRecord' but required in type 'BikeDto'\./,
      );
      // One error per route that answers a bike: list, one, create, update.
      assert.equal(leyyoRecord.output.match(/error TS2416/g)?.length, 4);

      assert.notEqual(nestDto.code, 0);
      assert.match(
        nestDto.output,
        /bikes\/bikes\.service\.ts\(\d+,\d+\): error TS2345: Argument of type 'CreateBikeDto' is not assignable to parameter of type 'Omit<Bike, "id">'\.\n {2}Property 'color' is missing in type 'CreateBikeDto' but required in type 'Omit<Bike, "id">'\./,
      );
      assert.equal(nestDto.output.match(/error TS/g)?.length, 1);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t350] Leyyo, color forgotten in the answer DTO: it compiles and starts, color is stored and leaves on no route, and a warning with its key names the field, once in the run and not at each request',
    async () => {
      assert.deepEqual(changeOf('leyyo', 'color', 'forgot-answer').files, [
        'contract/bike.dto.ts +0 -2',
      ]);
      await withServer('leyyo', 'forgot-answer', async (server) => {
        const created = await post(server, '/bikes', RED);
        assert.deepEqual(created, {
          status: 201,
          body: { id: 'bike-3', model: 'Road Pro', price: 99900 },
        });
        assert.deepEqual(await get(server, '/bikes/bike-1'), {
          status: 200,
          body: { id: 'bike-1', model: 'Gravel One', price: 189900 },
        });
        // The body of POST still asks for it, so the color is kept and never shown.
        assert.equal(
          (await post(server, '/bikes', { model: 'Road Pro', price: 99900 })).status,
          422,
        );
        const output = await server.outputMatching(/undeclared output fields were dropped/);
        assert.match(
          output,
          /"level":"warn","logger":"leyyo\.core\.Dto","message":"undeclared output fields were dropped","fields":\{"key":"leyyo\.core\.dto\.output\.dropped","type":"velo\.shop\.BikeDto","keys":\["color"\]/,
        );
        // Two answers dropped the color (the create, the read); the line is written once a minute
        // for a DTO.
        assert.equal(output.match(/undeclared output fields were dropped/g)?.length, 1);
        assert.match(
          output,
          /"fix":"Declare the fields in the DTO of the answer, or leave them out of what the handler returns\."/,
        );
        assert.doesNotMatch(output, /"level":"error"/);
        assert.deepEqual(fieldsOf(await documentOf('leyyo', server), 'velo.shop.BikeDto'), [
          'id',
          'model',
          'price',
        ]);
      });
    },
    TEST_TIMEOUT_MS,
  );

  // The field is declared in the body of POST without what makes it a field of the input:
  // `@Field` on Leyyo, a class-validator decorator on NestJS (whitelist: true). Both drop the
  // value (nvl-t110 of workspaces/mistakes); here the bike needs it.
  test(
    '[nvl-t351] color declared in the body without its decorator: NestJS stores bikes without a color and answers 201; Leyyo stores one, answers 500 and then fails every read of it',
    async () => {
      const [leyyo, nest] = await Promise.all([
        withServer('leyyo', 'forgot-field', async (server) => {
          const replies = [
            await post(server, '/bikes', RED),
            await get(server, '/bikes/bike-3'),
            await get(server, '/bikes'),
            await get(server, '/bikes/bike-1'),
          ];
          return { replies, output: await server.outputMatching(/invalid-output/) };
        }),
        withServer('nest', 'forgot-validator', async (server) => {
          const replies = [
            await post(server, '/bikes', RED),
            await post(server, '/bikes', { model: 'Road Pro', price: 99900 }),
            await get(server, '/bikes/bike-3'),
            await patch(server, '/bikes/bike-1', { color: 'green' }),
          ];
          const document = await documentOf('nest', server);
          return { replies, output: server.output, document };
        }),
      ]);

      assert.deepEqual(changeOf('nest', 'color', 'forgot-validator').files, [
        'bikes/dto/create-bike.dto.ts +0 -2',
      ]);
      assert.deepEqual(
        nest.replies.map((r) => r.status),
        [201, 201, 200, 200],
      );
      const stored = { model: 'Road Pro', price: 99900, id: 'bike-3' };
      assert.deepEqual(nest.replies[0]?.body, stored);
      assert.deepEqual(nest.replies[2]?.body, stored);
      // The update drops it too: the bike keeps its color.
      assert.equal(at(nest.replies[3]?.body, 'color'), 'sand');
      assert.doesNotMatch(nest.output, /WARN|ERROR|color/);
      // The document still says the body needs a color.
      assert.deepEqual(at(nest.document, 'components', 'schemas', 'CreateBikeDto', 'required'), [
        'model',
        'price',
        'color',
      ]);

      assert.deepEqual(changeOf('leyyo', 'color', 'forgot-field').files, [
        'contract/new-bike.dto.ts +0 -1',
      ]);
      assert.deepEqual(
        leyyo.replies.map((r) => r.status),
        [500, 500, 500, 200],
      );
      assert.partialDeepStrictEqual(leyyo.replies[0]?.body, {
        name: 'leyyo.core.InternalError',
        message: 'Internal error',
      });
      assert.match(
        leyyo.output,
        /"message":"undeclared input fields were dropped","fields":\{"key":"leyyo\.core\.dto\.input\.dropped","type":"velo\.shop\.NewBikeDto","keys":\["color"\]/,
      );
      assert.match(leyyo.output, /"code":"leyyo\.core\.handler\.invalid-output"/);
      assert.match(
        leyyo.output,
        /velo\.shop\.BikeController\.create returned a value that does not match its @Output","params":\{"mismatches":\["\$\.color: expected leyyo\.core\.PlainText, got undefined"\]/,
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t352] NestJS, places that stay silent in the document: without color in the entity the route answers a field its document has not; without @ApiProperty the document has no color at all; the plugin row has no such place',
    async () => {
      const [entity, api, plugin] = await Promise.all([
        withServer('nest', 'forgot-entity', async (server) => ({
          created: await post(server, '/bikes', RED),
          document: await documentOf('nest', server),
          output: server.output,
        })),
        withServer('nest', 'forgot-api-property', async (server) => ({
          created: await post(server, '/bikes', RED),
          document: await documentOf('nest', server),
          output: server.output,
        })),
        withServer('plugin', 'color', (server) => documentOf('plugin', server)),
      ]);
      assert.deepEqual(changeOf('nest', 'color', 'forgot-entity').files, [
        'bikes/bikes.repository.ts +2 -2',
        'bikes/entities/bike.entity.ts +0 -2',
      ]);
      assert.deepEqual(entity.created, { status: 201, body: { ...RED, id: 'bike-3' } });
      assert.deepEqual(fieldsOf(entity.document, 'Bike'), ['id', 'model', 'price']);
      assert.deepEqual(fieldsOf(entity.document, 'CreateBikeDto'), ['model', 'price', 'color']);
      assert.doesNotMatch(entity.output, /WARN|ERROR/);

      assert.deepEqual(changeOf('nest', 'color', 'forgot-api-property').files, [
        'bikes/dto/create-bike.dto.ts +0 -1',
        'bikes/entities/bike.entity.ts +0 -1',
      ]);
      assert.deepEqual(api.created, { status: 201, body: { ...RED, id: 'bike-3' } });
      assert.deepEqual(fieldsOf(api.document, 'Bike'), ['id', 'model', 'price']);
      assert.deepEqual(fieldsOf(api.document, 'CreateBikeDto'), ['model', 'price']);
      assert.deepEqual(fieldsOf(api.document, 'UpdateBikeDto'), ['model', 'price']);
      assert.doesNotMatch(api.output, /WARN|ERROR/);

      // Built by `nest build` with the plugin, the sources have no @ApiProperty to forget.
      const source = (file: string): string =>
        readFileSync(`${apps.folderOf('nest')}/src/plugin/color/bikes/${file}`, 'utf8');
      assert.doesNotMatch(
        source('dto/create-bike.dto.ts') + source('entities/bike.entity.ts'),
        /ApiProperty/,
      );
      assert.deepEqual(fieldsOf(plugin, 'Bike'), ['id', 'model', 'price', 'color']);
      assert.deepEqual(fieldsOf(plugin, 'CreateBikeDto'), ['model', 'price', 'color']);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t353] the client, not changed, on the new contract: the Leyyo desk stops compiling at its create call (TS2741); the hand-written NestJS client shares no file with its server',
    async () => {
      const leyyo = await typeCheck('leyyo', 'tsconfig.contract-color.json');
      assert.notEqual(leyyo.code, 0);
      assert.match(
        leyyo.output,
        /src\/client\/desk\.controller\.ts\(\d+,\d+\): error TS2741: Property 'color' is missing in type '\{ model: string; price: number; \}' but required in type 'Shape<NewBikeDto>'\./,
      );
      assert.equal(leyyo.output.match(/error TS/g)?.length, 1);

      // Nothing of the NestJS desk names a file of the bike service, so no compiler can compare them.
      const folder = `${apps.folderOf('nest')}/src/client`;
      for (const file of [
        'bikes.client.ts',
        'bikes.types.ts',
        'desk.controller.ts',
        'app.module.ts',
      ]) {
        const imports = readFileSync(`${folder}/${file}`, 'utf8').match(/from '([^']+)'/g) ?? [];
        assert.deepEqual(
          imports.filter((i) => i.includes('../')),
          [],
          file,
        );
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t354] the client, not rebuilt, next to the new server: reads go on; a create is a 422 that names $.color through the Leyyo desk and a 500 through the NestJS desk',
    async () => {
      const [leyyo, nest] = await Promise.all(
        (['leyyo', 'nest'] as const).map((row) =>
          withPair(row, 'color', async ({ server, desk }) => {
            const replies = [
              await get(desk, '/desk/labels/bike-1'),
              await patch(desk, '/desk/prices/bike-1', { price: 5 }),
              await post(desk, '/desk/bikes', { model: 'Road Pro', price: 99900 }),
            ];
            const count = (await listOf(row, server)).length;
            const output = await desk.outputMatching(/status code 400|were dropped/);
            return { replies, count, output };
          }),
        ),
      );
      for (const run of [leyyo, nest]) {
        assert.deepEqual(run?.replies[0], {
          status: 200,
          body: { label: 'Gravel One: 1899.00 EUR' },
        });
        assert.deepEqual(run.replies[1], { status: 200, body: { price: 5 } });
        assert.equal(run.count, 2);
      }
      assert.equal(leyyo?.replies[2]?.status, 422);
      assert.partialDeepStrictEqual(leyyo.replies[2].body, {
        name: 'leyyo.core.ValidationError',
        params: { type: 'velo.shop.NewBikeDto' },
        items: [{ message: 'Expected leyyo.core.PlainText at $.color, got undefined' }],
      });
      // The desk logs the new field of the answers it reads as a dropped one: two answers here
      // (the read, the price change), one line, as it is written once a minute for a DTO.
      assert.equal(leyyo.output.match(/undeclared input fields were dropped/g)?.length, 1);
      assert.match(
        leyyo.output,
        /"level":"warn","logger":"leyyo\.core\.Dto","message":"undeclared input fields were dropped","fields":\{"key":"leyyo\.core\.dto\.input\.dropped","type":"velo\.shop\.BikeDto","keys":\["color"\]/,
      );

      assert.deepEqual(nest?.replies[2], {
        status: 500,
        body: { statusCode: 500, message: 'Internal server error' },
      });
      assert.match(
        nest.output,
        /ERROR \[ExceptionsHandler\] AxiosError: Request failed with status code 400/,
      );
    },
    TEST_TIMEOUT_MS,
  );

  // The front end of each side (`src/assets/frontend/bike-card.ts`) was written for the first
  // service; its types are generated from the OpenAPI document by @hey-api/openapi-ts.
  test(
    '[nvl-t355] the front-end type is generated: once regenerated, the old front end stops compiling on every row (TS2741); from the NestJS document without @ApiProperty it compiles and its form is refused with a 400',
    async () => {
      const documents = await each((row) => withServer(row, 'color', (s) => documentOf(row, s)));
      const [leyyoV1, nestV1, forgotten] = await Promise.all([
        withServer('leyyo', 'v1', (s) => documentOf('leyyo', s)),
        withServer('nest', 'v1', (s) => documentOf('nest', s)),
        withServer('nest', 'forgot-api-property', async (server) => ({
          document: await documentOf('nest', server),
          // What the old form sends.
          refused: await post(server, '/bikes', { model: 'Road Pro', price: 99900 }),
        })),
      ]);
      assert.deepEqual(await frontEndCheck('leyyo', leyyoV1), { code: 0, output: '' });
      assert.deepEqual(await frontEndCheck('nest', nestV1), { code: 0, output: '' });

      const leyyo = await frontEndCheck('leyyo', documents.leyyo);
      assert.notEqual(leyyo.code, 0);
      // Since `@leyyo/doc-openapi` 2.0.36 the body is a `$ref`, so the generated type has a
      // name, as on NestJS; before, it was written in place.
      assert.match(
        leyyo.output,
        /bike-card\.ts\(\d+,\d+\): error TS2741: Property 'color' is missing in type '\{ model: string; price: number; \}' but required in type 'VeloShopNewBikeDto'\./,
      );
      for (const row of ['nest', 'plugin'] as const) {
        const check = await frontEndCheck('nest', documents[row]);
        assert.notEqual(check.code, 0, row);
        assert.match(
          check.output,
          /bike-card\.ts\(\d+,\d+\): error TS2741: Property 'color' is missing in type '\{ model: string; price: number; \}' but required in type 'CreateBikeDto'\./,
          row,
        );
      }

      assert.deepEqual(await frontEndCheck('nest', forgotten.document), { code: 0, output: '' });
      assert.deepEqual(forgotten.refused, {
        status: 400,
        body: {
          message: ['color should not be empty', 'color must be a string'],
          error: 'Bad Request',
          statusCode: 400,
        },
      });
    },
    TEST_TIMEOUT_MS,
  );
});
