// A13, the raw body next to the parsed JSON for a webhook signature: a GitHub push, signed with
// HMAC-SHA256 over the bytes GitHub sends (`X-Hub-Signature-256`). Leyyo: `@VerifyWebhook` of
// `@leyyo/webhook-receiver`. NestJS: the raw body chapter (`rawBody: true`, `RawBodyRequest`)
// and a guard that checks the HMAC, as a developer writes it; next to it the same guard over
// `JSON.stringify(request.body)`, and the guard of the chapter with `rawBody: true` forgotten,
// which strict TypeScript makes refuse a call without a raw body.
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { createHmac, randomBytes } from 'node:crypto';
import type { ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';

type Json = Record<string, unknown>;

const SETUP_TIMEOUT_MS = 60_000;
const TEST_TIMEOUT_MS = 30_000;
const SECRET = randomBytes(24).toString('base64url');
const ENV = { HOOKS_GITHUB_SECRET: SECRET };

let leyyo: ShopApp;
let nest: ShopApp;
let nestNoRaw: ShopApp;

beforeAll(async () => {
  [leyyo, nest, nestNoRaw] = await Promise.all([
    apps.start('leyyo', 'main', ENV),
    apps.start('nest', 'main', ENV),
    apps.start('nest', 'no-raw.main', ENV),
  ]);
}, SETUP_TIMEOUT_MS);

afterAll(async () => {
  await Promise.all([leyyo, nest, nestNoRaw].map((a) => a.stop()));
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

/** Posts `body` as JSON with the given signature header (none when `undefined`). */
const deliver = async (
  app: ShopApp,
  path: string,
  body: string,
  signature: string | undefined,
): Promise<Answer> => {
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    'x-github-event': 'push',
    'x-github-delivery': randomBytes(8).toString('hex'),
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

describe('webhook signatures', () => {
  test(
    '[nvl-t1001] a push signed over the bytes GitHub sends (indented JSON): 204 on Leyyo and on NestJS with rawBody; the guard over JSON.stringify(body) refuses it (401), and passes only a body that is written as JSON.stringify writes it; the guard of the chapter without rawBody: true refuses every push (401, no line in the log)',
    async () => {
      const signature = signatureOf(PRETTY);
      const compact = JSON.stringify(PUSH);
      assert.deepEqual(
        {
          leyyo: (await deliver(leyyo, '/hooks/github', PRETTY, signature)).status,
          nest: (await deliver(nest, '/hooks/github', PRETTY, signature)).status,
          nestParsed: (await deliver(nest, '/hooks/github-parsed', PRETTY, signature)).status,
          nestParsedCompact: (
            await deliver(nest, '/hooks/github-parsed', compact, signatureOf(compact))
          ).status,
          nestNoRaw: (await deliver(nestNoRaw, '/hooks/github', PRETTY, signature)).status,
        },
        { leyyo: 204, nest: 204, nestParsed: 401, nestParsedCompact: 204, nestNoRaw: 401 },
      );
      assert.doesNotMatch(nestNoRaw.output, /ERROR|WARN/);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t1002] one byte of the body changed after the signature, and a body signed with another secret: 401 on both, the handler not run; Leyyo names leyyo.webhook.signature.WebhookSignatureInvalidError, NestJS answers the message of its guard',
    async () => {
      const before = { leyyo: await pushesOf(leyyo), nest: await pushesOf(nest) };
      const changed = PRETTY.replace('refs/heads/main', 'refs/heads/mainx');
      const answers = [
        await deliver(leyyo, '/hooks/github', changed, signatureOf(PRETTY)),
        await deliver(leyyo, '/hooks/github', PRETTY, signatureOf(PRETTY, 'another-secret')),
        await deliver(nest, '/hooks/github', changed, signatureOf(PRETTY)),
        await deliver(nest, '/hooks/github', PRETTY, signatureOf(PRETTY, 'another-secret')),
      ];
      assert.deepEqual(
        answers.map((a) => [a.status, nameOf(a.body) ?? messageOf(a.body)]),
        [
          [401, 'leyyo.webhook.signature.WebhookSignatureInvalidError'],
          [401, 'leyyo.webhook.signature.WebhookSignatureInvalidError'],
          [401, 'Invalid signature'],
          [401, 'Invalid signature'],
        ],
      );
      assert.deepEqual({ leyyo: await pushesOf(leyyo), nest: await pushesOf(nest) }, before);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t1003] no signature header: 401 on both; Leyyo names leyyo.webhook.signature.WebhookHeaderAbsentError, NestJS answers the message of its guard',
    async () => {
      const answers = [
        await deliver(leyyo, '/hooks/github', PRETTY, undefined),
        await deliver(nest, '/hooks/github', PRETTY, undefined),
      ];
      assert.deepEqual(
        answers.map((a) => [a.status, nameOf(a.body) ?? messageOf(a.body)]),
        [
          [401, 'leyyo.webhook.signature.WebhookHeaderAbsentError'],
          [401, 'Invalid signature'],
        ],
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t1004] the same signed push delivered twice (a redelivery): Leyyo runs the handler once and answers both 204; NestJS runs it twice, as nothing in the chapter keeps the deliveries',
    async () => {
      const body = PRETTY.replace(PUSH.after, '0d1a26e67d8f5eaf1f6ba5c57fc3c7d91ac0fd1c');
      const signature = signatureOf(body);
      const before = { leyyo: await pushesOf(leyyo), nest: await pushesOf(nest) };
      const statuses = [];
      for (const app of [leyyo, leyyo, nest, nest]) {
        statuses.push((await deliver(app, '/hooks/github', body, signature)).status);
      }
      assert.deepEqual(statuses, [204, 204, 204, 204]);
      assert.deepEqual(
        {
          leyyo: (await pushesOf(leyyo)) - before.leyyo,
          nest: (await pushesOf(nest)) - before.nest,
        },
        { leyyo: 1, nest: 2 },
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t1005] Leyyo with @leyyo/security loaded and @Public() next to @VerifyWebhook, as the README of @leyyo/webhook-receiver says: the application starts and a signed push is a 204, a forged one a 401 (since @leyyo/security 2.0.49; before, the start failed with leyyo.security.auth.no-authentication, as nvl-t291 found for the text webhook); NestJS has no such check',
    async () => {
      const secured = await apps.start('leyyo', 'with-security.main', ENV);
      try {
        assert.doesNotMatch(secured.output, /leyyo\.security\.auth\.no-authentication/);
        const signed = await deliver(secured, '/hooks/github', PRETTY, signatureOf(PRETTY));
        assert.equal(signed.status, 204);
        const forged = await deliver(secured, '/hooks/github', PRETTY, signatureOf(PRETTY, 'x'));
        assert.equal(forged.status, 401);
      } finally {
        await secured.stop();
      }
    },
    TEST_TIMEOUT_MS,
  );
});
