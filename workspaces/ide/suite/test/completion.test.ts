// Completion inside the arguments of decorators, and what the tsserver plugin of Leyyo adds.
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { AppCopy } from './copies.ts';
import { completionsAt, errorsAfter, serverOf, TEST_TIMEOUT_MS } from './servers.ts';
import { TsServer } from './ts-server.ts';

describe('completion', { timeout: TEST_TIMEOUT_MS }, () => {
  let nest: TsServer;
  let leyyo: TsServer;

  beforeAll(async () => {
    [nest, leyyo] = await Promise.all([serverOf('nest'), serverOf('leyyo')]);
  }, TEST_TIMEOUT_MS);

  afterAll(async () => {
    await Promise.all([nest.stop(), leyyo.stop()]);
  });

  test('[nvl-t536] the options object of a decorator: its keys are completed on both', async () => {
    const nestNested = await completionsAt(
      nest,
      'src/reserve-bike.dto.ts',
      '@ValidateNested({ each: true })',
      '@ValidateNested({ | })',
    );
    const nestModule = await completionsAt(
      nest,
      'src/app.module.ts',
      "{ provide: 'PRICE_LIST', useClass: StaticPriceList }",
      "{ provide: 'PRICE_LIST', | }",
    );
    assert.deepEqual([...nestNested].sort(), [
      'always',
      'context',
      'each',
      'groups',
      'message',
      'validateIf',
    ]);
    for (const key of ['useClass', 'useValue', 'useFactory', 'useExisting']) {
      assert.ok(nestModule.includes(key), `${key} in ${nestModule.join(', ')}`);
    }

    const leyyoController = await completionsAt(
      leyyo,
      'src/bikes.controller.ts',
      "@Controller({ path: '/bikes' })",
      '@Controller({ | })',
    );
    const leyyoConfig = await completionsAt(
      leyyo,
      'src/shop.config.ts',
      "@Config(FQN, { prefix: 'SHOP' })",
      '@Config(FQN, { | })',
    );
    const leyyoProvide = await completionsAt(
      leyyo,
      'src/main.ts',
      '{ useClass: StaticPriceList }',
      '{ | }',
    );
    assert.deepEqual([...leyyoController].sort(), [
      'hasOwnSecurity',
      'isCaseInsensitive',
      'isInternal',
      'path',
    ]);
    assert.deepEqual([...leyyoConfig].sort(), [
      'fallback',
      'keyCase',
      'onDemand',
      'path',
      'prefix',
      'switchable',
      'validate',
    ]);
    assert.deepEqual([...leyyoProvide].sort(), [
      'deps',
      'eager',
      'scope',
      'useClass',
      'useFactory',
      'useValue',
    ]);
  });

  test('[nvl-t537] a string in a decorator: nothing is completed and a misspelled one is not underlined, on either side; a class or a token is completed on both', async () => {
    const nestService = 'src/bikes.service.ts';
    assert.deepEqual(
      await completionsAt(nest, nestService, "@Inject('PRICE_LIST')", "@Inject('|')"),
      [],
    );
    assert.deepEqual(
      await completionsAt(nest, 'src/bikes.controller.ts', "@Param('bikeId')", "@Param('|')"),
      [],
    );
    assert.deepEqual(
      await completionsAt(nest, nestService, "get<string>('shop.currency')", "get<string>('|')"),
      [],
    );
    assert.deepEqual(
      await errorsAfter(nest, nestService, "@Inject('PRICE_LIST')", "@Inject('PRICE_LSIT')"),
      [],
    );
    assert.deepEqual(await errorsAfter(nest, nestService, "'shop.currency'", "'shop.curency'"), []);
    assert.deepEqual(
      await errorsAfter(nest, 'src/bikes.controller.ts', "@Param('bikeId')", "@Param('bikId')"),
      [],
    );

    assert.deepEqual(
      await completionsAt(leyyo, 'src/extra.ts', "@Field('leyyo.core.PlainText')", "@Field('|')"),
      [],
    );
    assert.deepEqual(
      await completionsAt(
        leyyo,
        'src/reserve-bike.ts',
        "@Field('velo.shop.Extra[]')",
        "@Field('velo.|')",
      ),
      [],
    );
    assert.deepEqual(
      await completionsAt(
        leyyo,
        'src/bikes.controller.ts',
        "@Post('/:bikeId/reservations')",
        "@Post('|')",
      ),
      [],
    );
    assert.deepEqual(
      await errorsAfter(leyyo, 'src/extra.ts', "'leyyo.core.Integer'", "'leyyo.core.Intger'"),
      [],
    );
    assert.deepEqual(
      await errorsAfter(
        leyyo,
        'src/reserve-bike.ts',
        "'velo.shop.Extra[]'",
        "'velo.shop.Extras[]'",
      ),
      [],
    );
    assert.deepEqual(
      await errorsAfter(
        leyyo,
        'src/bikes.controller.ts',
        "@Post('/:bikeId/reservations')",
        "@Post('/:bikId/reservations')",
      ),
      [],
    );

    // Where the argument is a value, the plain completion of TypeScript lists it.
    const nestClasses = await completionsAt(
      nest,
      'src/app.module.ts',
      'useClass: StaticPriceList',
      'useClass: |',
    );
    const leyyoKeys = await completionsAt(
      leyyo,
      'src/bikes.service.ts',
      '@Inject(PRICE_LIST)',
      '@Inject(|)',
    );
    assert.ok(nestClasses.includes('StaticPriceList'));
    assert.ok(leyyoKeys.includes('PRICE_LIST'));
  });

  // The plugin is set up as the README of @leyyo/cli-ts tells: its name in
  // `compilerOptions.plugins` of the tsconfig; tsserver loads it from node_modules. NestJS
  // documents no tsserver plugin.
  test("[nvl-t538] Leyyo with its tsserver plugin (@leyyo/cli-ts): the prefix of a config section and the FQN of @Fqn('…') are completed and an FQN that leaves the class name is a warning; the type of @Field('…') is completed and a type that is not defined is an error", async () => {
    const copy = new AppCopy('leyyo', 'plugin', ['@leyyo/cli-ts']);
    const plugin = new TsServer(copy.folder);
    try {
      await plugin.open('src/main.ts');
      assert.deepEqual(
        await completionsAt(plugin, 'src/shop.config.ts', "{ prefix: 'SHOP' }", "{ prefix: '|' }"),
        ['SHOP'],
      );
      assert.deepEqual(await completionsAt(plugin, 'src/extra.ts', '@Fqn(FQN)', "@Fqn('|')"), [
        'velo.shop.Extra',
      ]);
      // In `FQN.of('…')` of the token the plugin offers the name of the interface and of the
      // constant (only the constant before `@leyyo/cli-ts` of 2026-12-24).
      assert.deepEqual(
        await completionsAt(plugin, 'src/price-list.ts', "FQN.of('PriceList')", "FQN.of('|')"),
        ['PriceList', 'PRICE_LIST'],
      );
      const warnings = await plugin.edited(
        'src/extra.ts',
        '@Fqn(FQN)',
        "@Fqn(FQN.of('AddOn'))",
        () => plugin.diagnostics('src/extra.ts'),
      );
      assert.deepEqual(warnings, [
        {
          line: 5,
          code: 97000,
          text: "the FQN 'AddOn' does not end with the class name Extra (leyyo.fqn.name)",
          category: 'warning',
          source: 'leyyo',
        },
      ]);

      // Without the plugin the same two places complete nothing and the FQN is not underlined.
      assert.deepEqual(
        await completionsAt(leyyo, 'src/shop.config.ts', "{ prefix: 'SHOP' }", "{ prefix: '|' }"),
        [],
      );
      assert.deepEqual(await completionsAt(leyyo, 'src/extra.ts', '@Fqn(FQN)', "@Fqn('|')"), []);
      assert.deepEqual(
        await errorsAfter(leyyo, 'src/extra.ts', '@Fqn(FQN)', "@Fqn(FQN.of('AddOn'))"),
        [],
      );

      // The type names of the fields are completed too since `@leyyo/cli-ts` of 2026-12-24: the
      // built-in types, the core's and the application's own FQNs.
      const fieldTypes = await completionsAt(
        plugin,
        'src/extra.ts',
        "@Field('leyyo.core.PlainText')",
        "@Field('|')",
      );
      for (const name of ['leyyo.core.PlainText', 'leyyo.core.Integer', 'velo.shop.Extra']) {
        assert.ok(fieldTypes.includes(name), `${name} in ${fieldTypes.join(', ')}`);
      }
      // ... and a type name the core does not define is an error.
      assert.deepEqual(
        await errorsAfter(plugin, 'src/extra.ts', "'leyyo.core.Integer'", "'leyyo.core.Intger'"),
        [
          "TS97000: @Field of Extra.priceCents: the type 'leyyo.core.Intger' is not defined in leyyo.core (leyyo.type.name)",
        ],
      );
      assert.deepEqual(
        await errorsAfter(
          plugin,
          'src/reserve-bike.ts',
          "'velo.shop.Extra[]'",
          "'velo.shop.Extras[]'",
        ),
        [
          "TS97000: @Field of ReserveBike.extras: the type 'velo.shop.Extras' is not defined in velo.shop (leyyo.type.name)",
        ],
      );
    } finally {
      await plugin.stop();
      copy.remove();
    }
  });
});
