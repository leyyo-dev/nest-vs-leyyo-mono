// What the editor underlines before anything is built: a decorator on the wrong target, and a
// dependency whose type does not fit its key. `workspaces/mistakes` (nvl-t107) and
// `workspaces/decorators` (nvl-t171) measured the build and the run of the first.
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { errorsAfter, serverOf, TEST_TIMEOUT_MS } from './servers.ts';
import type { TsServer } from './ts-server.ts';

const CLASS =
  'TS1238: Unable to resolve signature of class decorator when called as an expression.';
const METHOD =
  'TS1241: Unable to resolve signature of method decorator when called as an expression.';
const PROPERTY =
  'TS1240: Unable to resolve signature of property decorator when called as an expression.';

describe('diagnostics', { timeout: TEST_TIMEOUT_MS }, () => {
  let nest: TsServer;
  let leyyo: TsServer;

  beforeAll(async () => {
    [nest, leyyo] = await Promise.all([serverOf('nest'), serverOf('leyyo')]);
  }, TEST_TIMEOUT_MS);

  afterAll(async () => {
    await Promise.all([nest.stop(), leyyo.stop()]);
  });

  test('[nvl-t539] a decorator of the framework on the wrong target: NestJS underlines five of six, Leyyo seven of seven (five before core 2.0.313: all but @Post on the class and @Controller on a method)', async () => {
    const nestController = 'src/bikes.controller.ts';
    const nestRoute = "  @Post(':bikeId/reservations')";
    const first = (errors: string[]): string | undefined => errors[0];
    // A route decorator and a parameter decorator on the class.
    assert.equal(
      first(
        await errorsAfter(
          nest,
          nestController,
          "@Controller('bikes')",
          "@Post()\n@Controller('bikes')",
        ),
      ),
      CLASS,
    );
    assert.equal(
      first(
        await errorsAfter(
          nest,
          nestController,
          "@Controller('bikes')",
          "@Body()\n@Controller('bikes')",
        ),
      ),
      CLASS,
    );
    // Class decorators and a parameter decorator on a method.
    assert.equal(
      first(await errorsAfter(nest, nestController, nestRoute, `  @Controller()\n${nestRoute}`)),
      METHOD,
    );
    assert.equal(
      first(
        await errorsAfter(
          nest,
          'src/bikes.service.ts',
          '  reserve(bikeId',
          '  @Injectable()\n  reserve(bikeId',
        ),
      ),
      METHOD,
    );
    assert.equal(
      first(await errorsAfter(nest, nestController, nestRoute, `  @Param('bikeId')\n${nestRoute}`)),
      METHOD,
    );
    // A property decorator of class-validator on a method: typed for both, nothing is underlined.
    assert.deepEqual(
      await errorsAfter(
        nest,
        'src/extra.dto.ts',
        '  name: string;',
        '  name: string;\n\n  @IsInt()\n  total(): number {\n    return this.priceCents;\n  }',
      ),
      [],
    );

    // Since `@leyyo/core` 2.0.295 `@Input`, `@Injectable` and `@Field` are typed by their target
    // (a method, a class, a field); since core 2.0.313, `@leyyo/common-http` 2.0.99 and
    // `@leyyo/server` 2.0.167 `@Post` and `@Controller` too (a method, a class).
    const leyyoController = 'src/bikes.controller.ts';
    const leyyoRoute = "  @Post('/:bikeId/reservations')";
    assert.deepEqual(
      await errorsAfter(leyyo, leyyoController, '@Controller({', '@Post()\n@Controller({'),
      [CLASS],
    );
    assert.deepEqual(
      await errorsAfter(
        leyyo,
        leyyoController,
        '@Controller({',
        '@Input(ReserveBike)\n@Controller({',
      ),
      [CLASS],
    );
    assert.deepEqual(
      await errorsAfter(leyyo, leyyoController, leyyoRoute, `  @Controller()\n${leyyoRoute}`),
      [METHOD],
    );
    assert.deepEqual(
      await errorsAfter(
        leyyo,
        'src/bikes.service.ts',
        '  reserve(order',
        '  @Injectable()\n  reserve(order',
      ),
      [METHOD],
    );
    assert.deepEqual(
      await errorsAfter(
        leyyo,
        'src/extra.ts',
        '  name!: string;',
        "  name!: string;\n\n  @Field('leyyo.core.Integer')\n  total(): number {\n    return this.priceCents;\n  }",
      ),
      [METHOD],
    );
    // @Inject is typed for an accessor: on a method, and on a field without `accessor`.
    assert.equal(
      first(
        await errorsAfter(
          leyyo,
          leyyoController,
          leyyoRoute,
          `  @Inject(BikesService)\n${leyyoRoute}`,
        ),
      ),
      METHOD,
    );
    assert.deepEqual(
      await errorsAfter(leyyo, leyyoController, 'private accessor _bikes', 'private _bikes'),
      [
        PROPERTY,
        "TS1270: Decorator function return type 'ClassAccessorDecoratorResult<BikesController, BikesService>' is not assignable to type 'void | ((this: BikesController, value: BikesService) => BikesService)'.",
      ],
    );
  });

  test('[nvl-t540] a dependency that does not fit its token: nothing is underlined for the string token of NestJS; the typed token of Leyyo underlines the provider and the accessor', async () => {
    // Another class under the token, and another type next to it; `priceOf` is not called here.
    assert.deepEqual(
      await errorsAfter(
        nest,
        'src/app.module.ts',
        'useClass: StaticPriceList',
        'useClass: BikesController',
      ),
      [],
    );
    assert.deepEqual(
      await errorsAfter(
        nest,
        'src/bikes.service.ts',
        "@Inject('PRICE_LIST') private readonly prices: PriceList",
        "@Inject('PRICE_LIST') private readonly prices: { priceOf(bikeId: string): number; vatOf(bikeId: string): number }",
      ),
      [],
    );

    assert.deepEqual(
      await errorsAfter(leyyo, 'src/main.ts', 'useClass: StaticPriceList', 'useClass: Date'),
      [
        "TS2322: Type 'DateConstructor' is not assignable to type 'ConcreteType<PriceList> | LazyRef<ConcreteType<PriceList>>'.",
      ],
    );
    assert.deepEqual(
      await errorsAfter(
        leyyo,
        'src/main.ts',
        'container.provide<PriceList>(PRICE_LIST, { useClass: StaticPriceList })',
        'container.provide(PRICE_LIST, { useClass: Date })',
      ),
      [
        "TS2322: Type 'DateConstructor' is not assignable to type 'ConcreteType<PriceList> | LazyRef<ConcreteType<PriceList>>'.",
      ],
    );
    assert.deepEqual(
      await errorsAfter(
        leyyo,
        'src/bikes.service.ts',
        'private accessor _prices!: PriceList',
        'private accessor _prices!: { priceOf(bikeId: string): number; vatOf(bikeId: string): number }',
      ),
      [
        "TS1270: Decorator function return type 'ClassAccessorDecoratorResult<BikesService, PriceList>' is not assignable to type 'void | ClassAccessorDecoratorResult<BikesService, { priceOf(bikeId: string): number; vatOf(bikeId: string): number; }>'.",
      ],
    );
  });
});
