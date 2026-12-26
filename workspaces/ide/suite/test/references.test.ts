// Find all references: from a DTO, a field of it and a service method to their uses.
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { linesOf, serverOf, TEST_TIMEOUT_MS } from './servers.ts';
import { AppCopy } from './copies.ts';
import { TsServer } from './ts-server.ts';

describe('references', { timeout: TEST_TIMEOUT_MS }, () => {
  let nest: TsServer;
  let leyyo: TsServer;

  beforeAll(async () => {
    [nest, leyyo] = await Promise.all([serverOf('nest'), serverOf('leyyo')]);
  }, TEST_TIMEOUT_MS);

  afterAll(async () => {
    await Promise.all([nest.stop(), leyyo.stop()]);
  });

  test('[nvl-t526] the input DTO of a route: every use is found on both, the one in the decorated handler too', async () => {
    const [nestHits, leyyoHits] = await Promise.all([
      nest.references(
        nest.place('src/reserve-bike.dto.ts', 'class ReserveBikeDto', 'ReserveBikeDto'),
      ),
      leyyo.references(leyyo.place('src/reserve-bike.ts', 'class ReserveBike', 'ReserveBike')),
    ]);
    assert.deepEqual(linesOf(nestHits).sort(), [
      "bikes.controller.ts: import { ReserveBikeDto } from './reserve-bike.dto.ts';",
      "bikes.controller.ts: reserve(@Param('bikeId') bikeId: string, @Body() order: ReserveBikeDto): ReservationDto {",
      "bikes.service.ts: import type { ReserveBikeDto } from './reserve-bike.dto.ts';",
      'bikes.service.ts: reserve(bikeId: string, order: ReserveBikeDto): ReservationDto {',
      'reserve-bike.dto.ts: export class ReserveBikeDto {',
    ]);
    assert.deepEqual(linesOf(leyyoHits).sort(), [
      'bikes.controller.ts: @Input(ReserveBike)',
      "bikes.controller.ts: import { ReserveBike } from './reserve-bike.ts';",
      'bikes.controller.ts: reserve(order: ReserveBike): Reservation {',
      "bikes.service.ts: import type { ReserveBike } from './reserve-bike.ts';",
      'bikes.service.ts: reserve(order: ReserveBike): Reservation {',
      'reserve-bike.ts: export class ReserveBike {',
    ]);
  });

  test("[nvl-t527] a DTO inside another: NestJS names the class in its decorators and all are found; Leyyo's @Field('velo.shop.Extra[]') is a string and is found only with the plugin of cli-ts", async () => {
    const [nestHits, leyyoHits] = await Promise.all([
      nest.references(nest.place('src/extra.dto.ts', 'class ExtraDto', 'ExtraDto')),
      leyyo.references(leyyo.place('src/extra.ts', 'class Extra', 'Extra')),
    ]);
    assert.deepEqual(linesOf(nestHits).sort(), [
      'extra.dto.ts: export class ExtraDto {',
      'reserve-bike.dto.ts: @ApiProperty({ type: [ExtraDto] })',
      'reserve-bike.dto.ts: @Type(() => ExtraDto)',
      'reserve-bike.dto.ts: extras: ExtraDto[];',
      "reserve-bike.dto.ts: import { ExtraDto } from './extra.dto.ts';",
    ]);
    assert.deepEqual(linesOf(leyyoHits).sort(), [
      'extra.ts: export class Extra {',
      'reserve-bike.ts: extras!: Extra[];',
      "reserve-bike.ts: import type { Extra } from './extra.ts';",
    ]);
    assert.match(leyyo.text('src/reserve-bike.ts'), /@Field\('velo\.shop\.Extra\[\]'\)/);

    // From the string: no definition, and no reference but itself.
    const name = leyyo.place('src/reserve-bike.ts', "'velo.shop.Extra[]'", 'Extra');
    assert.deepEqual(linesOf(await leyyo.definition(name)), []);
    assert.deepEqual(linesOf(await leyyo.references(name)), [
      "reserve-bike.ts: @Field('velo.shop.Extra[]')",
    ]);

    // With its tsserver plugin (@leyyo/cli-ts 2.0.48, nvl-1039) the string is a reference of the
    // class, and from the string the definition is the class: all 4 uses, as NestJS's 5.
    const pluginCopy = new AppCopy('leyyo', 'fqn-references-plugin', ['@leyyo/cli-ts']);
    const plugin = new TsServer(pluginCopy.folder);
    try {
      await plugin.open('src/main.ts');
      const hits = await plugin.references(plugin.place('src/extra.ts', 'class Extra', 'Extra'));
      assert.deepEqual(linesOf(hits).sort(), [
        'extra.ts: export class Extra {',
        "reserve-bike.ts: @Field('velo.shop.Extra[]')",
        'reserve-bike.ts: extras!: Extra[];',
        "reserve-bike.ts: import type { Extra } from './extra.ts';",
      ]);
      const inString = plugin.place('src/reserve-bike.ts', "'velo.shop.Extra[]'", 'Extra');
      assert.deepEqual(linesOf(await plugin.definition(inString)), [
        'extra.ts: export class Extra {',
      ]);
      assert.equal(linesOf(await plugin.references(inString)).length, 4);
    } finally {
      await plugin.stop();
      pluginCopy.remove();
    }
  });

  test('[nvl-t528] a field of the DTO and a method of the service: the same uses on both', async () => {
    const [nestField, leyyoField, nestMethod, leyyoMethod] = await Promise.all([
      nest.references(nest.place('src/reserve-bike.dto.ts', 'quantity: number', 'quantity')),
      leyyo.references(leyyo.place('src/reserve-bike.ts', 'quantity!: number', 'quantity')),
      nest.references(nest.place('src/bikes.service.ts', 'reserve(bikeId', 'reserve')),
      leyyo.references(leyyo.place('src/bikes.service.ts', 'reserve(order', 'reserve')),
    ]);
    assert.deepEqual(
      linesOf(nestField).map((l) => l.split(':')[0]),
      ['reserve-bike.dto.ts', 'bikes.service.ts', 'bikes.service.ts'],
    );
    assert.deepEqual(
      linesOf(leyyoField).map((l) => l.split(':')[0]),
      ['reserve-bike.ts', 'bikes.service.ts', 'bikes.service.ts'],
    );
    assert.deepEqual(linesOf(nestMethod), [
      'bikes.service.ts: reserve(bikeId: string, order: ReserveBikeDto): ReservationDto {',
      'bikes.controller.ts: return this.bikesService.reserve(bikeId, order);',
    ]);
    assert.deepEqual(linesOf(leyyoMethod), [
      'bikes.service.ts: reserve(order: ReserveBike): Reservation {',
      'bikes.controller.ts: return this._bikes.reserve(order);',
    ]);
  });
});
