// Part B on Leyyo: the text server tells a process what changed through its webhook, and the
// process reads those texts again.
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { until, type ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';
import { webhookSignature } from '@leyyo/webhook-signature';
import { apps } from './apps.ts';
import { HookServer } from './hook-server.ts';
import { recordsOf } from './log-lines.ts';
import { PODS, startLeyyoPods, TEST_TIMEOUT_MS, type PodPair } from './pods.ts';
import { TextServer } from './text-server.ts';

const ERRORS = 'velo.shop#errors';
const CORE_ERRORS = 'leyyo.core#errors';

/** The message of the locked order and of the quantity that is too small, in a language. */
const messagesOf = async (app: ShopApp, language: string): Promise<[unknown, unknown]> => {
  const headers = { 'Accept-Language': language };
  const [locked, invalid] = await Promise.all([
    app.send({ method: 'PATCH', path: '/orders/o-7', body: { quantity: 1 }, headers }),
    app.send({ method: 'PATCH', path: '/orders/o-1', body: { quantity: 0 }, headers }),
  ]);
  assert.deepEqual([locked.status, invalid.status], [409, 422]);
  return [
    (locked.body as { message: unknown }).message,
    (invalid.body as { items: { message: unknown }[] }).items.map((i) => i.message),
  ];
};

describe('texts changed through the webhook of the text server: Leyyo', () => {
  let hook: HookServer;
  let text: TextServer;
  let pods: PodPair;

  beforeAll(async () => {
    hook = await HookServer.start();
    text = await TextServer.start();
    text.set(ERRORS, {
      OrderLockedError: { en: 'Order {{orderId}} is locked', tr: 'Sipariş {{orderId}} kilitli' },
    });
    text.set(CORE_ERRORS, {
      'Integer#at-least': {
        en: 'Must be an integer of at least {{min}}',
        tr: 'En az {{min}} olan bir tam sayı olmalı',
      },
    });
    pods = await startLeyyoPods(hook, text);
  }, TEST_TIMEOUT_MS);

  afterAll(async () => {
    await pods.stop();
    await text.stop();
    await hook.stop();
  });

  test(
    '[nvl-t290] Leyyo: the processes start as staging with no store and no stated reason for the webhook, which keeps no ids and writes no memory line; the text server changes an error text and a validation text and tells one process; its next answers carry them in the language of the caller, a notice repeated with the same id runs again, and the other process keeps the old texts until it is told too',
    async () => {
      // The pods run as `DEPLOY_ENV=staging` (`pods.ts`) and are up. `textWebhookApi` keeps no ids
      // by default (`ids: false`): a notice only clears caches, so there is nothing to keep in
      // memory, to refuse outside development and test or to warn of.
      for (const pod of PODS) {
        const output = pods.of(pod).output;
        assert.doesNotMatch(output, /leyyo\.webhook\.receiver\.memory/, pod);
        assert.doesNotMatch(output, /WEBHOOK_RECEIVER_MEMORY_REASON/, pod);
      }
      for (const pod of PODS) {
        assert.deepEqual(
          await messagesOf(pods.of(pod), 'tr'),
          ['Sipariş o-7 kilitli', ['En az 1 olan bir tam sayı olmalı']],
          pod,
        );
        assert.deepEqual(
          await messagesOf(pods.of(pod), 'en'),
          ['Order o-7 is locked', ['Must be an integer of at least 1']],
          pod,
        );
      }
      const a = pods.of('pod-a');
      const id = randomUUID();
      text.set(ERRORS, {
        OrderLockedError: {
          en: 'Order {{orderId}} is being checked',
          tr: 'Sipariş {{orderId}} denetleniyor',
        },
      });
      assert.equal((await text.notify(a.url, [ERRORS], text.secret, id)).status, 204);
      const first = await until(
        () => messagesOf(a, 'tr'),
        (m) => m[0] === 'Sipariş o-7 denetleniyor',
        5_000,
      );
      assert.deepEqual(first, ['Sipariş o-7 denetleniyor', ['En az 1 olan bir tam sayı olmalı']]);
      text.set(ERRORS, {
        OrderLockedError: {
          en: 'Order {{orderId}} is being packed',
          tr: 'Sipariş {{orderId}} paketleniyor',
        },
      });
      text.set(CORE_ERRORS, {
        'Integer#at-least': { en: 'Take {{min}} or more', tr: 'En az {{min}} alın' },
      });
      // The same `webhook-id` again: it is not recognized as handled, the texts are read again.
      assert.equal((await text.notify(a.url, [ERRORS, CORE_ERRORS], text.secret, id)).status, 204);
      const tr = await until(
        () => messagesOf(a, 'tr'),
        (m) => m[0] === 'Sipariş o-7 paketleniyor',
        5_000,
      );
      assert.deepEqual(tr, ['Sipariş o-7 paketleniyor', ['En az 1 alın']]);
      assert.deepEqual(await messagesOf(a, 'en'), [
        'Order o-7 is being packed',
        ['Take 1 or more'],
      ]);
      // A webhook reaches one process; the README of @leyyo/i18n-webhook says so and names the
      // broker relay that tells the others.
      const b = pods.of('pod-b');
      assert.deepEqual(await messagesOf(b, 'tr'), [
        'Sipariş o-7 kilitli',
        ['En az 1 olan bir tam sayı olmalı'],
      ]);
      assert.equal((await text.notify(b.url, [ERRORS, CORE_ERRORS])).status, 204);
      const later = await until(
        () => messagesOf(b, 'tr'),
        (m) => m[0] === 'Sipariş o-7 paketleniyor',
        5_000,
      );
      assert.deepEqual(later, ['Sipariş o-7 paketleniyor', ['En az 1 alın']]);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t292] Leyyo: a text that lost its placeholder is served as it is and a placeholder nobody fills is served raw, with no warning; a value that is not a text refuses the whole load with an error line and the old texts stay',
    async () => {
      const a = pods.of('pod-a');
      text.set(ERRORS, {
        OrderLockedError: { en: 'This order is locked {{orderNo}}', tr: 'Bu sipariş kilitli' },
      });
      assert.equal((await text.notify(a.url, [ERRORS])).status, 204);
      const tr = await until(
        () => messagesOf(a, 'tr'),
        (m) => m[0] === 'Bu sipariş kilitli',
        5_000,
      );
      assert.equal(tr[0], 'Bu sipariş kilitli');
      assert.equal((await messagesOf(a, 'en'))[0], 'This order is locked {{orderNo}}');
      assert.deepEqual(recordsOf(a, 'leyyo.common-i18n.Texts'), []);
      // A change that cannot be read: the webhook still answers 204, the load is refused.
      text.set(ERRORS, { OrderLockedError: { en: 7, tr: 'Sipariş {{orderId}} kilitli' } });
      assert.equal((await text.notify(a.url, [ERRORS])).status, 204);
      const output = await a.outputMatching(/remote texts could not be loaded again/, 5_000);
      assert.match(
        output,
        /"level":"error","logger":"leyyo\.common-i18n\.Texts","message":"remote texts could not be loaded again","fields":\{"source":"text server velo\.shop\.texts"\},"error":\{"name":"leyyo\.core\.DeveloperError","code":"leyyo\.i18n\.invalid-file".*"message":"text server velo\.shop\.texts: velo\.shop\.error\.OrderLockedError is not a text"/,
      );
      assert.equal((await messagesOf(a, 'tr'))[0], 'Bu sipariş kilitli');
      assert.equal((await messagesOf(a, 'en'))[0], 'This order is locked {{orderNo}}');
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t293] Leyyo: a notice signed with another secret is answered 401 and one whose data breaks the model 422; neither clears a text',
    async () => {
      const a = pods.of('pod-a');
      const before = await messagesOf(a, 'tr');
      text.set(ERRORS, { OrderLockedError: { en: 'Forged', tr: 'Sahte' } });
      const forged = await text.notify(a.url, [ERRORS], webhookSignature.createSecret());
      assert.equal(forged.status, 401);
      const refused = JSON.parse(forged.body) as { name: string; message: string };
      assert.deepEqual(
        [refused.name, refused.message],
        [
          'leyyo.webhook.signature.WebhookSignatureInvalidError',
          'Webhook signature does not match',
        ],
      );
      const broken = await text.post(a.url, {
        type: 'i18n.catalogs-changed',
        timestamp: new Date().toISOString(),
        data: { catalogs: ERRORS },
      });
      assert.equal(broken.status, 422);
      assert.equal(
        (JSON.parse(broken.body) as { message: string }).message,
        'The text notice ? is not valid at catalogs: a list of names',
      );
      await new Promise((resolve) => {
        setTimeout(resolve, 500);
      });
      assert.deepEqual(await messagesOf(a, 'tr'), before);
    },
    TEST_TIMEOUT_MS,
  );
});

describe('the text webhook next to @leyyo/security: Leyyo', () => {
  // The entry point stops before it listens, so it is run to its end here.
  test(
    '[nvl-t291] Leyyo: with @leyyo/security loaded for one @Public() route, the webhook of the README stops the start: its @VerifyWebhook is taken for a rule that needs @Authenticate',
    () => {
      const exit = spawnSync(process.execPath, ['dist/with-security.main.js'], {
        cwd: apps.folderOf('leyyo'),
        env: {
          ...process.env,
          DEPLOY_ENV: 'staging',
          TEXTS_WEBHOOK_SECRET: webhookSignature.createSecret(),
        },
        encoding: 'utf8',
        timeout: 20_000,
      });
      const output = `${exit.stdout}${exit.stderr}`;
      assert.equal(exit.status, 1);
      assert.match(output, /"message":"application start failed"/);
      assert.match(
        output,
        /"code":"leyyo\.security\.auth\.no-authentication","where":"TextChangeController".*"message":"TextChangeController checks the caller but does not authenticate the caller","params":\{"where":"TextChangeController","rule":"leyyo\.webhook\.receiver\.VerifyWebhook"/,
      );
    },
    TEST_TIMEOUT_MS,
  );
});
