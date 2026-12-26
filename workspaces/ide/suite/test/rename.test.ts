// Rename symbol: what tsserver changes, and what the application does once the change is built
// and started. Every rename is written to a copy of the application (`.run-*`), built with the
// application's compiler settings and started from its own `dist/`.
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import type {
  ShopApp,
  ShopExit,
  ShopReply,
  ShopRequest,
} from '@leyyo/nest-vs-leyyo-shared/testing';
import { AppCopy } from './copies.ts';
import { errorsAfter, serverOf, TEST_TIMEOUT_MS } from './servers.ts';
import { TsServer, type RenameEdit } from './ts-server.ts';

/** A reservation of two bikes with a lock; `quantity` is the name of the field of the amount. */
const reservation = (quantity = 'quantity'): ShopRequest => ({
  method: 'POST',
  path: '/bikes/b-1/reservations',
  body: { customerId: 'c-1', [quantity]: 2, extras: [{ name: 'lock', priceCents: 1000 }] },
});

const ANSWER = {
  bikeId: 'b-1',
  customerId: 'c-1',
  quantity: 2,
  totalCents: 261_800,
  currency: 'EUR',
};

/** What the Leyyo application needs to serve its OpenAPI document outside a developer machine. */
const LEYYO_ENV = { API_DOC_IS_SERVED: 'true' };

/** The route of the reservation in the OpenAPI document of Leyyo. */
const LEYYO_ROUTE = '/bikes/{bikeId}/reservations';

/** Where each side serves its OpenAPI document. */
const DOCUMENT = { nest: '/docs-json', leyyo: '/infra/openapi.json' } as const;

/** What the suite reads of an OpenAPI document. */
interface ApiDocument {
  readonly components: {
    readonly schemas: Record<string, { properties?: Record<string, unknown> }>;
  };
  readonly paths: Record<
    string,
    {
      readonly post: {
        readonly requestBody: {
          readonly content: {
            readonly 'application/json': {
              readonly schema: { readonly properties?: Record<string, { items?: unknown }> };
            };
          };
        };
      };
    }
  >;
}

/** The OpenAPI document an application serves. */
const documentOf = async (app: ShopApp, framework: 'nest' | 'leyyo'): Promise<ApiDocument> => {
  const reply = await app.send({ method: 'GET', path: DOCUMENT[framework] });
  assert.equal(reply.status, 200, JSON.stringify(reply.body));
  return reply.body as ApiDocument;
};

/** The files a rename changes, with how many places in each. */
const placesOf = (edits: readonly RenameEdit[]): Record<string, number> => {
  const places: Record<string, number> = {};
  for (const e of edits) {
    const file = e.file.replace('src/', '');
    places[file] = (places[file] ?? 0) + 1;
  }
  return places;
};

/** Builds a copy, starts it and hands it to `use`; stops and removes it afterwards. */
const started = async <T>(
  copy: AppCopy,
  env: Readonly<Record<string, string>>,
  use: (app: ShopApp) => Promise<T>,
): Promise<T> => {
  try {
    const build = await copy.build();
    assert.equal(build.code, 0, build.output);
    const app = await copy.apps.start(copy.framework, 'main', env);
    try {
      return await use(app);
    } finally {
      await app.stop();
    }
  } finally {
    copy.remove();
  }
};

/** Builds a copy and runs it until it stops on its own; removes it afterwards. */
const refusedStart = async (copy: AppCopy): Promise<ShopExit> => {
  try {
    const build = await copy.build();
    assert.equal(build.code, 0, build.output);
    return await copy.apps.exit(copy.framework, 'main');
  } finally {
    copy.remove();
  }
};

/**
 * What Leyyo says when it refuses to start because `ReserveBike.extras` names `velo.shop.Extra`
 * and no loaded module defines it: the error of the start, asserted whole. `near` are the
 * registered names the error offers (since `@leyyo/core` 2.0.195); none by default.
 */
const assertUnknownExtra = (exit: ShopExit, near: readonly string[] = []): void => {
  assert.equal(exit.code, 1, exit.output);
  assert.doesNotMatch(exit.output, /"message":"application started"/);
  const failed = exit.output
    .split('\n')
    .filter((line) => line.includes('"message":"application start failed"'));
  assert.equal(failed.length, 1, exit.output);
  const error = (
    JSON.parse(failed[0] ?? '{}') as {
      error: { name: string; code: string; message: string; params: Record<string, unknown> };
    }
  ).error;
  assert.equal(error.name, 'leyyo.core.DeveloperError');
  assert.equal(error.code, 'leyyo.core.handler.unknown-type');
  assert.equal(
    error.message,
    'BikesController.reserve names a type no loaded module defines: "velo.shop.Extra" in the field ReserveBike.extras',
  );
  assert.deepEqual(
    {
      handler: error.params['handler'],
      part: error.params['part'],
      field: error.params['field'],
      type: error.params['type'],
      near: error.params['near'],
    },
    {
      handler: 'BikesController.reserve',
      part: 'input',
      field: 'ReserveBike.extras',
      type: 'velo.shop.Extra',
      near: near.length === 0 ? undefined : near,
    },
  );
  assert.deepEqual(
    Object.keys(error.params).sort(),
    [
      'cause',
      'field',
      'fix',
      'handler',
      'hint',
      'part',
      'type',
      ...(near.length === 0 ? [] : ['near']),
    ].sort(),
  );
  assert.equal(
    error.params['fix'],
    `Import the module that defines velo.shop.Extra as a value (import { X } from '...', not import type) where BikesController.reserve is defined, or correct the FQN in the field ReserveBike.extras to the one the type has now (a renamed class or namespace); when the name comes from types.json, run leyyo gen again.${near.length === 0 ? '' : ` Near names registered now: ${near.join(', ')}.`}`,
  );
};

describe('rename', { timeout: TEST_TIMEOUT_MS }, () => {
  let nest: TsServer;
  let leyyo: TsServer;

  beforeAll(async () => {
    [nest, leyyo] = await Promise.all([serverOf('nest'), serverOf('leyyo')]);
  }, TEST_TIMEOUT_MS);

  afterAll(async () => {
    await Promise.all([nest.stop(), leyyo.stop()]);
  });

  test('[nvl-t529] a method of the service: its definition and its call follow on both, and both applications answer as before', async () => {
    const [nestPlan, leyyoPlan] = await Promise.all([
      nest.rename(nest.place('src/bikes.service.ts', 'reserve(bikeId', 'reserve')),
      leyyo.rename(leyyo.place('src/bikes.service.ts', 'reserve(order', 'reserve')),
    ]);
    assert.deepEqual(placesOf(nestPlan.edits), { 'bikes.service.ts': 1, 'bikes.controller.ts': 1 });
    assert.deepEqual(placesOf(leyyoPlan.edits), {
      'bikes.service.ts': 1,
      'bikes.controller.ts': 1,
    });

    const nestCopy = new AppCopy('nest', 'method');
    nestCopy.apply(nestPlan, 'hold');
    const leyyoCopy = new AppCopy('leyyo', 'method');
    leyyoCopy.apply(leyyoPlan, 'hold');
    assert.match(
      nestCopy.text('src/bikes.controller.ts'),
      /this\.bikesService\.hold\(bikeId, order\)/,
    );
    assert.match(leyyoCopy.text('src/bikes.controller.ts'), /this\._bikes\.hold\(order\)/);
    const [nestReply, leyyoReply] = await Promise.all([
      started(nestCopy, {}, (app) => app.send(reservation())),
      started(leyyoCopy, LEYYO_ENV, (app) => app.send(reservation())),
    ]);
    assert.deepEqual(nestReply, { status: 201, body: ANSWER });
    assert.deepEqual(leyyoReply, { status: 201, body: ANSWER });
  });

  test('[nvl-t530] a field of the input DTO: every use in the code follows on both, and so does the name on the wire: the old body is refused and the OpenAPI document changes, with no warning at the build', async () => {
    const [nestPlan, leyyoPlan] = await Promise.all([
      nest.rename(nest.place('src/reserve-bike.dto.ts', 'quantity: number', 'quantity')),
      leyyo.rename(leyyo.place('src/reserve-bike.ts', 'quantity!: number', 'quantity')),
    ]);
    assert.deepEqual(placesOf(nestPlan.edits), { 'reserve-bike.dto.ts': 1, 'bikes.service.ts': 2 });
    assert.deepEqual(placesOf(leyyoPlan.edits), { 'reserve-bike.ts': 1, 'bikes.service.ts': 2 });

    const nestCopy = new AppCopy('nest', 'field');
    nestCopy.apply(nestPlan, 'count');
    const leyyoCopy = new AppCopy('leyyo', 'field');
    leyyoCopy.apply(leyyoPlan, 'count');
    const both = async (
      copy: AppCopy,
    ): Promise<{ old: ShopReply; renamed: ShopReply; document: ApiDocument }> =>
      started(copy, copy.framework === 'leyyo' ? LEYYO_ENV : {}, async (app) => ({
        old: await app.send(reservation()),
        renamed: await app.send(reservation('count')),
        document: await documentOf(app, copy.framework),
      }));
    const [nestRun, leyyoRun] = await Promise.all([both(nestCopy), both(leyyoCopy)]);

    assert.equal(nestRun.old.status, 400);
    assert.deepEqual((nestRun.old.body as { message: string[] }).message, [
      'count must be an integer number',
    ]);
    assert.deepEqual(nestRun.renamed, { status: 201, body: ANSWER });
    assert.deepEqual(
      Object.keys(nestRun.document.components.schemas['ReserveBikeDto']?.properties ?? {}),
      ['customerId', 'count', 'extras'],
    );

    assert.equal(leyyoRun.old.status, 422);
    assert.deepEqual(
      (leyyoRun.old.body as { items: { message: string }[] }).items.map((i) => i.message),
      ['Expected leyyo.core.Integer at $.count, got undefined'],
    );
    assert.deepEqual(leyyoRun.renamed, { status: 201, body: ANSWER });
    // The body of the route is written into the route: `bikeId` is its path parameter.
    assert.deepEqual(
      Object.keys(
        leyyoRun.document.paths[LEYYO_ROUTE]?.post.requestBody.content['application/json'].schema
          .properties ?? {},
      ),
      ['customerId', 'count', 'extras'],
    );
  });

  test("[nvl-t531] the class of a DTO inside another: on NestJS every use follows and the schema of the OpenAPI document takes the new name; on Leyyo the FQN follows the class, @Field('velo.shop.Extra[]') does not: the build passes and the start is refused with leyyo.core.handler.unknown-type, which names the handler, the field and the stale FQN, and the new FQN only when the new name keeps the word (BikeExtra is named, AddOn is not); with the plugin of cli-ts the string follows and it answers as before (until the start resolved the type names of its handlers, common-1746, it started and answered the first request with a 500)", async () => {
    const [nestPlan, leyyoPlan] = await Promise.all([
      nest.rename(nest.place('src/extra.dto.ts', 'class ExtraDto', 'ExtraDto')),
      leyyo.rename(leyyo.place('src/extra.ts', 'class Extra', 'Extra')),
    ]);
    assert.deepEqual(placesOf(nestPlan.edits), { 'extra.dto.ts': 1, 'reserve-bike.dto.ts': 4 });
    assert.deepEqual(placesOf(leyyoPlan.edits), { 'extra.ts': 1, 'reserve-bike.ts': 2 });

    const nestCopy = new AppCopy('nest', 'class');
    nestCopy.apply(nestPlan, 'AddOnDto');
    const leyyoCopy = new AppCopy('leyyo', 'class');
    leyyoCopy.apply(leyyoPlan, 'AddOn');
    assert.match(
      leyyoCopy.text('src/reserve-bike.ts'),
      /@Field\('velo\.shop\.Extra\[\]'\)\n {2}extras!: AddOn\[\];/,
    );

    const nestRun = await started(nestCopy, {}, async (app) => ({
      reply: await app.send(reservation()),
      schemas: Object.keys((await documentOf(app, 'nest')).components.schemas),
    }));
    assert.deepEqual(nestRun.reply, { status: 201, body: ANSWER });
    assert.deepEqual(nestRun.schemas, ['AddOnDto', 'ReserveBikeDto', 'ReservationDto']);

    // tsc and `leyyo-build manifest` pass (asserted in `refusedStart`); the start resolves the type
    // names of every mounted handler and stops, so no request is served and no document either.
    const leyyoExit = await refusedStart(leyyoCopy);
    assertUnknownExtra(leyyoExit);
    // The error names the old FQN only: `AddOn` shares no word with `Extra`, so nothing says
    // the class is `AddOn` now (no `near` in the params, no near name in the fix).
    assert.doesNotMatch(leyyoExit.output, /AddOn|Near names|"near"/);

    // A new name that keeps the word is offered, since `@leyyo/core` 2.0.195: `near` and the end
    // of the fix name the FQN the class has now.
    const keptCopy = new AppCopy('leyyo', 'class-kept');
    keptCopy.apply(leyyoPlan, 'BikeExtra');
    assert.match(
      keptCopy.text('src/reserve-bike.ts'),
      /@Field\('velo\.shop\.Extra\[\]'\)\n {2}extras!: BikeExtra\[\];/,
    );
    assertUnknownExtra(await refusedStart(keptCopy), ['velo.shop.BikeExtra']);

    // With its tsserver plugin (@leyyo/cli-ts 2.0.49, nvl-1039) the rename renames the class name
    // in the string too, and the application answers as before, as NestJS's.
    const pluginCopy = new AppCopy('leyyo', 'class-plugin', ['@leyyo/cli-ts']);
    const plugin = new TsServer(pluginCopy.folder);
    try {
      await plugin.open('src/main.ts');
      const pluginPlan = await plugin.rename(plugin.place('src/extra.ts', 'class Extra', 'Extra'));
      assert.deepEqual(placesOf(pluginPlan.edits), { 'extra.ts': 1, 'reserve-bike.ts': 3 });
      pluginCopy.apply(pluginPlan, 'AddOn');
      assert.match(
        pluginCopy.text('src/reserve-bike.ts'),
        /@Field\('velo\.shop\.AddOn\[\]'\)\n {2}extras!: AddOn\[\];/,
      );
    } finally {
      await plugin.stop();
    }
    try {
      const pluginRun = await started(pluginCopy, {}, (app) => app.send(reservation()));
      assert.deepEqual(pluginRun, { status: 201, body: ANSWER });
    } finally {
      pluginCopy.remove();
    }
  });

  test("[nvl-t532] a field of the config: on NestJS the string key 'shop.currency' does not follow and the currency of the answer is empty, with no log; on Leyyo every use follows and the key of the environment moves to SHOP_CURRENCY_CODE, with a warning at the start", async () => {
    const [nestPlan, leyyoPlan] = await Promise.all([
      nest.rename(nest.place('src/shop.config.ts', 'currency:', 'currency')),
      leyyo.rename(leyyo.place('src/shop.config.ts', "currency = 'EUR'", 'currency')),
    ]);
    assert.deepEqual(placesOf(nestPlan.edits), { 'shop.config.ts': 1 });
    assert.deepEqual(placesOf(leyyoPlan.edits), { 'shop.config.ts': 1, 'bikes.service.ts': 1 });

    const env = { SHOP_CURRENCY: 'TRY' };
    // Before the rename both read SHOP_CURRENCY.
    const before = await Promise.all([
      started(new AppCopy('nest', 'config-before'), env, (app) => app.send(reservation())),
      started(new AppCopy('leyyo', 'config-before'), env, (app) => app.send(reservation())),
    ]);
    assert.deepEqual(
      before.map((r) => (r.body as { currency: string }).currency),
      ['TRY', 'TRY'],
    );

    const nestCopy = new AppCopy('nest', 'config');
    nestCopy.apply(nestPlan, 'currencyCode');
    const leyyoCopy = new AppCopy('leyyo', 'config');
    leyyoCopy.apply(leyyoPlan, 'currencyCode');
    assert.match(nestCopy.text('src/bikes.service.ts'), /get<string>\('shop\.currency'\)/);
    const [nestRun, leyyoRun] = await Promise.all([
      started(nestCopy, env, async (app) => ({
        reply: await app.send(reservation()),
        output: app.output,
      })),
      started(leyyoCopy, env, async (app) => ({
        reply: await app.send(reservation()),
        output: app.output,
      })),
    ]);
    assert.deepEqual(nestRun.reply, { status: 201, body: { ...ANSWER, currency: '' } });
    assert.doesNotMatch(nestRun.output, /WARN|ERROR|currency/);

    assert.deepEqual(leyyoRun.reply, { status: 201, body: ANSWER });
    assert.match(leyyoRun.output, /"code":"leyyo\.core\.config\.unmatched"/);
    assert.match(leyyoRun.output, /"message":"SHOP_CURRENCY \(env\) matches no config field"/);
  });

  test("[nvl-t533] the path parameter: on NestJS @Param('bikeId') is a string of its own, the renamed parameter of the handler changes nothing; on Leyyo the renamed @Path() field leaves '/:bikeId' behind, a warning at the start and a 500 for the route", async () => {
    const nestString = await nest.rename(
      nest.place('src/bikes.controller.ts', "@Param('bikeId')", 'bikeId'),
    );
    assert.equal(nestString.canRename, false);
    const [nestPlan, leyyoPlan] = await Promise.all([
      nest.rename(nest.place('src/bikes.controller.ts', 'bikeId: string', 'bikeId')),
      leyyo.rename(leyyo.place('src/reserve-bike.ts', 'bikeId!: string', 'bikeId')),
    ]);
    assert.deepEqual(placesOf(nestPlan.edits), { 'bikes.controller.ts': 2 });
    assert.deepEqual(placesOf(leyyoPlan.edits), { 'reserve-bike.ts': 1, 'bikes.service.ts': 2 });

    const nestCopy = new AppCopy('nest', 'path');
    nestCopy.apply(nestPlan, 'bike');
    const leyyoCopy = new AppCopy('leyyo', 'path');
    leyyoCopy.apply(leyyoPlan, 'bike');
    assert.match(nestCopy.text('src/bikes.controller.ts'), /@Param\('bikeId'\) bike: string/);
    assert.match(leyyoCopy.text('src/bikes.controller.ts'), /@Post\('\/:bikeId\/reservations'\)/);
    const [nestReply, leyyoRun] = await Promise.all([
      started(nestCopy, {}, (app) => app.send(reservation())),
      started(leyyoCopy, {}, async (app) => {
        const reply = await app.send(reservation());
        return { reply, output: await app.outputMatching(/leyyo\.http\.unknown-path-param/) };
      }),
    ]);
    assert.deepEqual(nestReply, { status: 201, body: ANSWER });

    assert.equal(leyyoRun.reply.status, 500);
    assert.equal((leyyoRun.reply.body as { name: string }).name, 'leyyo.core.InternalError');
    assert.match(leyyoRun.output, /"level":"warn".*"code":"leyyo\.server\.route\.param\.unknown"/);
    assert.match(
      leyyoRun.output,
      /"message":"BikesController\.reserve reads the path parameter bike, but POST \/bikes\/:bikeId\/reservations has no :bike"/,
    );
    assert.match(leyyoRun.output, /"message":"a closed route was called"/);

    // With its tsserver plugin (@leyyo/cli-ts) the editor says it before the start, at the route,
    // since @leyyo/server 2.0.166 (nvl-1039).
    const pluginCopy = new AppCopy('leyyo', 'path-plugin', ['@leyyo/cli-ts']);
    const plugin = new TsServer(pluginCopy.folder);
    try {
      await plugin.open('src/main.ts');
      const said = await plugin.edited(
        'src/reserve-bike.ts',
        'bikeId!: string',
        'bike!: string',
        () => plugin.diagnostics('src/bikes.controller.ts'),
      );
      assert.deepEqual(said, [
        {
          line: 17,
          code: 97000,
          text: 'BikesController.reserve reads the path parameter bike, but POST /bikes/:bikeId/reservations has no :bike (it has :bikeId): the start closes the route and it answers 500 (leyyo.http.path-param)',
          category: 'error',
          source: 'leyyo',
        },
      ]);
    } finally {
      await plugin.stop();
      pluginCopy.remove();
    }
  });

  test("[nvl-t534] the token: NestJS's 'PRICE_LIST' cannot be renamed, and changed by hand at the provider only it compiles and stops the start; Leyyo's PRICE_LIST follows in its five places and the application answers", async () => {
    const [nestPlan, leyyoPlan] = await Promise.all([
      nest.rename(nest.place('src/bikes.service.ts', "@Inject('PRICE_LIST')", 'PRICE_LIST')),
      leyyo.rename(leyyo.place('src/bikes.service.ts', '@Inject(PRICE_LIST)', 'PRICE_LIST')),
    ]);
    assert.equal(nestPlan.canRename, false);
    assert.equal(nestPlan.message, 'You cannot rename this element.');
    assert.equal(leyyoPlan.canRename, true);
    assert.deepEqual(placesOf(leyyoPlan.edits), {
      'bikes.service.ts': 2,
      'price-list.ts': 1,
      'main.ts': 2,
    });

    const nestCopy = new AppCopy('nest', 'token');
    nestCopy.edit('src/app.module.ts', "provide: 'PRICE_LIST'", "provide: 'PRICES'");
    try {
      const build = await nestCopy.build();
      assert.equal(build.code, 0, build.output);
      const stopped = await nestCopy.apps.exit('nest', 'main');
      assert.equal(stopped.code, 1);
      assert.match(
        stopped.output,
        /Nest can't resolve dependencies of the BikesService \(\?, ConfigService\)\. Please make sure that the argument "PRICE_LIST" at index \[0\] is available in the AppModule module\./,
      );
    } finally {
      nestCopy.remove();
    }

    const leyyoCopy = new AppCopy('leyyo', 'token');
    leyyoCopy.apply(leyyoPlan, 'PRICES');
    assert.match(
      leyyoCopy.text('src/price-list.ts'),
      /export const PRICES = token<PriceList>\(FQN\.of\('PriceList'\)\);/,
    );
    const leyyoReply = await started(leyyoCopy, {}, (app) => app.send(reservation()));
    assert.deepEqual(leyyoReply, { status: 201, body: ANSWER });
  });

  // ESLint's `consistent-type-imports` (the repository's config) asks for `import type` when a
  // class is only named as a type; on Leyyo that is the case of a class named by its FQN string.
  test("[nvl-t535] a class imported with `import type` and named in a decorator: on NestJS the editor underlines it (TS1361); on Leyyo @Field('velo.shop.Extra[]') needs no value: nothing is underlined, it builds, and the start is refused with leyyo.core.handler.unknown-type, whose fix says to import the module as a value (until the start resolved the type names of its handlers, common-1746, it started and answered the first request with a 500)", async () => {
    assert.deepEqual(
      await errorsAfter(
        nest,
        'src/reserve-bike.dto.ts',
        "import { ExtraDto } from './extra.dto.ts';",
        "import type { ExtraDto } from './extra.dto.ts';",
      ),
      [
        "TS1361: 'ExtraDto' cannot be used as a value because it was imported using 'import type'.",
        "TS1361: 'ExtraDto' cannot be used as a value because it was imported using 'import type'.",
      ],
    );

    // The application of the topic loads the class with a second import; without it:
    assert.deepEqual(
      await errorsAfter(leyyo, 'src/reserve-bike.ts', "import './extra.ts';\n", ''),
      [],
    );
    const leyyoCopy = new AppCopy('leyyo', 'type-only');
    leyyoCopy.edit('src/reserve-bike.ts', "import './extra.ts';\n", '');
    assertUnknownExtra(await refusedStart(leyyoCopy));

    // With its tsserver plugin (@leyyo/cli-ts) the editor warns of it, since @leyyo/core 2.0.312.
    const pluginCopy = new AppCopy('leyyo', 'type-only-plugin', ['@leyyo/cli-ts']);
    const plugin = new TsServer(pluginCopy.folder);
    try {
      await plugin.open('src/main.ts');
      const said = await plugin.edited('src/reserve-bike.ts', "import './extra.ts';\n", '', () =>
        plugin.diagnostics('src/reserve-bike.ts'),
      );
      assert.deepEqual(said, [
        {
          line: 17,
          code: 97000,
          text: "@Field of ReserveBike.extras: the module ./extra.ts of 'velo.shop.Extra' is imported only with import type, so it never runs and the start refuses the type (leyyo.core.handler.unknown-type); add import './extra.ts'; (leyyo.type.unloaded)",
          category: 'warning',
          source: 'leyyo',
        },
      ]);
    } finally {
      await plugin.stop();
      pluginCopy.remove();
    }
  });
});
