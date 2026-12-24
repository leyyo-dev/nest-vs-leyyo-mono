// The token as the "Custom providers" page of NestJS recommends keeping it: a constant in a file of
// its own, used by the provider and by `@Inject` (a string or a `Symbol`), not the string written
// twice. The rows of the string token (nvl-t524, nvl-t534) stay as the setup written first; this
// is the row that scores. The constant is written into a copy of the NestJS application, the
// editor is asked on the copy, and the rename is built and started.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { AppCopy } from './copies.ts';
import { linesOf, TEST_TIMEOUT_MS } from './servers.ts';
import { TsServer } from './ts-server.ts';

describe('the token as a constant', { timeout: TEST_TIMEOUT_MS }, () => {
  test("[nvl-t1109] NestJS with `export const PRICE_LIST = 'PRICE_LIST'`: go to definition and find all references reach the provider, rename follows in its five places and the application answers as before, as Leyyo's PRICE_LIST does", async () => {
    const copy = new AppCopy('nest', 'token-constant');
    try {
      copy.edit(
        'src/price-list.ts',
        'export interface PriceList {',
        "export const PRICE_LIST = 'PRICE_LIST';\n\nexport interface PriceList {",
      );
      copy.edit('src/app.module.ts', "provide: 'PRICE_LIST'", 'provide: PRICE_LIST');
      copy.edit(
        'src/app.module.ts',
        "import { StaticPriceList } from './static-price-list.ts';",
        "import { PRICE_LIST } from './price-list.ts';\nimport { StaticPriceList } from './static-price-list.ts';",
      );
      copy.edit('src/bikes.service.ts', "@Inject('PRICE_LIST')", '@Inject(PRICE_LIST)');
      copy.edit(
        'src/bikes.service.ts',
        "import type { PriceList } from './price-list.ts';",
        "import { PRICE_LIST, type PriceList } from './price-list.ts';",
      );
      const server = new TsServer(copy.folder);
      try {
        await server.open('src/main.ts');
        const place = server.place('src/bikes.service.ts', '@Inject(PRICE_LIST)', 'PRICE_LIST');
        const [definition, references, plan] = await Promise.all([
          server.definition(place),
          server.references(place),
          server.rename(place),
        ]);
        assert.deepEqual(linesOf(definition), [
          "price-list.ts: export const PRICE_LIST = 'PRICE_LIST';",
        ]);
        assert.deepEqual(linesOf(references).sort(), [
          "app.module.ts: import { PRICE_LIST } from './price-list.ts';",
          'app.module.ts: providers: [BikesService, { provide: PRICE_LIST, useClass: StaticPriceList }],',
          'bikes.service.ts: @Inject(PRICE_LIST) private readonly prices: PriceList,',
          "bikes.service.ts: import { PRICE_LIST, type PriceList } from './price-list.ts';",
          "price-list.ts: export const PRICE_LIST = 'PRICE_LIST';",
        ]);
        assert.equal(plan.canRename, true);
        assert.equal(plan.edits.length, 5);
        copy.apply(plan, 'PRICES');
      } finally {
        await server.stop();
      }
      assert.match(
        copy.text('src/app.module.ts'),
        /\{ provide: PRICES, useClass: StaticPriceList \}/,
      );
      const build = await copy.build();
      assert.equal(build.code, 0, build.output);
      const app = await copy.apps.start('nest', 'main');
      try {
        const reply = await app.send({
          method: 'POST',
          path: '/bikes/b-1/reservations',
          body: { customerId: 'c-1', quantity: 2, extras: [{ name: 'lock', priceCents: 1000 }] },
        });
        assert.deepEqual(reply, {
          status: 201,
          body: {
            bikeId: 'b-1',
            customerId: 'c-1',
            quantity: 2,
            totalCents: 261_800,
            currency: 'EUR',
          },
        });
      } finally {
        await app.stop();
      }
    } finally {
      copy.remove();
    }
  });
});
