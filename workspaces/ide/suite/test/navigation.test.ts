// Go to definition: from a route handler to its service, and through a token.
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { linesOf, serverOf, TEST_TIMEOUT_MS } from './servers.ts';
import type { TsServer } from './ts-server.ts';

describe('navigation', { timeout: TEST_TIMEOUT_MS }, () => {
  let nest: TsServer;
  let leyyo: TsServer;

  beforeAll(async () => {
    [nest, leyyo] = await Promise.all([serverOf('nest'), serverOf('leyyo')]);
  }, TEST_TIMEOUT_MS);

  afterAll(async () => {
    await Promise.all([nest.stop(), leyyo.stop()]);
  });

  test('[nvl-t522] from the handler to the service method asked for by its class: one hop to the implementation on both', async () => {
    const [nestHits, leyyoHits] = await Promise.all([
      nest.definition(
        nest.place('src/bikes.controller.ts', 'this.bikesService.reserve(', 'reserve'),
      ),
      leyyo.definition(leyyo.place('src/bikes.controller.ts', 'this._bikes.reserve(', 'reserve')),
    ]);
    assert.deepEqual(linesOf(nestHits), [
      'bikes.service.ts: reserve(bikeId: string, order: ReserveBikeDto): ReservationDto {',
    ]);
    assert.deepEqual(linesOf(leyyoHits), [
      'bikes.service.ts: reserve(order: ReserveBike): Reservation {',
    ]);
  });

  test('[nvl-t523] a method of the dependency asked for by a token: the interface on both, the class one "go to implementation" later', async () => {
    const nestPlace = nest.place('src/bikes.service.ts', 'this.prices.priceOf(', 'priceOf');
    const leyyoPlace = leyyo.place('src/bikes.service.ts', 'this._prices.priceOf(', 'priceOf');
    const [nestDefinition, nestClass, leyyoDefinition, leyyoClass] = await Promise.all([
      nest.definition(nestPlace),
      nest.implementation(nestPlace),
      leyyo.definition(leyyoPlace),
      leyyo.implementation(leyyoPlace),
    ]);
    assert.deepEqual(linesOf(nestDefinition), ['price-list.ts: priceOf(bikeId: string): number;']);
    assert.deepEqual(linesOf(nestClass), [
      'static-price-list.ts: priceOf(bikeId: string): number {',
    ]);
    assert.deepEqual(linesOf(leyyoDefinition), ['price-list.ts: priceOf(bikeId: string): number;']);
    assert.deepEqual(linesOf(leyyoClass), [
      'static-price-list.ts: priceOf(bikeId: string): number {',
    ]);
  });

  test("[nvl-t524] the token itself: NestJS's 'PRICE_LIST' has no definition and its provider is not among its references; Leyyo's PRICE_LIST leads to its definition and to container.provide", async () => {
    const nestPlace = nest.place('src/bikes.service.ts', "@Inject('PRICE_LIST')", 'PRICE_LIST');
    const leyyoPlace = leyyo.place('src/bikes.service.ts', '@Inject(PRICE_LIST)', 'PRICE_LIST');
    const [nestDefinition, nestReferences, leyyoDefinition, leyyoReferences] = await Promise.all([
      nest.definition(nestPlace),
      nest.references(nestPlace),
      leyyo.definition(leyyoPlace),
      leyyo.references(leyyoPlace),
    ]);
    assert.deepEqual(linesOf(nestDefinition), []);
    // The string is its own only reference; `provide: 'PRICE_LIST'` of app.module.ts is not found.
    assert.deepEqual(linesOf(nestReferences), [
      "bikes.service.ts: @Inject('PRICE_LIST') private readonly prices: PriceList,",
    ]);
    assert.match(nest.text('src/app.module.ts'), /provide: 'PRICE_LIST'/);

    assert.deepEqual(linesOf(leyyoDefinition), [
      "price-list.ts: export const PRICE_LIST = token<PriceList>(FQN.of('PriceList'));",
    ]);
    assert.deepEqual(linesOf(leyyoReferences).sort(), [
      'bikes.service.ts: @Inject(PRICE_LIST)',
      "bikes.service.ts: import { PRICE_LIST, type PriceList } from './price-list.ts';",
      'main.ts: container.provide<PriceList>(PRICE_LIST, { useClass: StaticPriceList });',
      "main.ts: import { PRICE_LIST, type PriceList } from './price-list.ts';",
      "price-list.ts: export const PRICE_LIST = token<PriceList>(FQN.of('PriceList'));",
    ]);
  });

  test('[nvl-t525] from an address to its handler: the route string is no symbol on either side; the name of the handler is', async () => {
    const [nestRoute, leyyoRoute, nestName, leyyoName] = await Promise.all([
      nest.symbols('reservations', 'src/main.ts'),
      leyyo.symbols('reservations', 'src/main.ts'),
      nest.symbols('reserve', 'src/main.ts'),
      leyyo.symbols('reserve', 'src/main.ts'),
    ]);
    assert.deepEqual(nestRoute, []);
    assert.deepEqual(leyyoRoute, []);
    // The handler and the service method, both named `reserve`.
    assert.equal(nestName.filter((n) => n === 'reserve').length, 2);
    assert.equal(leyyoName.filter((n) => n === 'reserve').length, 2);
  });
});
