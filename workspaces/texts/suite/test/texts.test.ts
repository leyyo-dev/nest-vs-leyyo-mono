// nvl-44: an error of the shop and its validation messages in the language of the caller, on
// four rows: Leyyo, Leyyo with @leyyo/i18n-locale, NestJS with texts kept by hand, NestJS with
// nestjs-i18n. Every row has English and Turkish texts; nobody has German.
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { each, messageOf, Rows, same, type Answer, type PerRow } from './rows.ts';

const TIMEOUT_MS = 60_000;

/** Three of a bike the shop has one of. */
const ORDER = { sku: 'city-e', quantity: 3, email: 'a@velo.shop' };
const TR = 'city-e ürününden yalnızca 1 adet kaldı';
const EN = 'Only 1 left of city-e';
const CODE = { code: 'VELO10' };

/** The texts of the items of a Leyyo validation answer. */
const itemsOf = (answer: Answer): unknown[] =>
  (answer.body as { items: { message: unknown }[] }).items.map((i) => i.message);

/** The texts of nestjs-i18n's validation answer, by property. */
const constraintsOf = (answer: Answer): unknown[] =>
  (answer.body as { message: { property: string; constraints: unknown }[] }).message.map((m) => [
    m.property,
    m.constraints,
  ]);

/** How many lines of a pattern an application wrote so far. */
const count = (output: string, pattern: RegExp): number => output.match(pattern)?.length ?? 0;

describe('texts in the language of the caller', () => {
  let rows: Rows;
  /** The out-of-stock answer of every row for an `Accept-Language`. */
  const refused = (language?: string): Promise<PerRow<Answer>> =>
    rows.all({ path: '/orders', body: ORDER, language });
  /** The note of a bike of every row. */
  const notes = (sku: string, language: string): Promise<PerRow<Answer>> =>
    rows.all({ path: `/stock/${sku}/note`, language });

  beforeAll(async () => {
    rows = await Rows.start();
  }, TIMEOUT_MS);

  afterAll(async () => {
    await rows.stop();
  });

  test(
    '[nvl-t422] Accept-Language: tr answers the own error in Turkish with its params filled in, on every row',
    async () => {
      const answers = await refused('tr');
      assert.deepEqual(
        each(answers, (a) => a.status),
        same(409),
      );
      assert.deepEqual(each(answers, messageOf), same(TR));
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t423] en, no header and de, a language nobody has texts for, answer the error in English on every row',
    async () => {
      for (const language of ['en', undefined, 'de']) {
        assert.deepEqual(each(await refused(language), messageOf), same(EN), String(language));
      }
      assert.deepEqual(
        each(await refused('de'), (a) => a.contentLanguage),
        { leyyo: 'en', locale: 'en', hand: 'en', i18n: null },
      );
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t424] tr-TR is taken as Turkish on every row',
    async () => {
      assert.deepEqual(each(await refused('tr-TR'), messageOf), same(TR));
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t425] the weights of Accept-Language decide on every row: "tr;q=0.5, en;q=0.9" is English, "en;q=0.1, tr" is Turkish',
    async () => {
      assert.deepEqual(each(await refused('tr;q=0.5, en;q=0.9'), messageOf), same(EN));
      assert.deepEqual(each(await refused('en;q=0.1, tr'), messageOf), same(TR));
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t426] Leyyo writes Content-Language and Vary: Accept-Language on the error and on a success; the hand-written filter writes what the team wrote into it, on errors; nestjs-i18n writes neither',
    async () => {
      const error = await refused('tr');
      assert.deepEqual(
        each(error, (a) => [a.contentLanguage, a.vary]),
        {
          leyyo: ['tr', 'Accept-Language'],
          locale: ['tr', 'Accept-Language'],
          hand: ['tr', null],
          i18n: [null, null],
        },
      );
      const success = await rows.all({
        path: '/orders',
        body: { ...ORDER, quantity: 1 },
        language: 'tr',
      });
      assert.deepEqual(
        each(success, (a) => [a.status, a.contentLanguage, a.vary]),
        {
          leyyo: [201, 'tr', 'Accept-Language'],
          locale: [201, 'tr', 'Accept-Language'],
          hand: [201, null, null],
          i18n: [201, null, null],
        },
      );
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t427] a quantity of 0 and a bad email are both answered in Turkish with the texts the team wrote, on every row',
    async () => {
      const body = { sku: 'city-e', quantity: 0, email: 'nobody' };
      const tr = await rows.all({ path: '/orders', body, language: 'tr' });
      assert.deepEqual(
        each(tr, (a) => a.status),
        { leyyo: 422, locale: 422, hand: 400, i18n: 400 },
      );
      for (const row of ['leyyo', 'locale'] as const) {
        assert.equal(messageOf(tr[row]), 'Girdi geçerli değil');
        assert.deepEqual(itemsOf(tr[row]), [
          'En az 1 olan bir tam sayı olmalı',
          'Bir e-posta adresi olmalı',
        ]);
      }
      assert.deepEqual(messageOf(tr.hand), [
        'quantity en az 1 olmalı',
        'email bir e-posta adresi olmalı',
      ]);
      assert.deepEqual(constraintsOf(tr.i18n), [
        ['quantity', { min: 'quantity en az 1 olmalı' }],
        ['email', { isEmail: 'email bir e-posta adresi olmalı' }],
      ]);
      // The same body in English; the Leyyo texts are the ones @leyyo/core ships.
      const en = await rows.all({ path: '/orders', body, language: 'en' });
      assert.deepEqual(itemsOf(en.leyyo), [
        'Must be an integer of at least 1',
        'Must be an email address',
      ]);
      assert.deepEqual(messageOf(en.hand), [
        'quantity must be at least 1',
        'email must be an email address',
      ]);
      assert.deepEqual(constraintsOf(en.i18n), [
        ['quantity', { min: 'quantity must be at least 1' }],
        ['email', { isEmail: 'email must be an email address' }],
      ]);
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t428] the built-in messages for a missing field and a wrong type stay English in a Turkish answer on every row: no side ships Turkish texts, and one answer mixes both languages',
    async () => {
      const body = { quantity: 'two', email: 'a@velo.shop' };
      const tr = await rows.all({ path: '/orders', body, language: 'tr' });
      for (const row of ['leyyo', 'locale'] as const) {
        assert.equal(messageOf(tr[row]), 'Girdi geçerli değil');
        assert.deepEqual(itemsOf(tr[row]), [
          'Expected leyyo.core.PlainText at $.sku, got undefined',
          'Expected leyyo.core.Integer at $.quantity, got string',
        ]);
        assert.equal(tr[row].contentLanguage, 'tr');
      }
      assert.deepEqual(messageOf(tr.hand), [
        'sku must be a string',
        'quantity en az 1 olmalı',
        'quantity must be an integer number',
      ]);
      assert.deepEqual(constraintsOf(tr.i18n), [
        ['sku', { isString: 'sku must be a string' }],
        [
          'quantity',
          { min: 'quantity en az 1 olmalı', isInt: 'quantity must be an integer number' },
        ],
      ]);
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t429] an error without a Turkish text is answered with the English one on every row; only the plain Leyyo row says so in Content-Language',
    async () => {
      const answers = await rows.all({ path: '/orders/returns', body: CODE, language: 'tr' });
      assert.deepEqual(each(answers, messageOf), same('Returns close 30 days after the delivery'));
      assert.deepEqual(
        each(answers, (a) => a.contentLanguage),
        { leyyo: 'en', locale: 'tr', hand: 'tr', i18n: null },
      );
      // Both Leyyo rows say it in the log since @leyyo/common-i18n 2.0.60 (common-t2133).
      for (const row of ['leyyo', 'locale'] as const) {
        const output = await rows
          .of(row)
          .outputMatching(/a text is missing in the language of the call/);
        assert.match(
          output,
          /"message":"a text is missing in the language of the call".*ReturnWindowClosedError/,
        );
      }
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t430] an error with a text in no file: Leyyo answers the message written on the error class, both NestJS rows answer the raw key; no row writes a log line',
    async () => {
      const answers = await rows.all({ path: '/orders/gift-cards', body: CODE, language: 'tr' });
      assert.deepEqual(each(answers, messageOf), {
        leyyo: 'Gift card VELO10 is empty',
        locale: 'Gift card VELO10 is empty',
        hand: 'errors.gift-card-empty',
        i18n: 'errors.GIFT_CARD_EMPTY',
      });
      assert.deepEqual(
        each(answers, (a) => a.status),
        same(409),
      );
      assert.doesNotMatch(rows.of('leyyo').output, /GiftCard|gift-cards/);
      assert.doesNotMatch(rows.of('locale').output, /GiftCard|gift-cards/);
      assert.doesNotMatch(rows.of('hand').output, /gift-card-empty|ERROR/);
      assert.doesNotMatch(rows.of('i18n').output, /GIFT_CARD_EMPTY|ERROR/);
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t431] a text with a placeholder nobody fills: Leyyo serves the placeholder raw, both NestJS rows serve a hole; no row writes a log line',
    async () => {
      const answers = await rows.all({ path: '/orders/coupons', body: CODE, language: 'tr' });
      assert.deepEqual(each(answers, messageOf), {
        leyyo: 'VELO10 kuponunun süresi {{expiredOn}} tarihinde doldu',
        locale: 'VELO10 kuponunun süresi {{expiredOn}} tarihinde doldu',
        hand: 'VELO10 kuponunun süresi  tarihinde doldu',
        i18n: 'VELO10 kuponunun süresi  tarihinde doldu',
      });
      assert.deepEqual(
        each(answers, (a) => a.status),
        same(410),
      );
      for (const row of ['leyyo', 'locale', 'hand', 'i18n'] as const) {
        assert.doesNotMatch(rows.of(row).output, /expiredOn|VELO10|ERROR/, row);
      }
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t432] beside the translated message: Leyyo answers the name of the error class and its params, the same in both languages; the hand-written filter answers the key the team put there; the nestjs-i18n row has only the message to tell the error by',
    async () => {
      const [tr, en] = [await refused('tr'), await refused('en')];
      for (const row of ['leyyo', 'locale'] as const) {
        for (const answer of [tr[row], en[row]]) {
          const body = answer.body as { name: unknown; params: unknown; status: unknown };
          assert.deepEqual(
            [body.name, body.params, body.status],
            ['velo.shop.OutOfStockError', { sku: 'city-e', available: 1 }, 409],
          );
        }
      }
      assert.deepEqual(tr.hand.body, {
        statusCode: 409,
        error: 'errors.out-of-stock',
        message: TR,
      });
      assert.deepEqual(en.hand.body, {
        statusCode: 409,
        error: 'errors.out-of-stock',
        message: EN,
      });
      assert.deepEqual(tr.i18n.body, { statusCode: 409, error: 'Conflict', message: TR });
      assert.deepEqual(en.i18n.body, { statusCode: 409, error: 'Conflict', message: EN });
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t433] a service two levels below the controller writes Turkish without being handed the language on every row; on the hand-written row it and the service above it are made again for every request',
    async () => {
      const made = /\[StockNotesService\] created/g;
      const above = /\[Stock\] created/g;
      const before = {
        hand: [count(rows.of('hand').output, made), count(rows.of('hand').output, above)],
        i18n: [count(rows.of('i18n').output, made), count(rows.of('i18n').output, above)],
      };
      for (let i = 0; i < 3; i += 1) {
        const answers = await notes('city-e', 'tr');
        assert.deepEqual(
          each(answers, (a) => (a.body as { left: unknown }).left),
          same('1 bisiklet kaldı'),
        );
      }
      assert.deepEqual(
        [count(rows.of('hand').output, made), count(rows.of('hand').output, above)],
        [(before.hand[0] ?? 0) + 3, (before.hand[1] ?? 0) + 3],
      );
      assert.deepEqual(before.i18n, [1, 1]);
      assert.deepEqual(
        [count(rows.of('i18n').output, made), count(rows.of('i18n').output, above)],
        [1, 1],
      );
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t434] a plural: "1 bike left" and "5 bikes left" on every row; nestjs-i18n and the Leyyo rows (since @leyyo/common-i18n 2.0.65) pick the form themselves, the hand-written row picks it with Intl.PluralRules in its own code',
    async () => {
      const left = (answers: PerRow<Answer>): PerRow<unknown> =>
        each(answers, (a) => (a.body as { left: unknown }).left);
      assert.deepEqual(left(await notes('city-e', 'en')), same('1 bike left'));
      assert.deepEqual(left(await notes('trail-x', 'en')), same('5 bikes left'));
      assert.deepEqual(left(await notes('trail-x', 'tr')), same('5 bisiklet kaldı'));
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t435] a price and a date in the format of the language: the same on every row, and written with Intl by the team on every row',
    async () => {
      const formatted = (answers: PerRow<Answer>): PerRow<unknown> =>
        each(answers, (a) => {
          const body = a.body as { price: unknown; restock: unknown };
          return [body.price, body.restock];
        });
      assert.deepEqual(
        formatted(await notes('city-e', 'tr')),
        same(['Fiyat: €1.249,50', 'Yenileri 5 Mart 2027 tarihinde geliyor']),
      );
      assert.deepEqual(
        formatted(await notes('city-e', 'en')),
        same(['Price: €1,249.50', 'More arrive on March 5, 2027']),
      );
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t436] a text that is no error and has no Turkish: every row serves the English text (the plain Leyyo row since it reads with `texts.show`, nvl-1033)',
    async () => {
      const answers = await notes('city-e', 'tr');
      const english = 'Delivered in three working days';
      assert.deepEqual(
        each(answers, (a) => (a.body as { delivery?: unknown }).delivery),
        { leyyo: english, locale: english, hand: english, i18n: english },
      );
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t437] a caller that asks for German: every row runs the call in English, the language with texts, formats and all; the plain Leyyo row since @leyyo/common-i18n 2.0.64 (English texts in German formats under Content-Language: de before)',
    async () => {
      const answers = await notes('city-e', 'de-DE');
      assert.deepEqual(
        each(answers, (a) => a.status),
        same(200),
      );
      const english = {
        locale: 'en',
        left: '1 bike left',
        price: 'Price: €1,249.50',
        restock: 'More arrive on March 5, 2027',
        delivery: 'Delivered in three working days',
      };
      // The plain row: the application has English and Turkish texts, so a caller of German gets
      // the default language (nvl-1033). Up to @leyyo/common-i18n 2.0.63 it got English texts in
      // German formats (`1.249,50 €`, `5. März 2027`) under `Content-Language: de`, and up to the
      // sample's `texts.show` no text at all.
      assert.deepEqual(answers.leyyo.body, english);
      // No language was set for the call, so neither writes the header.
      assert.deepEqual([answers.leyyo.contentLanguage, answers.i18n.contentLanguage], [null, null]);
      assert.deepEqual(answers.locale.body, english);
      assert.deepEqual(answers.hand.body, english);
      assert.deepEqual(answers.i18n.body, english);
      // As the README of @leyyo/i18n-locale says: the call sets no language, so no header.
      assert.equal(answers.locale.contentLanguage, null);
    },
    TIMEOUT_MS,
  );

  test(
    '[nvl-t438] the log line a service writes of the error it throws for a Turkish caller: English on the Leyyo rows, the key on the hand-written row, Turkish on the nestjs-i18n row',
    async () => {
      const answers = await rows.all({
        path: '/orders',
        body: { sku: 'trail-x', quantity: 9, email: 'a@velo.shop' },
        language: 'tr',
      });
      const turkish = 'trail-x ürününden yalnızca 5 adet kaldı';
      assert.deepEqual(each(answers, messageOf), same(turkish));
      for (const row of ['leyyo', 'locale'] as const) {
        const output = await rows.of(row).outputMatching(/left of trail-x/);
        assert.match(
          output,
          /"level":"warn","logger":"velo\.shop\.Stock","message":"Only 5 left of trail-x"/,
        );
        assert.doesNotMatch(output, /ürününden/);
      }
      const hand = await rows.of('hand').outputMatching(/WARN \[Stock\]/);
      assert.match(hand, /WARN \[Stock\] errors\.out-of-stock\n/);
      assert.doesNotMatch(hand, /trail-x|ürününden/);
      const i18n = await rows.of('i18n').outputMatching(/trail-x/);
      assert.match(i18n, /WARN \[Stock\] trail-x ürününden yalnızca 5 adet kaldı\n/);
      assert.doesNotMatch(i18n, /left of trail-x/);
    },
    TIMEOUT_MS,
  );
});
