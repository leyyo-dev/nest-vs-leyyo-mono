// Part A (nvl-38): a CRUD endpoint for `Bike` from zero. What the generator of each side
// writes, what the finished endpoint answers on the three rows, the service that calls it through
// its client, the OpenAPI document, and the code each row wrote.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import type { ShopReply } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';
import {
  at,
  bodyFieldsOf,
  changeOf,
  documentOf,
  fieldsOf,
  generate,
  get,
  patch,
  post,
  ROWS,
  sizeOf,
  TEST_TIMEOUT_MS,
  withPair,
  withServer,
  type Row,
} from './rows.ts';

const each = async <T>(scenario: (row: Row) => Promise<T>): Promise<Record<Row, T>> => {
  const [leyyo, nest, plugin] = await Promise.all(ROWS.map(scenario));
  return { leyyo, nest, plugin } as Record<Row, T>;
};

const GRAVEL = { id: 'bike-1', model: 'Gravel One', price: 189900 };
const CITY = { id: 'bike-2', model: 'City E', price: 249900 };
const ROAD = { id: 'bike-3', model: 'Road Pro', price: 99900 };

describe('a CRUD endpoint from zero', () => {
  // `leyyo g resource` and `nest g resource`, each in an empty project of its own with no
  // node_modules; the numbers are code lines of what the command left there.
  test(
    '[nvl-t342] one generate command per side: Leyyo writes ten files and the type records and imports its controller in the entry point, or names the file to import by its path in the project when it has none; NestJS writes eight and adds its module to the application',
    async () => {
      const leyyoSeed = {
        'package.json': '{"name":"bike-shop","version":"1.0.0","private":true,"type":"module"}',
        'src/namespace.ts':
          "import { defineNamespace } from '@leyyo/core';\n\nexport const FQN = defineNamespace('velo.shop');\n",
      };
      const leyyoCommand = [
        'leyyo',
        'g',
        'resource',
        'Bike',
        '--fields',
        'model:text,price:integer',
      ] as const;
      const [leyyo, noEntry, nest] = await Promise.all([
        generate(
          {
            ...leyyoSeed,
            'src/main.ts': "import { lifecycle } from '@leyyo/core';\n\nawait lifecycle.start();\n",
          },
          [leyyoCommand],
        ),
        generate(leyyoSeed, [leyyoCommand]),
        generate(
          {
            'package.json':
              '{"name":"bike-shop","version":"1.0.0","private":true,"type":"module","dependencies":{"@nestjs/mapped-types":"*"}}',
            'nest-cli.json': '{"collection":"@nestjs/schematics","sourceRoot":"src"}',
            'src/app.module.ts':
              "import { Module } from '@nestjs/common';\n\n@Module({\n  imports: [],\n})\nexport class AppModule {}\n",
          },
          [['nest', 'g', 'resource', 'bikes', '--type', 'rest', '--crud', '--spec']],
        ),
      ]);
      assert.deepEqual(leyyo.files, [
        // The type records, written by the command itself since `@leyyo/cli` 2.0.111.
        'src/assets/leyyo/types.json 30',
        'src/bike.api.ts 58',
        'src/bike.controller.ts 35',
        'src/bike.dto.ts 12',
        'src/bike.remote.ts 8',
        'src/config/bike-remote.config.ts 8',
        'src/main.ts 3',
        'test/bike-remote.config.test.ts 9',
        'test/bike.api.test.ts 9',
        'test/bike.controller.test.ts 9',
        'test/bike.dto.test.ts 9',
        'test/bike.remote.test.ts 9',
      ]);
      assert.equal(leyyo.lines, 199);
      // The update is a PATCH of a partial DTO since `@leyyo/cli` 2.0.185, as on NestJS; a PUT
      // with the full body before.
      const api = leyyo.texts['src/bike.api.ts'] ?? '';
      assert.match(api, /@Patch\('\/:bikeId'\)\n {2}@Input\(BikePatchDto\)/);
      assert.match(api, /class BikePatchDto extends PartialType\(NewBikeDto\)/);
      assert.doesNotMatch(api, /@Put\(/);
      // The entry point has one line more, the import of the new controller (2 lines before);
      // up to `@leyyo/cli` 2.0.109 it stayed as it was and nothing said so.
      assert.match(leyyo.output, /changed {2}file=src\/main\.ts/);
      assert.doesNotMatch(leyyo.output, /where the application starts/);
      assert.match(leyyo.output, /add the dependency @leyyo\/http: npm i @leyyo\/http/);
      assert.match(
        leyyo.output,
        /WARN {3}leyyo\.cli\.Cli {2}the routes of BikeController are closed in production until something says who may call them: .* or @Public\(\) for routes open to everyone \(--public\)/,
      );
      // A project with no entry point: the same files, and a warning that names the import by the
      // path in the project (up to `@leyyo/cli` 2.0.110 by the absolute path on the machine).
      assert.deepEqual(
        noEntry.files,
        leyyo.files.filter((file) => !file.startsWith('src/main.ts')),
      );
      assert.equal(noEntry.lines, 196);
      assert.doesNotMatch(noEntry.output, /changed {2}file=/);
      assert.match(
        noEntry.output,
        /WARN {3}leyyo\.cli\.Cli {2}import src\/bike\.controller\.ts where the application starts; a controller whose module is not imported is never served/,
      );

      assert.deepEqual(nest.files, [
        'src/app.module.ts 6',
        'src/bikes/bikes.controller.spec.ts 16',
        'src/bikes/bikes.controller.ts 28',
        'src/bikes/bikes.module.ts 8',
        'src/bikes/bikes.service.spec.ts 14',
        'src/bikes/bikes.service.ts 21',
        'src/bikes/dto/create-bike.dto.ts 1',
        'src/bikes/dto/update-bike.dto.ts 3',
        'src/bikes/entities/bike.entity.ts 1',
      ]);
      assert.equal(nest.lines, 98);
      assert.match(nest.output, /UPDATE src\/app\.module\.ts/);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t343] the five routes answer on the three rows: Leyyo lists a page and deletes with 204, NestJS lists an array and deletes with 200',
    async () => {
      const replies = await each((row) =>
        withServer(row, 'v1', async (server) => [
          await get(server, '/bikes'),
          await get(server, '/bikes/bike-1'),
          await post(server, '/bikes', { model: 'Road Pro', price: 99900 }),
          await patch(server, '/bikes/bike-1', { price: 179900 }),
          await server.send({ method: 'DELETE', path: '/bikes/bike-2' }),
          await get(server, '/bikes/bike-2'),
        ]),
      );
      const shared: ShopReply[] = [
        { status: 200, body: GRAVEL },
        { status: 201, body: ROAD },
        { status: 200, body: { ...GRAVEL, price: 179900 } },
      ];
      assert.deepEqual(replies.leyyo.slice(1, 4), shared);
      assert.deepEqual(replies.leyyo[0], {
        status: 200,
        body: { items: [GRAVEL, CITY], pagination: { limit: 20, offset: 0, total: 2 } },
      });
      assert.deepEqual(replies.leyyo[4], { status: 204, body: '' });
      assert.equal(replies.leyyo[5]?.status, 404);
      for (const row of ['nest', 'plugin'] as const) {
        assert.deepEqual(replies[row].slice(1, 4), shared, row);
        assert.deepEqual(replies[row][0], { status: 200, body: [GRAVEL, CITY] }, row);
        assert.deepEqual(replies[row][4], { status: 200, body: '' }, row);
        assert.equal(replies[row][5]?.status, 404, row);
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t344] validation with nothing written per route: a bad body is a 422 on Leyyo and a 400 on NestJS, an unknown field is dropped on both and logged by Leyyo, a missing id is a 404',
    async () => {
      const runs = await each((row) =>
        withServer(row, 'v1', async (server) => {
          const replies = [
            await post(server, '/bikes', { model: '', price: 'x' }),
            await patch(server, '/bikes/bike-1', { cost: 5 }),
            await get(server, '/bikes/nope'),
          ];
          const output = await server.outputMatching(/undeclared input fields were dropped/, 500);
          return { replies, output };
        }),
      );
      const [bad, unknown, missing] = runs.leyyo.replies;
      assert.equal(bad?.status, 422);
      assert.partialDeepStrictEqual(bad.body, {
        name: 'leyyo.core.ValidationError',
        params: { type: 'velo.shop.NewBikeDto' },
        items: [{ params: { path: '$.model' } }, { params: { path: '$.price' } }],
      });
      assert.deepEqual(unknown, { status: 200, body: GRAVEL });
      assert.match(
        runs.leyyo.output,
        /"message":"undeclared input fields were dropped","fields":\{"key":"leyyo\.core\.dto\.input\.dropped","type":"velo\.shop\.BikePatchDto","keys":\["cost"\]/,
      );
      assert.equal(missing?.status, 404);
      assert.partialDeepStrictEqual(missing.body, {
        name: 'leyyo.core.NotFoundError',
        params: { entity: 'bike', id: 'nope' },
      });
      for (const row of ['nest', 'plugin'] as const) {
        assert.deepEqual(
          runs[row].replies,
          [
            {
              status: 400,
              body: {
                message: ['model should not be empty', 'price must be an integer number'],
                error: 'Bad Request',
                statusCode: 400,
              },
            },
            { status: 200, body: GRAVEL },
            {
              status: 404,
              body: { message: 'Bike nope not found', error: 'Not Found', statusCode: 404 },
            },
          ],
          row,
        );
        assert.doesNotMatch(runs[row].output, /cost|WARN|ERROR/, row);
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t345] a second service calls the five routes through its client and answers the same on Leyyo and NestJS; a missing id is a 404 through the Leyyo client and a 500 through the NestJS one',
    async () => {
      const [leyyo, nest] = await Promise.all(
        (['leyyo', 'nest'] as const).map((row) =>
          withPair(row, 'v1', async ({ desk }) => [
            await get(desk, '/desk/count'),
            await get(desk, '/desk/labels/bike-1'),
            await post(desk, '/desk/bikes', { model: 'Road Pro', price: 99900 }),
            await patch(desk, '/desk/prices/bike-1', { price: 5 }),
            await desk.send({ method: 'DELETE', path: '/desk/bikes/bike-2' }),
            await get(desk, '/desk/count'),
            await get(desk, '/desk/labels/nope'),
          ]),
        ),
      );
      const expected: ShopReply[] = [
        { status: 200, body: { count: 2 } },
        { status: 200, body: { label: 'Gravel One: 1899.00 EUR' } },
        { status: 201, body: { id: 'bike-3' } },
        { status: 200, body: { price: 5 } },
        { status: 200, body: { removed: true } },
        { status: 200, body: { count: 2 } },
      ];
      assert.deepEqual(leyyo?.slice(0, 6), expected);
      assert.deepEqual(nest?.slice(0, 6), expected);
      // A bike that is not there: the Leyyo client throws the service's own error and the desk
      // answers it; the hand-written client throws an AxiosError nothing catches.
      assert.equal(leyyo[6]?.status, 404);
      assert.partialDeepStrictEqual(leyyo[6].body, {
        name: 'leyyo.core.NotFoundError',
        params: { entity: 'bike', id: 'nope' },
      });
      assert.deepEqual(nest[6], {
        status: 500,
        body: { statusCode: 500, message: 'Internal server error' },
      });
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t346] the OpenAPI document has the five routes with their bodies and answers on every row; the plugin row has no @ApiProperty and the same schemas as the documented row',
    async () => {
      const documents = await each((row) => withServer(row, 'v1', (s) => documentOf(row, s)));

      const leyyo = documents.leyyo;
      assert.deepEqual(Object.keys(at(leyyo, 'paths') as object), ['/bikes', '/bikes/{bikeId}']);
      assert.deepEqual(fieldsOf(leyyo, 'velo.shop.BikeDto'), ['id', 'model', 'price']);
      assert.deepEqual(bodyFieldsOf(leyyo, '/bikes', 'post'), ['model', 'price']);
      assert.deepEqual(bodyFieldsOf(leyyo, '/bikes/{bikeId}', 'patch'), ['model', 'price']);
      // Since `@leyyo/doc-openapi` 2.0.36 a body that is a whole input class is a `$ref` to its
      // schema, as NestJS writes it; before, the fields were written in place.
      assert.deepEqual(
        at(
          leyyo,
          'paths',
          '/bikes',
          'post',
          'requestBody',
          'content',
          'application/json',
          'schema',
        ),
        { $ref: '#/components/schemas/velo.shop.NewBikeDto' },
      );
      assert.deepEqual(at(leyyo, 'components', 'schemas', 'velo.shop.NewBikeDto', 'required'), [
        'model',
        'price',
      ]);
      assert.equal(
        at(
          leyyo,
          'paths',
          '/bikes/{bikeId}',
          'patch',
          'requestBody',
          'content',
          'application/json',
          'schema',
          'required',
        ),
        undefined,
      );
      assert.deepEqual(
        at(
          leyyo,
          'paths',
          '/bikes/{bikeId}',
          'get',
          'responses',
          '200',
          'content',
          'application/json',
          'schema',
        ),
        { $ref: '#/components/schemas/velo.shop.BikeDto' },
      );
      assert.deepEqual(
        Object.keys(at(leyyo, 'paths', '/bikes/{bikeId}', 'get', 'responses') as object),
        ['200', '404', '422'],
      );
      // An integer is an integer in Leyyo's document; NestJS writes `number` for `@IsInt()`.
      assert.equal(
        at(leyyo, 'components', 'schemas', 'velo.shop.BikeDto', 'properties', 'price', 'type'),
        'integer',
      );

      for (const row of ['nest', 'plugin'] as const) {
        const document = documents[row];
        assert.deepEqual(
          Object.keys(at(document, 'paths') as object),
          ['/bikes', '/bikes/{id}'],
          row,
        );
        assert.deepEqual(fieldsOf(document, 'Bike'), ['id', 'model', 'price'], row);
        assert.deepEqual(bodyFieldsOf(document, '/bikes', 'post'), ['model', 'price'], row);
        assert.deepEqual(bodyFieldsOf(document, '/bikes/{id}', 'patch'), ['model', 'price'], row);
        assert.deepEqual(
          at(document, 'components', 'schemas', 'CreateBikeDto', 'required'),
          ['model', 'price'],
          row,
        );
        assert.equal(
          at(document, 'components', 'schemas', 'UpdateBikeDto', 'required'),
          undefined,
          row,
        );
        assert.equal(
          at(document, 'components', 'schemas', 'Bike', 'properties', 'price', 'type'),
          'number',
          row,
        );
      }
      assert.deepEqual(documents.plugin, documents.nest);

      // The plugin row is really built by the plugin: its DTO carries the metadata `nest build`
      // wrote, the documented row carries what the developer wrote.
      const built = (file: string): string =>
        readFileSync(`${apps.folderOf('nest')}/dist/${file}`, 'utf8');
      assert.match(built('plugin/v1/bikes/dto/create-bike.dto.js'), /_OPENAPI_METADATA_FACTORY/);
      assert.doesNotMatch(built('plugin/v1/bikes/dto/create-bike.dto.js'), /ApiProperty/);
      assert.doesNotMatch(built('v1/bikes/dto/create-bike.dto.js'), /_OPENAPI_METADATA_FACTORY/);
      assert.match(built('v1/bikes/dto/create-bike.dto.js'), /ApiProperty\(\)/);
    },
    TEST_TIMEOUT_MS,
  );

  // The store rows (the two bikes of the start) are in the repository of both sides; the desk
  // (the caller's own routes) and the entry points are the same work on every row and are not
  // counted. The numbers are those of the tables of the README.
  test('[nvl-t347] what each row writes for the endpoint and its client: files and lines without blanks and comments', () => {
    // Leyyo: the DTOs, the contract, the controller, the service, the repository with its record.
    const dtos = ['bike.dto', 'new-bike.dto', 'bike-patch.dto', 'bike-id.dto', 'bike-query'];
    const leyyo = (...paths: string[]): unknown => sizeOf('leyyo', paths);
    assert.deepEqual(leyyo(...dtos.map((f) => `v1/contract/${f}.ts`)), { files: 5, lines: 45 });
    assert.deepEqual(leyyo('v1/contract/bike.api.ts', 'v1/contract/index.ts'), {
      files: 2,
      lines: 50,
    });
    assert.deepEqual(leyyo('v1/server/bike.controller.ts'), { files: 1, lines: 39 });
    assert.deepEqual(leyyo('v1/server/bike.service.ts'), { files: 1, lines: 32 });
    assert.deepEqual(leyyo('v1/server/bike.repository.ts', 'v1/server/bike.record.ts'), {
      files: 2,
      lines: 32,
    });
    assert.deepEqual(leyyo('v1'), { files: 11, lines: 198 });
    assert.deepEqual(leyyo('shop/api-doc-setup.service.ts'), { files: 1, lines: 9 });
    assert.deepEqual(
      leyyo(
        'client/bike.remote.ts',
        'client/bike-remote.config.ts',
        'client/http-client-setup.service.ts',
      ),
      { files: 3, lines: 25 },
    );
    assert.deepEqual(leyyo('client/bike.remote.ts'), { files: 1, lines: 8 });

    // NestJS as documented: the two DTOs and the entity, the controller, the service, the
    // repository, the two modules.
    const nest = (...paths: string[]): unknown => sizeOf('nest', paths);
    const nestDtos = ['dto/create-bike.dto', 'dto/update-bike.dto', 'entities/bike.entity'];
    assert.deepEqual(nest(...nestDtos.map((f) => `v1/bikes/${f}.ts`)), { files: 3, lines: 23 });
    assert.deepEqual(nest('v1/bikes/bikes.controller.ts'), { files: 1, lines: 38 });
    assert.deepEqual(nest('v1/bikes/bikes.service.ts'), { files: 1, lines: 30 });
    assert.deepEqual(nest('v1/bikes/bikes.repository.ts'), { files: 1, lines: 27 });
    assert.deepEqual(nest('v1/bikes/bikes.module.ts', 'v1/app.module.ts'), { files: 2, lines: 13 });
    assert.deepEqual(nest('v1'), { files: 8, lines: 131 });
    assert.deepEqual(nest('shop/docs.ts'), { files: 1, lines: 6 });
    assert.deepEqual(
      nest('client/bikes.client.ts', 'client/bikes.types.ts', 'client/app.module.ts'),
      { files: 3, lines: 54 },
    );

    // The plugin row: the same files without the lines written for the document, which are the
    // `@ApiProperty()` of five fields, the five answer decorators of the controller and their
    // imports.
    assert.deepEqual(nest('plugin/v1'), { files: 8, lines: 119 });
    assert.deepEqual(changeOf('nest', 'v1', 'plugin/v1'), {
      files: [
        'bikes/bikes.controller.ts +1 -6',
        'bikes/dto/create-bike.dto.ts +0 -3',
        'bikes/entities/bike.entity.ts +0 -4',
      ],
      added: 1,
      removed: 13,
    });
  });
});
