// Two `Address` classes in one application, billing (`taxId`) and shipping (`floor`): what the
// OpenAPI and AsyncAPI documents of each side make of them, and what a client generated from the
// OpenAPI document gets. No broker runs: the documents are made from the code.
import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@hey-api/openapi-ts';
import type { ShopApp } from '@leyyo/vs-nest-shared/testing';
import { afterAll, beforeAll, describe, test } from 'vitest';
import { apps } from './apps.ts';

/** The test that runs `leyyo extract` takes about 1.2 s alone, several times that on a loaded machine. */
const EXTRACT_TIMEOUT_MS = 60_000;

type Json = Readonly<Record<string, unknown>>;

/** What the Leyyo application needs: its documents served, and a Kafka address nobody dials. */
const LEYYO_ENV = { API_DOC_IS_SERVED: 'true', BROKER_KAFKA_BROKERS: '127.0.0.1:9' };
const BILLING = { street: 'Hafenweg 4', city: 'Kiel', taxId: 'DE811907980' };
const SHIPPING = { street: 'Hafenweg 4', city: 'Kiel', floor: 3 };
const DUPLICATE_WARNING = /Duplicate DTO detected: "Address" is defined multiple times/;

const at = (value: unknown, ...keys: string[]): unknown => {
  let found = value;
  for (const key of keys) {
    found = typeof found === 'object' && found !== null ? (found as Json)[key] : undefined;
  }
  return found;
};

const documentOf = async (app: ShopApp, path: string): Promise<unknown> => {
  const reply = await app.send({ method: 'GET', path });
  assert.equal(reply.status, 200, JSON.stringify(reply.body));
  return reply.body;
};

/** The schema of the JSON body and of the 201 answer of `POST {path}`. */
const routeOf = (document: unknown, path: string): { body: unknown; answer: unknown } => ({
  body: at(document, 'paths', path, 'post', 'requestBody', 'content', 'application/json', 'schema'),
  answer: at(
    document,
    'paths',
    path,
    'post',
    'responses',
    '201',
    'content',
    'application/json',
    'schema',
  ),
});

const schemasOf = (document: unknown): Json => at(document, 'components', 'schemas') as Json;

const fieldsOf = (schema: unknown): string[] => Object.keys(at(schema, 'properties') as Json);

/** The types `@hey-api/openapi-ts` writes for a document, with the white space folded. */
const typesOf = async (document: unknown): Promise<string> => {
  const output = await mkdtemp(join(tmpdir(), 'nvl-api-docs-'));
  try {
    await createClient({
      input: document as Record<string, unknown>,
      output,
      plugins: ['@hey-api/typescript'],
      logs: { level: 'silent' },
    });
    const text = await readFile(join(output, 'types.gen.ts'), 'utf8');
    return text.replaceAll(/\s+/g, ' ');
  } finally {
    await rm(output, { recursive: true, force: true });
  }
};

/** One `export type {name} = ...;` of the generated file. */
const typeOf = (types: string, name: string): string => {
  const start = types.indexOf(`export type ${name} = `);
  assert.notEqual(start, -1, `no type ${name} in: ${types}`);
  const end = types.indexOf('export type ', start + 1);
  return types.slice(start, end === -1 ? undefined : end).trim();
};

describe('the OpenAPI document of two Address classes', () => {
  let leyyo: ShopApp;
  let nest: ShopApp;
  let reversed: ShopApp;
  let named: ShopApp;

  beforeAll(async () => {
    [leyyo, nest, reversed, named] = await Promise.all([
      apps.start('leyyo', 'main', LEYYO_ENV),
      apps.start('nest', 'main'),
      apps.start('nest', 'reversed.main'),
      apps.start('nest', 'named.main'),
    ]);
  });

  afterAll(async () => {
    await Promise.all([leyyo, nest, reversed, named].map((a) => a.stop()));
  });

  test('[nvl-t262] Leyyo writes one schema per class, named by its FQN, and each route points to its own', async () => {
    const document = await documentOf(leyyo, '/infra/openapi.json');
    const schemas = schemasOf(document);
    const addresses = Object.keys(schemas).filter((n) => n.endsWith('Address'));
    assert.deepEqual(addresses, ['velo.shop.billing.Address', 'velo.shop.shipping.Address']);
    assert.deepEqual(fieldsOf(schemas['velo.shop.billing.Address']), ['street', 'city', 'taxId']);
    assert.deepEqual(fieldsOf(schemas['velo.shop.shipping.Address']), ['street', 'city', 'floor']);

    const billing = routeOf(document, '/billing/addresses');
    const shipping = routeOf(document, '/shipping/addresses');
    assert.deepEqual(billing.answer, { $ref: '#/components/schemas/velo.shop.billing.Address' });
    assert.deepEqual(shipping.answer, { $ref: '#/components/schemas/velo.shop.shipping.Address' });
    // Since @leyyo/doc-openapi 2.0.36 a body that is the whole input class is a `$ref` to its
    // component, like the answer (before, it was written in place, field by field).
    assert.deepEqual(billing.body, { $ref: '#/components/schemas/velo.shop.billing.Address' });
    assert.deepEqual(shipping.body, { $ref: '#/components/schemas/velo.shop.shipping.Address' });
    assert.doesNotMatch(leyyo.output, /name-clash|fqn\.missing/);
  });

  test('[nvl-t263] NestJS writes one Address schema for both classes: the shipping one, and the billing route points to it', async () => {
    const document = await documentOf(nest, '/docs-json');
    const schemas = schemasOf(document);
    assert.deepEqual(Object.keys(schemas), ['Address']);
    assert.deepEqual(fieldsOf(schemas['Address']), ['street', 'city', 'floor']);

    const ref = { $ref: '#/components/schemas/Address' };
    assert.deepEqual(routeOf(document, '/billing/addresses'), { body: ref, answer: ref });
    assert.deepEqual(routeOf(document, '/shipping/addresses'), { body: ref, answer: ref });
    assert.doesNotMatch(JSON.stringify(document), /taxId/);
  });

  test('[nvl-t264] NestJS keeps the class of the controller listed last: with the module in the other order the billing shape wins', async () => {
    const document = await documentOf(reversed, '/docs-json');
    const schemas = schemasOf(document);
    assert.deepEqual(Object.keys(schemas), ['Address']);
    assert.deepEqual(fieldsOf(schemas['Address']), ['street', 'city', 'taxId']);
    assert.deepEqual(routeOf(document, '/shipping/addresses').body, {
      $ref: '#/components/schemas/Address',
    });
    assert.doesNotMatch(JSON.stringify(document), /floor/);
  });

  test('[nvl-t265] NestJS warns once when the document is first built, not at start, names no file, and serves the document all the same', async () => {
    const fresh = await apps.start('nest', 'main');
    try {
      assert.match(
        await fresh.outputMatching(/successfully started/),
        /Nest application successfully started/,
      );
      assert.doesNotMatch(fresh.output, DUPLICATE_WARNING);

      await documentOf(fresh, '/docs-json');
      const output = await fresh.outputMatching(DUPLICATE_WARNING);
      assert.match(
        output,
        /WARN Duplicate DTO detected: "Address" is defined multiple times with different schemas\.\nConsider using unique class names or applying @ApiExtraModels\(\) decorator with custom schema names\.\nNote: This will throw an error in the next major version\./,
      );
      assert.doesNotMatch(output, /address\.dto|dist\/|src\//);

      // Asked again, the document is the same and the warning is not repeated.
      await documentOf(fresh, '/docs-json');
      await fresh.outputMatching(/(Duplicate DTO detected[\s\S]*){2}/, 300);
      assert.equal(fresh.output.split('Duplicate DTO detected').length - 1, 1);
      assert.equal(fresh.isRunning, true);
    } finally {
      await fresh.stop();
    }
  });

  test('[nvl-t266] the NestJS routes check their own class, so the body the document describes for billing is refused', async () => {
    const asDocumented = await nest.send({
      method: 'POST',
      path: '/billing/addresses',
      body: SHIPPING,
    });
    assert.equal(asDocumented.status, 400);
    assert.deepEqual(at(asDocumented.body, 'message'), [
      'taxId should not be empty',
      'taxId must be a string',
    ]);

    const real = await nest.send({ method: 'POST', path: '/billing/addresses', body: BILLING });
    assert.equal(real.status, 201);
    assert.deepEqual(real.body, BILLING);
    const shipping = await nest.send({
      method: 'POST',
      path: '/shipping/addresses',
      body: SHIPPING,
    });
    assert.deepEqual([shipping.status, shipping.body], [201, SHIPPING]);
  });

  test('[nvl-t267] NestJS with @ApiSchema({ name }) on each class: two schemas, each route points to its own, no warning', async () => {
    const document = await documentOf(named, '/docs-json');
    const schemas = schemasOf(document);
    assert.deepEqual(Object.keys(schemas), ['BillingAddress', 'ShippingAddress']);
    assert.deepEqual(fieldsOf(schemas['BillingAddress']), ['street', 'city', 'taxId']);
    assert.deepEqual(fieldsOf(schemas['ShippingAddress']), ['street', 'city', 'floor']);

    const billing = { $ref: '#/components/schemas/BillingAddress' };
    const shipping = { $ref: '#/components/schemas/ShippingAddress' };
    assert.deepEqual(routeOf(document, '/billing/addresses'), { body: billing, answer: billing });
    assert.deepEqual(routeOf(document, '/shipping/addresses'), {
      body: shipping,
      answer: shipping,
    });
    assert.doesNotMatch(named.output, DUPLICATE_WARNING);
  });

  test('[nvl-t268] the Leyyo routes agree with their document: billing takes taxId and refuses the shipping shape', async () => {
    const real = await leyyo.send({ method: 'POST', path: '/billing/addresses', body: BILLING });
    assert.deepEqual([real.status, real.body], [201, BILLING]);

    const wrong = await leyyo.send({ method: 'POST', path: '/billing/addresses', body: SHIPPING });
    assert.equal(wrong.status, 422);
    assert.equal(at(wrong.body, 'name'), 'leyyo.core.ValidationError');

    const shipping = await leyyo.send({
      method: 'POST',
      path: '/shipping/addresses',
      body: SHIPPING,
    });
    assert.deepEqual([shipping.status, shipping.body], [201, SHIPPING]);
  });

  test('[nvl-t269] a client generated from the Leyyo document sends taxId to billing and floor to shipping', async () => {
    const types = await typesOf(await documentOf(leyyo, '/infra/openapi.json'));
    assert.equal(
      typeOf(types, 'BillingControllerKeepData'),
      "export type BillingControllerKeepData = { body: VeloShopBillingAddress; path?: never; query?: never; url: '/billing/addresses'; };",
    );
    assert.equal(
      typeOf(types, 'ShippingControllerKeepData'),
      "export type ShippingControllerKeepData = { body: VeloShopShippingAddress; path?: never; query?: never; url: '/shipping/addresses'; };",
    );
    assert.equal(
      typeOf(types, 'VeloShopBillingAddress'),
      'export type VeloShopBillingAddress = { street: string; city: string; taxId: string; };',
    );
    assert.equal(
      typeOf(types, 'VeloShopShippingAddress'),
      'export type VeloShopShippingAddress = { street: string; city: string; floor: number; };',
    );
    assert.match(
      typeOf(types, 'BillingControllerKeepResponses'),
      /201: VeloShopBillingAddress; \};$/,
    );
    assert.match(
      typeOf(types, 'ShippingControllerKeepResponses'),
      /201: VeloShopShippingAddress; \};$/,
    );
  });

  test('[nvl-t270] a client generated from the NestJS document gets the shipping shape for the billing route: no taxId anywhere', async () => {
    const types = await typesOf(await documentOf(nest, '/docs-json'));
    assert.equal(
      typeOf(types, 'Address'),
      'export type Address = { street: string; city: string; floor: number; };',
    );
    assert.equal(
      typeOf(types, 'BillingControllerKeepData'),
      "export type BillingControllerKeepData = { body: Address; path?: never; query?: never; url: '/billing/addresses'; };",
    );
    assert.equal(
      typeOf(types, 'BillingControllerKeepResponses'),
      'export type BillingControllerKeepResponses = { 201: Address; };',
    );
    assert.doesNotMatch(types, /taxId/);
  });

  test('[nvl-t271] a client generated from the NestJS document with @ApiSchema gets taxId for billing', async () => {
    const types = await typesOf(await documentOf(named, '/docs-json'));
    assert.equal(
      typeOf(types, 'BillingAddress'),
      'export type BillingAddress = { street: string; city: string; taxId: string; };',
    );
    assert.equal(
      typeOf(types, 'BillingControllerKeepData'),
      "export type BillingControllerKeepData = { body: BillingAddress; path?: never; query?: never; url: '/billing/addresses'; };",
    );
    assert.equal(
      typeOf(types, 'ShippingControllerKeepData'),
      "export type ShippingControllerKeepData = { body: ShippingAddress; path?: never; query?: never; url: '/shipping/addresses'; };",
    );
  });
});

describe('two Address classes Leyyo cannot tell apart', () => {
  test('[nvl-t272] without @Fqn the application starts and its routes work; the OpenAPI document is refused when it is asked for', async () => {
    const unnamed = await apps.start('leyyo', 'unnamed.main', LEYYO_ENV);
    try {
      assert.match(await unnamed.outputMatching(/application started/), /application started/);
      assert.doesNotMatch(unnamed.output, /name-clash|fqn\.missing/);

      const billing = await unnamed.send({
        method: 'POST',
        path: '/billing/addresses',
        body: BILLING,
      });
      assert.deepEqual([billing.status, billing.body], [201, BILLING]);
      const shipping = await unnamed.send({
        method: 'POST',
        path: '/shipping/addresses',
        body: SHIPPING,
      });
      assert.deepEqual([shipping.status, shipping.body], [201, SHIPPING]);
      // Serving the routes names no class: neither the warning nor the clash so far.
      assert.doesNotMatch(unnamed.output, /name-clash|fqn\.missing/);

      const reply = await unnamed.send({ method: 'GET', path: '/infra/openapi.json' });
      assert.equal(reply.status, 500);
      assert.equal(at(reply.body, 'name'), 'leyyo.core.InternalError');
      assert.equal(at(reply.body, 'message'), 'Internal error');

      const output = await unnamed.outputMatching(/name-clash/);
      assert.match(output, /"code":"leyyo\.core\.fqn\.missing"/);
      assert.match(output, /"code":"leyyo\.core\.contract\.name-clash"/);
      // Since @leyyo/doc-openapi 2.0.36 the body is a `$ref` too, so the clash is met at the
      // schema name `Address` of the body; before, at the answer, as `Address.Response`. Since
      // 2.0.46 it names the route and the member of each (nvl-1025); before, neither.
      assert.ok(
        output.includes(
          String.raw`"message":"OpenAPI: \"Address\" names two types, Address (a class without an FQN) (at POST /billing/addresses (BillingController.keep)) and Address (a class without an FQN) (at POST /shipping/addresses (ShippingController.keep))"`,
        ),
        output,
      );
      assert.ok(
        output.includes(
          String.raw`"fix":"Give each class an FQN from the namespace of its own project, so their names differ:\n@Fqn(FQN)\nclass ...\nor rename one of them;`,
        ),
        output,
      );
      assert.ok(
        output.includes(
          '"message":"Address reaches a contract (an API document, a schema or the wire) without an FQN, so it is named Address there"',
        ),
        output,
      );

      // Asked again, refused again: the clash is not remembered as a document.
      const again = await unnamed.send({ method: 'GET', path: '/infra/openapi.json' });
      assert.equal(again.status, 500);
      assert.equal(unnamed.isRunning, true);
    } finally {
      await unnamed.stop();
    }
  });

  test('[nvl-t1139] without @Fqn on a developer machine (NODE_ENV=development): the 500 of the document carries its chain, so the developer reads the clash in the answer too', async () => {
    const unnamed = await apps.start('leyyo', 'unnamed.main', {
      ...LEYYO_ENV,
      NODE_ENV: 'development',
    });
    try {
      const reply = await unnamed.send({ method: 'GET', path: '/infra/openapi.json' });
      assert.equal(reply.status, 500);
      assert.equal(at(reply.body, 'name'), 'leyyo.core.InternalError');
      // Since @leyyo/core 2.0.305 a hidden error carries its chain in development (nvl-1020).
      assert.deepEqual(at(reply.body, 'chain'), [
        {
          name: 'leyyo.core.DeveloperError',
          message:
            'OpenAPI: "Address" names two types, Address (a class without an FQN) (at POST /billing/addresses (BillingController.keep)) and Address (a class without an FQN) (at POST /shipping/addresses (ShippingController.keep))',
        },
      ]);
    } finally {
      await unnamed.stop();
    }
  });

  test(
    '[nvl-t1144] without @Fqn, leyyo extract warns at build of the two Address classes and names both files (since @leyyo/cli-manifest 2.0.123)',
    () => {
      // The warnings of leyyo extract go to stderr.
      const run = spawnSync('npx', ['leyyo', 'extract'], {
        cwd: fileURLToPath(new URL('../../leyyo', import.meta.url)),
        env: { ...process.env, NO_COLOR: '1' },
        encoding: 'utf8',
      });
      assert.equal(run.status, 0);
      const output = run.stderr;
      const warnings = output.split('\n').filter((l) => l.includes('has no FQN, and neither'));
      assert.equal(warnings.length, 2);
      assert.match(
        warnings[0] ?? '',
        /Address has no FQN, and neither has the Address of src\/unnamed\/shipping\/address\.ts: a document that reaches both is refused \(leyyo\.core\.contract\.name-clash\); give each @Fqn\(FQN\), or rename one .*file=src\/unnamed\/billing\/address\.ts:4/,
      );
      assert.match(warnings[1] ?? '', /file=src\/unnamed\/shipping\/address\.ts:4/);
    },
    EXTRACT_TIMEOUT_MS,
  );

  test('[nvl-t273] without @Fqn the AsyncAPI document is refused too, and its message names the two fields', async () => {
    const unnamed = await apps.start('leyyo', 'unnamed.main', LEYYO_ENV);
    try {
      const reply = await unnamed.send({ method: 'GET', path: '/infra/asyncapi.json' });
      assert.equal(reply.status, 500);
      assert.equal(at(reply.body, 'name'), 'leyyo.core.InternalError');

      const output = await unnamed.outputMatching(/name-clash/);
      assert.ok(
        output.includes(
          String.raw`"message":"AsyncAPI: \"Address\" names two types, Address (a class without an FQN) (at InvoiceIssued.address) and Address (a class without an FQN) (at ParcelSent.address)"`,
        ),
        output,
      );
    } finally {
      await unnamed.stop();
    }
  });

  test('[nvl-t274] with the same FQN on both classes the Leyyo process ends while it loads the second one', async () => {
    const exit = await apps.exit('leyyo', 'same-fqn.main');
    assert.notEqual(exit.code, 0);
    assert.match(exit.output, /DeveloperError: FQN "velo\.shop\.Address" is already used/);
    assert.match(exit.output, /'\$code': 'leyyo\.core\.fqn\.duplicated'/);
    assert.match(exit.output, /where: 'src\/same-fqn\/shipping\/address\.ts:6'/);
    // The class that has the FQN already is not named.
    assert.doesNotMatch(exit.output, /billing\/address/);
    assert.doesNotMatch(exit.output, /application started|name-clash/);
  });
});

describe('the AsyncAPI document of the two events', () => {
  let leyyo: ShopApp;
  let nest: ShopApp;

  beforeAll(async () => {
    [leyyo, nest] = await Promise.all([
      apps.start('leyyo', 'main', LEYYO_ENV),
      apps.start('nest', 'main'),
    ]);
  });

  afterAll(async () => {
    await Promise.all([leyyo, nest].map((a) => a.stop()));
  });

  test('[nvl-t275] Leyyo writes both events, each payload with the Address of its own folder, and dials no broker', async () => {
    const document = await documentOf(leyyo, '/infra/asyncapi.json');
    assert.equal(at(document, 'asyncapi'), '3.0.0');
    assert.deepEqual(Object.keys(at(document, 'channels') as Json), [
      'shop.invoice-issued',
      'shop.parcel-sent',
    ]);
    assert.deepEqual(at(document, 'components', 'messages', 'shop.invoice-issued', 'payload'), {
      $ref: '#/components/schemas/velo.shop.InvoiceIssued',
    });
    assert.deepEqual(at(document, 'components', 'messages', 'shop.parcel-sent', 'payload'), {
      $ref: '#/components/schemas/velo.shop.ParcelSent',
    });

    const schemas = schemasOf(document);
    assert.deepEqual(Object.keys(schemas), [
      'velo.shop.billing.Address',
      'velo.shop.InvoiceIssued',
      'velo.shop.shipping.Address',
      'velo.shop.ParcelSent',
    ]);
    assert.deepEqual(at(schemas['velo.shop.InvoiceIssued'], 'properties', 'address'), {
      $ref: '#/components/schemas/velo.shop.billing.Address',
    });
    assert.deepEqual(at(schemas['velo.shop.ParcelSent'], 'properties', 'address'), {
      $ref: '#/components/schemas/velo.shop.shipping.Address',
    });
    assert.deepEqual(fieldsOf(schemas['velo.shop.billing.Address']), ['street', 'city', 'taxId']);
    assert.deepEqual(fieldsOf(schemas['velo.shop.shipping.Address']), ['street', 'city', 'floor']);

    assert.match(leyyo.output, /"message":"connection left for its first use"/);
    assert.doesNotMatch(leyyo.output, /"level":"error"/);
  });

  test('[nvl-t276] NestJS has no document for the events: the OpenAPI document holds the two routes and nothing of the handlers', async () => {
    const document = await documentOf(nest, '/docs-json');
    assert.deepEqual(Object.keys(at(document, 'paths') as Json), [
      '/billing/addresses',
      '/shipping/addresses',
    ]);
    assert.doesNotMatch(
      JSON.stringify(document),
      /invoice-issued|parcel-sent|InvoiceIssued|ParcelSent/,
    );
    for (const path of ['/asyncapi', '/asyncapi-json', '/docs/asyncapi']) {
      assert.equal((await nest.send({ method: 'GET', path })).status, 404, path);
    }
  });
});
