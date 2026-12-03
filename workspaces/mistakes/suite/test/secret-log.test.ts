// Mistake 7, side by side: a debugging line that logs a login was left in, once with the input
// as an object and once with the password written into the text.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { loggedFieldsOf, post, runOf, SECRET, TEST_TIMEOUT_MS } from './runs.ts';

const LOGIN = { user: 'ada', password: SECRET };
const requests = [post('/logins', LOGIN), post('/logins/text', LOGIN)];
const SECRET_PATTERN = /Foobar123!!/g;

describe('a secret in a log call', () => {
  test(
    "[nvl-t115] mistake 7: NestJS's default logger writes the password in clear both times; Leyyo masks the password key and writes the one in the text in clear",
    async () => {
      const [nest, leyyo] = await Promise.all([
        runOf('nest', 'secret-log.main', { requests, logged: /login of ada/ }),
        runOf('leyyo', 'secret-log.main', { requests, logged: /login of ada/ }),
      ]);
      assert.deepEqual(
        nest.replies.map((r) => r.status),
        [201, 201],
      );
      assert.match(nest.output, /LOG \[LoginsController\] Object\(3\) \{/);
      assert.match(nest.output, / {2}password: 'Foobar123!!'/);
      assert.match(nest.output, /LOG \[LoginsController\] login of ada with Foobar123!!/);
      assert.equal(nest.output.match(SECRET_PATTERN)?.length, 2);

      assert.deepEqual(
        leyyo.replies.map((r) => r.status),
        [201, 201],
      );
      assert.deepEqual(loggedFieldsOf(leyyo.output, 'login'), {
        user: 'ada',
        password: '[Redacted]',
      });
      assert.match(leyyo.output, /"message":"login of ada with Foobar123!!"/);
      assert.equal(leyyo.output.match(SECRET_PATTERN)?.length, 1);
      // Neither says anything about it: the line is an ordinary one.
      assert.doesNotMatch(leyyo.output, /developer warning|"level":"error"/);
      assert.doesNotMatch(nest.output, /ERROR|WARN/);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t116] mistake 7 with nestjs-pino: without `redact` the password and the Authorization header are in clear; with the paths listed both are [Redacted], the one in the text stays',
    async () => {
      const withHeader = [
        { ...post('/logins', LOGIN), headers: { Authorization: `Bearer ${SECRET}` } },
        post('/logins/text', LOGIN),
      ];
      const [plain, redacting] = await Promise.all([
        runOf('nest', 'secret-log-pino.main', { requests: withHeader, logged: /login of ada/ }),
        runOf('nest', 'secret-log-pino.main', {
          env: { SHOP_LOG_REDACT: 'true' },
          requests: withHeader,
          logged: /login of ada/,
        }),
      ]);
      assert.match(plain.output, /"msg":"login","user":"ada","password":"Foobar123!!"/);
      assert.match(plain.output, /"authorization":"Bearer Foobar123!!"/);
      assert.match(plain.output, /"msg":"login of ada with Foobar123!!"/);

      assert.match(redacting.output, /"msg":"login","user":"ada","password":"\[Redacted\]"/);
      assert.match(redacting.output, /"authorization":"\[Redacted\]"/);
      assert.doesNotMatch(redacting.output, /Bearer Foobar123!!|"password":"Foobar123!!"/);
      assert.match(redacting.output, /"msg":"login of ada with Foobar123!!"/);
      assert.equal(redacting.output.match(SECRET_PATTERN)?.length, 1);
    },
    TEST_TIMEOUT_MS,
  );
});
