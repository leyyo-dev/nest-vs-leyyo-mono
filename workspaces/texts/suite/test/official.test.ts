// nvl-44, the row of @nestjs/i18n, the official package: the scenarios of texts.test.ts sent to
// the application of `official/nest`, and the typed keys, which only this row has. Its answers
// stand next to the other rows' in the README; the other rows are asserted in texts.test.ts.
import { execFile } from 'node:child_process';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import type { ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';
import { official } from './apps.ts';

const TIMEOUT_MS = 60_000;

/** Three of a bike the shop has one of. */
const ORDER = { sku: 'city-e', quantity: 3, email: 'a@velo.shop' };
const TR = 'city-e ürününden yalnızca 1 adet kaldı';
const EN = 'Only 1 left of city-e';
const CODE = { code: 'VELO10' };
const HEADERS = ['tr', 'Accept-Language'];
const TSC = fileURLToPath(new URL('../../../../node_modules/.bin/tsc', import.meta.url));

/** What the application answered: the status, the body and the two headers about the language. */
interface Answer {
  readonly status: number;
  readonly body: unknown;
  readonly headers: readonly [string | null, string | null];
}

/** The `message` of an error answer. */
const messageOf = (answer: Answer): unknown => (answer.body as { message?: unknown }).message;

/** How many lines of a pattern the application wrote so far. */
const count = (output: string, pattern: RegExp): number => output.match(pattern)?.length ?? 0;

/** Runs the compiler on a project; the exit code and what it printed. */
const compile = (project: string): Promise<{ code: number; output: string }> =>
  new Promise((resolve) => {
    execFile(TSC, ['-p', project], (error, stdout, stderr) => {
      resolve({ code: error === null ? 0 : Number(error.code ?? 1), output: stdout + stderr });
    });
  });

describe('texts in the language of the caller with @nestjs/i18n', () => {
  let app: ShopApp;

  /** Sends a request: a `POST` when it has a body, else a `GET`. */
  const ask = async (path: string, language?: string, body?: unknown): Promise<Answer> => {
    const response = await fetch(`${app.url}${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        ...(language === undefined ? {} : { 'Accept-Language': language }),
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    return {
      status: response.status,
      body: await response.json(),
      headers: [response.headers.get('content-language'), response.headers.get('vary')],
    };
  };
  /** The out-of-stock answer for an `Accept-Language`. */
  const refused = (language?: string): Promise<Answer> => ask('/orders', language, ORDER);

  beforeAll(async () => {
    app = await official.start('nest');
  }, TIMEOUT_MS);

  afterAll(async () => {
    await app.stop();
  });

  test(
    '[nvl-t823] Accept-Language: tr answers the own error in Turkish with its params filled in',
    async () => {
      const answer = await refused('tr');
      assert.equal(answer.status, 409);
      assert.equal(messageOf(answer), TR);
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t824] en, no header and de, a language without texts, answer the error in English, and the de answer says Content-Language: en',
    async () => {
      for (const language of ['en', undefined, 'de']) {
        assert.equal(messageOf(await refused(language)), EN, String(language));
      }
      assert.deepEqual((await refused('de')).headers, ['en', 'Accept-Language']);
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t825] tr-TR is taken as Turkish',
    async () => {
      const answer = await refused('tr-TR');
      assert.equal(messageOf(answer), TR);
      assert.equal(answer.headers[0], 'tr');
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t826] the weights of Accept-Language decide: "tr;q=0.5, en;q=0.9" is English, "en;q=0.1, tr" is Turkish',
    async () => {
      assert.equal(messageOf(await refused('tr;q=0.5, en;q=0.9')), EN);
      assert.equal(messageOf(await refused('en;q=0.1, tr')), TR);
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t827] the module writes Content-Language and Vary: Accept-Language on the error and on a success, with no line of the application',
    async () => {
      assert.deepEqual((await refused('tr')).headers, HEADERS);
      const success = await ask('/orders', 'tr', { ...ORDER, quantity: 1 });
      assert.equal(success.status, 201);
      assert.deepEqual(success.headers, HEADERS);
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t828] a quantity of 0 and a bad email are answered in Turkish from validation.min and validation.isEmail of the text files; no decorator of the DTO names a text',
    async () => {
      const body = { sku: 'city-e', quantity: 0, email: 'nobody' };
      const tr = await ask('/orders', 'tr', body);
      assert.equal(tr.status, 400);
      assert.deepEqual(messageOf(tr), [
        'quantity en az 1 olmalı',
        'email bir e-posta adresi olmalı',
      ]);
      assert.deepEqual(messageOf(await ask('/orders', 'en', body)), [
        'quantity must be at least 1',
        'email must be an email address',
      ]);
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t829] the constraints without a text in the files, isString and isInt, stay the English of class-validator in a Turkish answer that says Content-Language: tr',
    async () => {
      const tr = await ask('/orders', 'tr', { quantity: 'two', email: 'a@velo.shop' });
      assert.deepEqual(messageOf(tr), [
        'sku must be a string',
        'quantity en az 1 olmalı',
        'quantity must be an integer number',
      ]);
      assert.equal(tr.headers[0], 'tr');
      assert.doesNotMatch(app.output, /validation\.is(String|Int)/);
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t830] an error without a Turkish text is answered with the English one and Content-Language: tr; the service warns about it, one line for two requests',
    async () => {
      for (let i = 0; i < 2; i += 1) {
        const answer = await ask('/orders/returns', 'tr', CODE);
        assert.equal(messageOf(answer), 'Returns close 30 days after the delivery');
        assert.equal(answer.headers[0], 'tr');
      }
      const output = await app.outputMatching(/errors\.returnWindowClosed/);
      assert.match(
        output,
        /WARN \[I18nService\] Missing translation "errors\.returnWindowClosed" for locale "tr"; using "en"\n/,
      );
      assert.equal(count(output, /errors\.returnWindowClosed/g), 1);
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t831] an error with a text in no file is answered with the raw key; the service warns about it, one line for a Turkish and an English request',
    async () => {
      for (const language of ['tr', 'en']) {
        const answer = await ask('/orders/gift-cards', language, CODE);
        assert.equal(answer.status, 409);
        assert.equal(messageOf(answer), 'errors.giftCardEmpty');
      }
      const output = await app.outputMatching(/errors\.giftCardEmpty/);
      assert.match(
        output,
        /WARN \[I18nService\] Missing translation "errors\.giftCardEmpty" \(locale "tr"\)\n/,
      );
      assert.equal(count(output, /errors\.giftCardEmpty/g), 1);
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t832] a text with a placeholder nobody fills is served with the placeholder as it is written, and no log line',
    async () => {
      const answer = await ask('/orders/coupons', 'tr', CODE);
      assert.equal(answer.status, 410);
      assert.equal(messageOf(answer), 'VELO10 kuponunun süresi {expiredOn} tarihinde doldu');
      assert.doesNotMatch(app.output, /expiredOn|VELO10|ERROR/);
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t833] beside the translated message the answer has only the status text: nothing but the message tells the error',
    async () => {
      assert.deepEqual((await refused('tr')).body, {
        statusCode: 409,
        error: 'Conflict',
        message: TR,
      });
      assert.deepEqual((await refused('en')).body, {
        statusCode: 409,
        error: 'Conflict',
        message: EN,
      });
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t834] a service two levels below the controller writes Turkish without being handed the language, and the services are made 1 time',
    async () => {
      for (let i = 0; i < 3; i += 1) {
        const answer = await ask('/stock/city-e/note', 'tr');
        const body = answer.body as { locale: unknown; left: unknown };
        assert.deepEqual([body.locale, body.left], ['tr', '1 bisiklet kaldı']);
      }
      assert.equal(count(app.output, /\[StockNotesService\] created/g), 1);
      assert.equal(count(app.output, /\[Stock\] created/g), 1);
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t835] a plural, a price and a date: the package picks the plural form from count, and formatNumber and formatDate of its service write the price and the day in the language of the call',
    async () => {
      const note = async (sku: string, language: string): Promise<unknown[]> => {
        const body = (await ask(`/stock/${sku}/note`, language)).body as Record<string, unknown>;
        return [body['left'], body['price'], body['restock']];
      };
      assert.deepEqual(await note('city-e', 'en'), [
        '1 bike left',
        'Price: €1,249.50',
        'More arrive on March 5, 2027',
      ]);
      assert.deepEqual(await note('trail-x', 'en'), [
        '5 bikes left',
        'Price: €2,890.00',
        'More arrive on March 5, 2027',
      ]);
      assert.deepEqual(await note('city-e', 'tr'), [
        '1 bisiklet kaldı',
        'Fiyat: €1.249,50',
        'Yenileri 5 Mart 2027 tarihinde geliyor',
      ]);
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t836] a text that is no error and has no Turkish is served in English with a warning line, and a caller that asks for German gets the English note with Content-Language: en',
    async () => {
      const english = 'Delivered in three working days';
      const tr = await ask('/stock/city-e/note', 'tr');
      assert.equal((tr.body as { delivery?: unknown }).delivery, english);
      assert.match(
        await app.outputMatching(/stock\.delivery/),
        /WARN \[I18nService\] Missing translation "stock\.delivery" for locale "tr"; using "en"\n/,
      );
      const de = await ask('/stock/city-e/note', 'de-DE');
      assert.equal(de.status, 200);
      assert.deepEqual(de.body, {
        locale: 'en',
        left: '1 bike left',
        price: 'Price: €1,249.50',
        restock: 'More arrive on March 5, 2027',
        delivery: english,
      });
      assert.deepEqual(de.headers, ['en', 'Accept-Language']);
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t837] the log line the service writes of the error it throws for a Turkish caller is Turkish: the text is translated where the exception is made',
    async () => {
      const answer = await ask('/orders', 'tr', {
        sku: 'trail-x',
        quantity: 9,
        email: 'a@velo.shop',
      });
      assert.equal(messageOf(answer), 'trail-x ürününden yalnızca 5 adet kaldı');
      const output = await app.outputMatching(/trail-x/);
      assert.match(output, /WARN \[Stock\] trail-x ürününden yalnızca 5 adet kaldı\n/);
      assert.doesNotMatch(output, /left of trail-x/);
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t838] with the typed keys of the documentation the compiler refuses a key that is in no English file and a plural without count; a key with no Turkish text compiles',
    async () => {
      const folder = join(official.folderOf('nest'), '.run-keys');
      await mkdir(folder, { recursive: true });
      try {
        await writeFile(
          join(folder, 'tsconfig.json'),
          '{ "extends": "../tsconfig.json", "include": ["probe.ts"] }\n',
        );
        await writeFile(
          join(folder, 'probe.ts'),
          [
            "import { t } from '@nestjs/i18n';",
            "import '../src/translations.ts';",
            "export const known = t('errors.outOfStock');",
            "export const englishOnly = t('errors.returnWindowClosed');",
            "export const inNoFile = t('errors.giftCardEmpty');",
            "export const pluralWithoutCount = t('stock.left');",
            '',
          ].join('\n'),
        );
        const { code, output } = await compile(folder);
        assert.notEqual(code, 0);
        assert.match(
          output,
          /probe\.ts\(5,\d+\): error TS\d+: Argument of type '"errors\.giftCardEmpty"' is not assignable to parameter of type 'I18nPath<Translations>'/,
        );
        assert.match(output, /probe\.ts\(6,\d+\): error TS\d+: Expected 2 arguments, but got 1/);
        assert.equal(count(output, /error TS/g), 2);
      } finally {
        await rm(folder, { recursive: true, force: true });
      }
    },
    TIMEOUT_MS,
  );
});
