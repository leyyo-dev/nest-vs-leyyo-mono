// nvl-1065, the row of @nestjs/webhooks 1.0.1, the official package (with the inbox of
// @nestjs/outbox 1.0.1): the scenarios of webhook.test.ts sent to `official/nest`, which verifies
// the push with `@VerifyWebhook('github')` on the raw body, as the chapter "Webhooks" sets it up.
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { createHmac, randomBytes } from 'node:crypto';
import type { ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps, official } from './apps.ts';

type Json = Record<string, unknown>;

const SETUP_TIMEOUT_MS = 60_000;
const TEST_TIMEOUT_MS = 30_000;
const SECRET = randomBytes(24).toString('base64url');
const ENV = { HOOKS_GITHUB_SECRET: SECRET };
const REFUSED = 'Webhook signature verification failed';

let leyyo: ShopApp;
let nest: ShopApp;
let noRaw: ShopApp;

beforeAll(async () => {
  [leyyo, nest, noRaw] = await Promise.all([
    apps.start('leyyo', 'main', ENV),
    official.start('nest', 'main', ENV),
    official.start('nest', 'no-raw.main', ENV),
  ]);
}, SETUP_TIMEOUT_MS);

afterAll(async () => {
  await Promise.all([leyyo, nest, noRaw].map((a) => a.stop()));
});

const PUSH = { ref: 'refs/heads/main', after: '6113728f27ae82c7b1a177c8d03f9e96e0adf246' };
/** As GitHub sends a push: indented JSON, a line break at its end. */
const PRETTY = `${JSON.stringify(PUSH, null, 2)}\n`;

const signatureOf = (body: string, secret = SECRET): string =>
  `sha256=${createHmac('sha256', secret).update(body).digest('hex')}`;

interface Answer {
  readonly status: number;
  readonly body: unknown;
}

/** Posts `body` as JSON with the given signature header (none when `undefined`) and delivery id. */
const deliver = async (
  app: ShopApp,
  path: string,
  body: string,
  signature: string | undefined,
  delivery = randomBytes(8).toString('hex'),
): Promise<Answer> => {
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    'x-github-event': 'push',
    'x-github-delivery': delivery,
  };
  if (signature !== undefined) {
    headers['x-hub-signature-256'] = signature;
  }
  const response = await fetch(`${app.url}${path}`, { method: 'POST', headers, body });
  const text = await response.text();
  return { status: response.status, body: text === '' ? undefined : (JSON.parse(text) as unknown) };
};

const pushesOf = async (app: ShopApp): Promise<number> =>
  ((await app.send({ method: 'GET', path: '/hooks/pushes' })).body as { count: number }).count;

const nameOf = (body: unknown): unknown => (body as Json | undefined)?.['name'];
const messageOf = (body: unknown): unknown => (body as Json | undefined)?.['message'];

/** A push whose commit is new to the run, signed over its bytes. */
const freshPush = (): { body: string; signature: string } => {
  const body = PRETTY.replace(PUSH.after, randomBytes(20).toString('hex'));
  return { body, signature: signatureOf(body) };
};

describe('webhook signatures, NestJS on @nestjs/webhooks', () => {
  test(
    '[nvl-t1074] a push signed over the bytes GitHub sends: 204 on Leyyo and on @VerifyWebhook of @nestjs/webhooks, which reads the raw body itself; with rawBody: true forgotten the official row answers 500 and logs an ERROR that names the option, where the hand-written guard answered 401 without a line',
    async () => {
      const signature = signatureOf(PRETTY);
      assert.deepEqual(
        {
          leyyo: (await deliver(leyyo, '/hooks/github', PRETTY, signature)).status,
          nest: (await deliver(nest, '/hooks/github', PRETTY, signature)).status,
          noRaw: (await deliver(noRaw, '/hooks/github', PRETTY, signature)).status,
        },
        { leyyo: 204, nest: 204, noRaw: 500 },
      );
      assert.match(
        noRaw.output,
        /ERROR \[WebhooksModule\] @VerifyWebhook\(\): the request has no raw body\. Create the application with `NestFactory\.create\(AppModule, \{ rawBody: true \}\)`/,
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t1075] one byte changed, another secret, no signature header: 401 on both, the handler not run; Leyyo names the cause (WebhookSignatureInvalidError, WebhookHeaderAbsentError), @nestjs/webhooks answers the same message for every case and keeps the reason for its verification-failed event, with no line in the log',
    async () => {
      const before = { leyyo: await pushesOf(leyyo), nest: await pushesOf(nest) };
      const changed = PRETTY.replace('refs/heads/main', 'refs/heads/mainx');
      const answers = [];
      for (const app of [leyyo, nest]) {
        answers.push(await deliver(app, '/hooks/github', changed, signatureOf(PRETTY)));
        answers.push(await deliver(app, '/hooks/github', PRETTY, signatureOf(PRETTY, 'other')));
        answers.push(await deliver(app, '/hooks/github', PRETTY, undefined));
      }
      assert.deepEqual(
        answers.map((a) => [a.status, nameOf(a.body) ?? messageOf(a.body)]),
        [
          [401, 'leyyo.webhook.signature.WebhookSignatureInvalidError'],
          [401, 'leyyo.webhook.signature.WebhookSignatureInvalidError'],
          [401, 'leyyo.webhook.signature.WebhookHeaderAbsentError'],
          [401, REFUSED],
          [401, REFUSED],
          [401, REFUSED],
        ],
      );
      assert.deepEqual({ leyyo: await pushesOf(leyyo), nest: await pushesOf(nest) }, before);
      assert.doesNotMatch(nest.output, /ERROR|WARN/);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t1076] a redelivery (the same X-GitHub-Delivery) runs once on both; a replay with a new delivery header runs once on Leyyo, twice on the default receiver of @nestjs/webhooks (its id is the unsigned header) and once on the receiver whose id is read from the signed body, as the chapter advises for GitHub',
    async () => {
      const count = async (app: ShopApp, path: string, sameDelivery: boolean): Promise<number> => {
        const { body, signature } = freshPush();
        const before = await pushesOf(app);
        const delivery = randomBytes(8).toString('hex');
        const statuses = [
          (await deliver(app, path, body, signature, sameDelivery ? delivery : undefined)).status,
          (await deliver(app, path, body, signature, sameDelivery ? delivery : undefined)).status,
        ];
        assert.deepEqual(statuses, [204, 204]);
        return (await pushesOf(app)) - before;
      };
      assert.deepEqual(
        {
          leyyoRedelivery: await count(leyyo, '/hooks/github', true),
          leyyoReplay: await count(leyyo, '/hooks/github', false),
          nestRedelivery: await count(nest, '/hooks/github', true),
          nestReplay: await count(nest, '/hooks/github', false),
          nestSignedIdReplay: await count(nest, '/hooks/github-signed-id', false),
        },
        {
          leyyoRedelivery: 1,
          leyyoReplay: 1,
          nestRedelivery: 1,
          nestReplay: 2,
          nestSignedIdReplay: 1,
        },
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t1077] NODE_ENV=production with the ids in memory: @nestjs/outbox refuses the start (no store for `inbox`, named with the stores to register) unless allowInMemoryStorage: true; Leyyo starts with attachMemory given a reason and warns leyyo.webhook.receiver.memory.exception',
    async () => {
      const production = { ...ENV, NODE_ENV: 'production' };
      const refused = await official.start('nest', 'main', production).then(
        async (app) => {
          await app.stop();
          return '';
        },
        (e: unknown) => String(e),
      );
      assert.match(refused, /did not start/);
      assert.match(
        refused,
        /OutboxStorage: no store is registered for `inbox` \(OutboxInboxStore\), and NODE_ENV is "production"/,
      );
      const started = await apps.start('leyyo', 'main', production);
      try {
        assert.match(started.output, /leyyo\.webhook\.receiver\.memory\.exception/);
        const { body, signature } = freshPush();
        assert.equal((await deliver(started, '/hooks/github', body, signature)).status, 204);
      } finally {
        await started.stop();
      }
    },
    SETUP_TIMEOUT_MS,
  );
});
