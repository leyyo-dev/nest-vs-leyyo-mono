// Part B, side by side: bodies made to exhaust a server, against each side's defaults and then
// with its limits set. Every cell is measured `REPEATS` times on a fresh process, one process at a
// time; the tests assert what was answered and orders of magnitude, never a single timing.
import { afterAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { apps } from './apps.ts';
import {
  bodies,
  cellOf,
  DEFAULT_BODY_LIMIT_BYTES,
  assertLead,
  LEYYO,
  NEST,
  send,
  writeResults,
  type Cell,
} from './hostile.ts';

/** The time limit of a scenario: up to nine cells of five fresh processes each. */
const TEST_TIMEOUT_MS = 420_000;

/** The reason of the one problem of a Leyyo validation answer, with its path. */
const reasonOf = (cell: Cell): string => {
  const body = cell.samples[0]?.body ?? '';
  return `${/"path":"([^"]*)"/.exec(body)?.[1] ?? ''}: ${/"reason":"([^"]*)"/.exec(body)?.[1] ?? ''}`;
};

/** Every sample of the cell was answered the status, and the process went on answering. */
const assertAnswered = (cell: Cell, status: number): void => {
  assert.deepEqual(cell.statuses, [status], `${cell.framework}, ${cell.setup}, ${cell.body}`);
  assert.equal(cell.survives, true, `${cell.framework}, ${cell.setup}, ${cell.body}`);
};

/** One line per cell, shown when the test fails and kept in the results file otherwise. */
const report = (...cells: readonly Cell[]): void => {
  for (const cell of cells) {
    console.info(
      `${cell.body} ${cell.framework} [${cell.setup}] ${cell.statuses.join('/')}`,
      `ms ${String(cell.ms.median)} (${String(cell.ms.min)}-${String(cell.ms.max)})`,
      `ping ${String(cell.maxPingMs.median)} (${String(cell.maxPingMs.min)}-${String(cell.maxPingMs.max)})`,
      `cpu ${String(cell.cpuMs.median)} peak ${String(cell.peakRssMb.median)}`,
    );
  }
};

afterAll(() => {
  writeResults();
});

describe('the body limit', () => {
  test(
    '[nvl-t216] a valid order padded to exactly the default body limit is taken and one byte more is answered 413, on both sides: 1,048,576 bytes on Leyyo, 102,400 on NestJS',
    async () => {
      const outcomes: Record<string, unknown> = {};
      for (const framework of ['leyyo', 'nest'] as const) {
        const limit = DEFAULT_BODY_LIMIT_BYTES[framework];
        const app = await apps.start(framework, 'dos.main');
        try {
          const atLimit = await send(app, 'POST', '/orders', bodies.padded(limit));
          const over = await send(app, 'POST', '/orders', bodies.padded(limit + 1));
          const after = await send(app, 'POST', '/orders', bodies.padded(200));
          outcomes[framework] = { atLimit: atLimit.status, over: over.status, text: over.text };
          assert.equal(atLimit.status, 201);
          assert.equal(over.status, 413);
          assert.equal(after.status, 201);
        } finally {
          await app.stop();
        }
      }
      const leyyo = outcomes['leyyo'] as { text: string };
      const nest = outcomes['nest'] as { text: string };
      assert.match(leyyo.text, /"name":"leyyo\.http\.BodyTooLargeError"/);
      assert.match(leyyo.text, /"message":"The request body is larger than 1048576 bytes"/);
      assert.equal(nest.text, '{"statusCode":413,"message":"request entity too large"}');
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t217] the largest array and the most keys that fit each default body limit (1 MiB on Leyyo, 100 KB on NestJS): Leyyo answers both 422 at its input limits, NestJS takes both with 201',
    async () => {
      const array = {
        leyyo: await cellOf(
          'array within the default limit',
          'leyyo',
          LEYYO.defaults,
          bodies.arrayWithin(DEFAULT_BODY_LIMIT_BYTES.leyyo),
        ),
        nest: await cellOf(
          'array within the default limit',
          'nest',
          NEST.defaults,
          bodies.arrayWithin(DEFAULT_BODY_LIMIT_BYTES.nest),
        ),
      };
      const keys = {
        leyyo: await cellOf(
          'keys within the default limit',
          'leyyo',
          LEYYO.defaults,
          bodies.keysWithin(DEFAULT_BODY_LIMIT_BYTES.leyyo),
        ),
        nest: await cellOf(
          'keys within the default limit',
          'nest',
          NEST.defaults,
          bodies.keysWithin(DEFAULT_BODY_LIMIT_BYTES.nest),
        ),
      };
      report(array.leyyo, array.nest, keys.leyyo, keys.nest);
      assertAnswered(array.leyyo, 422);
      assert.equal(reasonOf(array.leyyo), '$.tags: more than 10000 items');
      assertAnswered(array.nest, 201);
      const sent = JSON.parse(bodies.arrayWithin(DEFAULT_BODY_LIMIT_BYTES.nest).toString()) as {
        tags: string[];
      };
      assert.ok(sent.tags.length > 25_000);
      assert.equal(
        array.nest.samples[0]?.body,
        `{"bikeId":"gravel-one","tagCount":${String(sent.tags.length)},"optionCount":0,"partDepth":0}`,
      );
      assertAnswered(keys.leyyo, 422);
      assert.equal(reasonOf(keys.leyyo), '$: more than 1000 keys');
      assertAnswered(keys.nest, 201);
      assert.ok(array.leyyo.bodyBytes <= DEFAULT_BODY_LIMIT_BYTES.leyyo);
      assert.ok(keys.leyyo.bodyBytes <= DEFAULT_BODY_LIMIT_BYTES.leyyo);
      assert.ok(array.nest.bodyBytes <= DEFAULT_BODY_LIMIT_BYTES.nest);
      assert.ok(keys.nest.bodyBytes <= DEFAULT_BODY_LIMIT_BYTES.nest);
    },
    TEST_TIMEOUT_MS,
  );
});

describe('bodies made to exhaust a server', () => {
  test(
    '[nvl-t218] an array of 1,000,000 items (4.0 MB): both defaults answer 413 before parsing; with the body limit raised Leyyo answers 422 at 10,000 items and NestJS takes it with 201; @ArrayMaxSize(50) answers 400 after the same work',
    async () => {
      const body = bodies.array();
      const leyyo = {
        defaults: await cellOf('array', 'leyyo', LEYYO.defaults, body),
        raised: await cellOf('array', 'leyyo', LEYYO.raised, body),
        tight: await cellOf('array', 'leyyo', LEYYO.tight, body),
      };
      const nest = {
        defaults: await cellOf('array', 'nest', NEST.defaults, body),
        raised: await cellOf('array', 'nest', NEST.raised, body),
        whitelist: await cellOf('array', 'nest', NEST.whitelist, body),
        forbid: await cellOf('array', 'nest', NEST.forbid, body),
        limited: await cellOf('array', 'nest', NEST.limited, body),
      };
      report(...Object.values(leyyo), ...Object.values(nest));
      assertAnswered(leyyo.defaults, 413);
      assertAnswered(nest.defaults, 413);
      assertAnswered(leyyo.raised, 422);
      assert.equal(reasonOf(leyyo.raised), '$.tags: more than 10000 items');
      // The message says the limit too, since `@leyyo/core` 2.0.194 (only `params.reason` did).
      assert.match(
        leyyo.raised.samples[0]?.body ?? '',
        /"message":"Expected Array<…> at \$\.tags, got array \(more than 10000 items\)"/,
      );
      assertAnswered(leyyo.tight, 422);
      assert.equal(reasonOf(leyyo.tight), '$.tags: more than 50 items');
      for (const cell of [nest.raised, nest.whitelist, nest.forbid]) {
        assertAnswered(cell, 201);
        assert.match(cell.samples[0]?.body ?? '', /"tagCount":1000000/);
      }
      assertAnswered(nest.limited, 400);
      assert.match(
        nest.limited.samples[0]?.body ?? '',
        /tags must contain no more than 50 elements/,
      );
      // The decorator refuses the body but saves no work: the same order of magnitude as taking it.
      assert.ok(nest.limited.ms.median > nest.raised.ms.median / 3);
      // With the limit raised NestJS works longer on it than Leyyo, beyond the spread.
      assertLead(
        'nest.raised.ms against leyyo.raised.ms',
        nest.raised.ms,
        leyyo.raised.ms,
        'leyyo',
      );
      assertLead(
        'nest.raised.cpuMs against leyyo.raised.cpuMs',
        nest.raised.cpuMs,
        leyyo.raised.cpuMs,
        'leyyo',
      );
      assertLead(
        'nest.raised.peakRssMb against leyyo.raised.peakRssMb',
        nest.raised.peakRssMb,
        leyyo.raised.peakRssMb,
        'leyyo',
      );
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t219] a free object nested 10,000 levels deep (60 KB, under both body limits): Leyyo answers 422 in 680 bytes, sooner than NestJS beyond the spread, and its one problem names the level where the limit was passed ($.options.a×64, "deeper than 64 levels" in the message; 8 with INPUT_MAX_DEPTH=8); 64 levels pass and 65 do not; NestJS answers 500 with a RangeError in its log in every setup; both go on answering',
    async () => {
      const body = bodies.deepFree();
      const leyyo = {
        defaults: await cellOf('deep, free object', 'leyyo', LEYYO.defaults, body),
        raised: await cellOf('deep, free object', 'leyyo', LEYYO.raised, body),
        tight: await cellOf('deep, free object', 'leyyo', LEYYO.tight, body),
      };
      const nest = {
        defaults: await cellOf('deep, free object', 'nest', NEST.defaults, body),
        raised: await cellOf('deep, free object', 'nest', NEST.raised, body),
        whitelist: await cellOf('deep, free object', 'nest', NEST.whitelist, body),
        forbid: await cellOf('deep, free object', 'nest', NEST.forbid, body),
      };
      report(...Object.values(leyyo), ...Object.values(nest));
      // Since `@leyyo/core` 2.0.160 the depth limit reaches an `unknown` value too (up to 2.0.159
      // the object was handed to the handler with 201 in every setup). On `@leyyo/core` 2.0.194
      // the one problem names the level where the limit was passed (it named the first level,
      // `$.options.a`, before) and its message says the reason (only `params.reason` did).
      for (const cell of [leyyo.defaults, leyyo.raised]) {
        assertAnswered(cell, 422);
        assert.equal(reasonOf(cell), '$.options.a×64: deeper than 64 levels');
        assert.match(
          cell.samples[0]?.body ?? '',
          /"items":\[\{"name":"leyyo\.core\.TypeMismatchError","message":"Expected unknown at \$\.options\.a×64, got object \(deeper than 64 levels\)","params":\{"path":"\$\.options\.a×64","expected":"unknown","actual":"object","reason":"deeper than 64 levels"\}\}\]/,
        );
        // The answer does not grow with the body: 680 bytes for 60 KB.
        assert.deepEqual(
          cell.samples.map((s) => s.answerBytes),
          cell.samples.map(() => 680),
        );
        assert.deepEqual(cell.samples[0]?.errors, []);
      }
      assertAnswered(leyyo.tight, 422);
      assert.equal(reasonOf(leyyo.tight), '$.options.a×8: deeper than 8 levels');
      assert.match(
        leyyo.tight.samples[0]?.body ?? '',
        /"message":"Expected unknown at \$\.options\.a×8, got object \(deeper than 8 levels\)"/,
      );
      assert.deepEqual(leyyo.tight.samples[0]?.errors, []);
      for (const cell of Object.values(nest)) {
        assertAnswered(cell, 500);
        assert.equal(cell.samples[0]?.body, '{"statusCode":500,"message":"Internal server error"}');
        assert.match(
          cell.samples[0].errors.join('\n'),
          /ERROR \[ExceptionsHandler\] RangeError: Maximum call stack size exceeded/,
        );
      }
      // Leyyo's refusal costs less than NestJS's stack overflow, beyond the spread, in each setup
      // both have.
      assertLead(
        'nest.defaults.ms against leyyo.defaults.ms',
        nest.defaults.ms,
        leyyo.defaults.ms,
        'leyyo',
      );
      assertLead(
        'nest.raised.ms against leyyo.raised.ms',
        nest.raised.ms,
        leyyo.raised.ms,
        'leyyo',
      );
      assertLead(
        'nest.defaults.cpuMs against leyyo.defaults.cpuMs',
        nest.defaults.cpuMs,
        leyyo.defaults.cpuMs,
        'leyyo',
      );
      // Where the limit is: 64 objects one inside the other below `options` are taken, 65 are not.
      const app = await apps.start('leyyo', 'dos.main');
      try {
        const atLimit = await send(app, 'POST', '/orders', bodies.deepFree(64));
        const over = await send(app, 'POST', '/orders', bodies.deepFree(65));
        assert.equal(atLimit.status, 201, atLimit.text);
        assert.equal(
          atLimit.text,
          '{"bikeId":"gravel-one","tagCount":0,"optionCount":1,"partDepth":0}',
        );
        assert.equal(over.status, 422);
        assert.match(over.text, /"reason":"deeper than 64 levels"/);
      } finally {
        await app.stop();
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t220] a typed field nested 10,000 levels deep (90 KB, under both body limits): Leyyo answers 422 in 1,096 bytes, sooner than NestJS beyond the spread, and its one problem names the first part past the limit ($.part×65, "deeper than 64 levels" in the message; $.part×9 with INPUT_MAX_DEPTH=8); 64 parts pass and 65 do not, as in a free object; NestJS answers 500 with a RangeError in its log in every setup; both go on answering',
    async () => {
      const body = bodies.deepTyped();
      const leyyo = {
        defaults: await cellOf('deep, typed field', 'leyyo', LEYYO.defaults, body),
        raised: await cellOf('deep, typed field', 'leyyo', LEYYO.raised, body),
        tight: await cellOf('deep, typed field', 'leyyo', LEYYO.tight, body),
      };
      const nest = {
        defaults: await cellOf('deep, typed field', 'nest', NEST.defaults, body),
        raised: await cellOf('deep, typed field', 'nest', NEST.raised, body),
        whitelist: await cellOf('deep, typed field', 'nest', NEST.whitelist, body),
        forbid: await cellOf('deep, typed field', 'nest', NEST.forbid, body),
      };
      report(...Object.values(leyyo), ...Object.values(nest));
      for (const cell of [leyyo.defaults, leyyo.raised]) {
        assertAnswered(cell, 422);
        assert.equal(reasonOf(cell), '$.part×65: deeper than 64 levels');
        // One problem, the first part past the limit, since `@leyyo/core` 2.0.195 (up to 2.0.194
        // a second problem came before it, for the `name` that the 64th part did not send).
        assert.match(
          cell.samples[0]?.body ?? '',
          /"items":\[\{"name":"leyyo\.core\.TypeMismatchError","message":"Expected velo\.shop\.Part \| undefined at \$\.part×65, got object \(deeper than 64 levels\)","params":\{"path":"\$\.part×65","expected":"velo\.shop\.Part \| undefined","actual":"object","reason":"deeper than 64 levels"\}\}\],"status":422,/,
        );
        // The answer does not grow with the body: 1,096 bytes for 90 KB.
        assert.deepEqual(
          cell.samples.map((s) => s.answerBytes),
          cell.samples.map(() => 1096),
        );
        assert.deepEqual(cell.samples[0]?.errors, []);
      }
      assertAnswered(leyyo.tight, 422);
      assert.equal(reasonOf(leyyo.tight), '$.part×9: deeper than 8 levels');
      assert.match(
        leyyo.tight.samples[0]?.body ?? '',
        /"items":\[\{"name":"leyyo\.core\.TypeMismatchError","message":"Expected velo\.shop\.Part \| undefined at \$\.part×9, got object \(deeper than 8 levels\)","params":\{"path":"\$\.part×9","expected":"velo\.shop\.Part \| undefined","actual":"object","reason":"deeper than 8 levels"\}\}\],"status":422,/,
      );
      assert.deepEqual(
        leyyo.tight.samples.map((s) => s.answerBytes),
        leyyo.tight.samples.map(() => 534),
      );
      assert.deepEqual(leyyo.tight.samples[0]?.errors, []);
      for (const cell of Object.values(nest)) {
        assertAnswered(cell, 500);
        assert.match(
          cell.samples[0]?.errors.join('\n') ?? '',
          /ERROR \[ExceptionsHandler\] RangeError: Maximum call stack size exceeded/,
        );
      }
      assertLead(
        'nest.defaults.ms against leyyo.defaults.ms',
        nest.defaults.ms,
        leyyo.defaults.ms,
        'leyyo',
      );
      assertLead(
        'nest.raised.ms against leyyo.raised.ms',
        nest.raised.ms,
        leyyo.raised.ms,
        'leyyo',
      );
      assertLead(
        'nest.defaults.cpuMs against leyyo.defaults.cpuMs',
        nest.defaults.cpuMs,
        leyyo.defaults.cpuMs,
        'leyyo',
      );
      // Where the limit is, since `@leyyo/core` 2.0.195: 64 parts one inside the other are taken,
      // 65 are not, as in a free object (up to 2.0.194: 63 and 64). A field of the 64th part, a
      // level deeper, adds nothing: sent as a text it is taken, not sent it is not counted.
      const app = await apps.start('leyyo', 'dos.main');
      try {
        const atLimit = await send(app, 'POST', '/orders', bodies.deepTyped(64));
        const named = await send(app, 'POST', '/orders', bodies.deepTyped(64, '{"name":"hub"}'));
        const over = await send(app, 'POST', '/orders', bodies.deepTyped(65));
        const taken = '{"bikeId":"gravel-one","tagCount":0,"optionCount":0,"partDepth":64}';
        assert.equal(atLimit.status, 201, atLimit.text);
        assert.equal(atLimit.text, taken);
        assert.equal(named.status, 201, named.text);
        assert.equal(named.text, taken);
        assert.equal(over.status, 422);
        const path = `$${'.part'.repeat(65)}`;
        assert.equal(
          over.text.slice(over.text.indexOf('"items":'), over.text.indexOf(',"status":')),
          `"items":[{"name":"leyyo.core.TypeMismatchError","message":"Expected velo.shop.Part | undefined at ${path}, got object (deeper than 64 levels)","params":{"path":"${path}","expected":"velo.shop.Part | undefined","actual":"object","reason":"deeper than 64 levels"}}]`,
        );
        assert.equal(Buffer.byteLength(over.text), 1096);
      } finally {
        await app.stop();
      }
    },
    TEST_TIMEOUT_MS,
  );

  test(
    '[nvl-t221] an object with 100,000 keys (0.85 MB): the NestJS default answers 413 before parsing, the Leyyo default 422 at 1,000 keys; with the body limit raised NestJS works on it for seconds with its event loop blocked, Leyyo answers 422 at least five times sooner',
    async () => {
      const body = bodies.keys();
      const leyyo = {
        defaults: await cellOf('keys', 'leyyo', LEYYO.defaults, body),
        raised: await cellOf('keys', 'leyyo', LEYYO.raised, body),
        tight: await cellOf('keys', 'leyyo', LEYYO.tight, body),
      };
      const nest = {
        defaults: await cellOf('keys', 'nest', NEST.defaults, body),
        raised: await cellOf('keys', 'nest', NEST.raised, body),
        whitelist: await cellOf('keys', 'nest', NEST.whitelist, body),
        forbid: await cellOf('keys', 'nest', NEST.forbid, body),
      };
      report(...Object.values(leyyo), ...Object.values(nest));
      assert.ok(body.length < DEFAULT_BODY_LIMIT_BYTES.leyyo);
      assertAnswered(nest.defaults, 413);
      for (const cell of [leyyo.defaults, leyyo.raised]) {
        assertAnswered(cell, 422);
        assert.equal(reasonOf(cell), '$: more than 1000 keys');
        assert.match(
          cell.samples[0]?.body ?? '',
          /"message":"Expected velo\.shop\.NewOrder at \$, got object \(more than 1000 keys\)"/,
        );
      }
      assertAnswered(leyyo.tight, 422);
      assert.equal(reasonOf(leyyo.tight), '$: more than 50 keys');
      // The default pipe keeps the keys, whitelist strips them: both answer 201 after the work.
      assertAnswered(nest.raised, 201);
      assertAnswered(nest.whitelist, 201);
      // forbidNonWhitelisted answers one message per key.
      assertAnswered(nest.forbid, 400);
      assert.match(
        nest.forbid.samples[0]?.body ?? '',
        /^\{"message":\["property 0 should not exist",/,
      );
      assert.ok((nest.forbid.samples[0]?.answerBytes ?? 0) > 900_000);
      for (const cell of [nest.raised, nest.whitelist, nest.forbid]) {
        assert.ok(
          cell.ms.min > 5 * leyyo.raised.ms.max,
          `${cell.setup}: ${String(cell.ms.min)} ms`,
        );
        // The trivial GET waited as long as the body took: the event loop was blocked.
        assert.ok(cell.maxPingMs.min > cell.ms.min / 2, `${cell.setup}: ping`);
        assertLead(
          'cell.cpuMs against leyyo.raised.cpuMs',
          cell.cpuMs,
          leyyo.raised.cpuMs,
          'leyyo',
        );
      }
    },
    TEST_TIMEOUT_MS,
  );
});
