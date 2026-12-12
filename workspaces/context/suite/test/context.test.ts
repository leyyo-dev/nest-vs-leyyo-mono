// The context of a call across two services: what each hop of each row knew about the call that
// reached it. `beforeAll` runs the calls against every row once; the tests read what came back.
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { Kafka, logLevel, type Admin } from 'kafkajs';
import pg from 'pg';
import { runName } from '@leyyo/nest-vs-leyyo-shared/testing';
import {
  constructionsOf,
  fixturesOf,
  graphql,
  order,
  startPair,
  stopPair,
  track,
  type Pair,
  type Row,
  type Seen,
  type Step,
} from './rows.ts';

/** What a row showed: one step per call, the counts of the constructed classes, the output. */
interface Shown {
  readonly order: Step;
  readonly track?: Step;
  readonly graphql?: Step;
  readonly ghost?: Step;
  readonly none: Step;
  readonly malformed: Step;
  readonly long: Step;
  /** The counts of the orders and the stock service after the first order, then after all four. */
  readonly constructions: readonly (readonly [Record<string, number>, Record<string, number>])[];
  readonly ordersOutput: string;
  readonly stockOutput: string;
}

const BROKERS = process.env['BROKER_KAFKA_BROKERS'];
const HOST = process.env['SQL_POSTGRES_HOST'];
/** The group of the Leyyo listener; the application does not choose its name. */
const LEYYO_GROUP = 'nest-vs-leyyo-context-leyyo.orders';
const MALFORMED = 'nvl "722" <b>';
const LONG = 'x'.repeat(2000);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const NEST_ROWS: readonly Row[] = ['hand', 'scoped', 'cls'];
const FULL_NEST_ROWS: readonly Row[] = ['hand', 'cls'];
const run = runName();
const shown = new Map<string, Shown>();
let trusted: Step | undefined;
/** The order of the bike nobody sells, on the Leyyo pair that trusts its HTTP callers. */
let trustedGhost: Step | undefined;
/** The Leyyo pair started with `LOG_LEVEL=debug`: the two calls whose id is not taken. */
let debugged:
  | {
      readonly malformed: Step;
      readonly long: Step;
      readonly output: string;
      readonly stock: string;
    }
  | undefined;
let admin: Admin;
let pool: pg.Pool;

/** Runs every call of the topic against a pair, one after the other. */
const show = async (pair: Pair): Promise<Shown> => {
  const { row } = pair;
  const count = async (): Promise<readonly [Record<string, number>, Record<string, number>]> =>
    row === 'leyyo'
      ? [{}, {}]
      : [await constructionsOf(pair.orders), await constructionsOf(pair.stock)];
  const first = await order(pair, `nvl-corr-${row}`);
  const afterFirst = await count();
  const isFull = row !== 'scoped';
  const tracked = isFull ? await track(pair, `nvl-ws-${row}`) : undefined;
  const queried = isFull ? await graphql(pair, `nvl-gql-${row}`) : undefined;
  const ghost = isFull ? await order(pair, `nvl-ghost-${row}`, 'ghost') : undefined;
  const none = await order(pair);
  const malformed = await order(pair, MALFORMED);
  const long = await order(pair, LONG);
  return {
    order: first,
    ...(tracked === undefined ? {} : { track: tracked }),
    ...(queried === undefined ? {} : { graphql: queried }),
    ...(ghost === undefined ? {} : { ghost }),
    none,
    malformed,
    long,
    constructions: [afterFirst, await count()],
    ordersOutput: pair.orders.output,
    stockOutput: pair.stock.output,
  };
};

/** Starts a pair, runs `work` on it and stops it, whatever happened. */
const withPair = async <T>(
  starting: Promise<Pair>,
  work: (pair: Pair) => Promise<T>,
): Promise<T> => {
  const pair = await starting;
  try {
    return await work(pair);
  } finally {
    await stopPair(pair);
  }
};

const of = (row: string): Shown => {
  const found = shown.get(row);
  assert.ok(found, `the ${row} row did not run`);
  return found;
};

const stepOf = (step: Step | undefined): Step => {
  assert.ok(step, 'the row does not have this call');
  return step;
};

/** What a hop noted in a step; it fails when the hop was never reached. */
const at = (step: Step | undefined, hop: string): Seen => {
  const all = [...stepOf(step).orders, ...stepOf(step).stock];
  const found = all.find((s) => s.hop === hop);
  assert.ok(found, `${hop} was not reached; reached: ${all.map((s) => s.hop).join(', ')}`);
  return found;
};

/** The correlation ids of every hop of a step, without doubles. */
const idsOf = (step: Step, except: readonly string[] = []): string[] => [
  ...new Set(
    [...step.orders, ...step.stock]
      .filter((s) => !except.includes(s.hop))
      .map((s) => s.correlationId ?? '(none)'),
  ),
];

/** The JSON lines of a Leyyo service with the message `trail`. */
const trailLines = (
  output: string,
): { fields: { hop: string }; context: { kind: string; correlationId: string } }[] =>
  output
    .split('\n')
    .filter((line) => line.includes('"message":"trail"'))
    .map(
      (line) =>
        JSON.parse(line) as {
          fields: { hop: string };
          context: { kind: string; correlationId: string };
        },
    );

/** The message of the one debug line about an id of the caller that was not taken. */
const REPLACED = 'a malformed correlation id was replaced';
/** The message of the second line `@leyyo/core` 2.0.194 wrote for the same id; gone since 2.0.195. */
const NOT_TAKEN = 'An incoming correlation id is not well-formed; the call gets a new one';

/** The lines of a Leyyo service that say an id was replaced: the level, the logger, the fields. */
const replacedLines = (
  output: string,
  message = REPLACED,
): { level: string; logger: string; fields: unknown }[] =>
  output
    .split('\n')
    .filter((line) => line.includes(`"message":"${message}"`))
    .map((line) => {
      const { level, logger, fields } = JSON.parse(line) as {
        level: string;
        logger: string;
        fields: unknown;
      };
      return { level, logger, fields };
    });

const debugRun = (): NonNullable<typeof debugged> => {
  assert.ok(debugged, 'the Leyyo pair with `LOG_LEVEL=debug` did not run');
  return debugged;
};

describe.skipIf(BROKERS === undefined || HOST === undefined)('context', () => {
  beforeAll(async () => {
    admin = new Kafka({
      clientId: 'nvl-context-suite',
      brokers: (BROKERS ?? '').split(';'),
      logLevel: logLevel.NOTHING,
    }).admin();
    await admin.connect();
    // NestJS does not make the topic it listens on; Leyyo makes its own.
    await admin.createTopics({
      topics: NEST_ROWS.map((row) => ({
        topic: `${fixturesOf(run, row).domain}.stock-reserved`,
        numPartitions: 1,
      })),
      waitForLeaders: true,
    });
    pool = new pg.Pool({
      host: HOST,
      port: Number(process.env['SQL_POSTGRES_PORT']),
      database: process.env['SQL_POSTGRES_DATABASE'],
      user: process.env['SQL_POSTGRES_USER'],
      password: process.env['SQL_POSTGRES_PASSWORD'],
    });
    await Promise.all([
      ...NEST_ROWS.map(async (row) => {
        shown.set(row, await withPair(startPair(row, run), show));
      }),
      (async (): Promise<void> => {
        shown.set('leyyo', await withPair(startPair('leyyo', run), show));
        // The second Leyyo pair shares the group of the first, so it starts after that one left.
        trusted = await withPair(
          startPair('leyyo', run, 'leyyo-trusted', {
            SERVER_IS_BAGGAGE_TRUSTED: 'true',
            // Since `@leyyo/core` 2.0.211 a job of the queue is a kind of its own (`queue`), apart
            // from a broker's `event`; trusting `event` alone no longer covers it.
            PROPAGATION_TRUSTED_KINDS: 'event;grpc;queue',
          }),
          async (pair) => {
            const placed = await order(pair, 'nvl-corr-trusted');
            trustedGhost = await order(pair, 'nvl-ghost-trusted', 'ghost');
            return placed;
          },
        );
        debugged = await withPair(
          startPair('leyyo', run, 'leyyo-debug', { LOG_LEVEL: 'debug' }),
          async (pair) => {
            const malformed = await order(pair, MALFORMED);
            const long = await order(pair, LONG);
            const output = await pair.orders.outputMatching(/x{32}/);
            return { malformed, long, output, stock: pair.stock.output };
          },
        );
      })(),
    ]);
  }, 240_000);

  afterAll(async () => {
    const topics = (await admin.listTopics()).filter((t) => t.startsWith(`nvl-context-${run}-`));
    await admin.deleteTopics({ topics });
    const { groups } = await admin.listGroups();
    const own = groups
      .map((g) => g.groupId)
      .filter((id) => id.startsWith(`nvl-context-${run}-`) || id === LEYYO_GROUP);
    await admin.deleteGroups(own);
    await admin.disconnect();
    const { rows } = await pool.query<{ schema_name: string }>(
      'SELECT schema_name FROM information_schema.schemata WHERE starts_with(schema_name, $1)',
      [`nvl_context_${run}_`],
    );
    for (const { schema_name: schema } of rows) {
      await pool.query(`DROP SCHEMA "${schema}" CASCADE`);
    }
    await pool.end();
  });

  describe('one level below the handler', () => {
    test('[nvl-t722] Leyyo: a service that was handed nothing reads the id, the caller and the language of the call', () => {
      assert.deepEqual(at(of('leyyo').order, 'orders.service'), {
        hop: 'orders.service',
        correlationId: 'nvl-corr-leyyo',
        caller: 'ada-customer',
        language: 'tr',
      });
    });

    test('[nvl-t723] NestJS as documented: the service knows what the handler read from `req` and handed down', () => {
      assert.deepEqual(at(of('hand').order, 'orders.service'), {
        hop: 'orders.service',
        correlationId: 'nvl-corr-hand',
        caller: 'ada-customer',
        language: 'tr',
      });
    });

    test('[nvl-t724] NestJS with `Scope.REQUEST`: the service reads all three from an injected request', () => {
      assert.deepEqual(at(of('scoped').order, 'orders.service'), {
        hop: 'orders.service',
        correlationId: 'nvl-corr-scoped',
        caller: 'ada-customer',
        language: 'tr',
      });
    });

    test('[nvl-t725] NestJS with nestjs-cls: the service reads all three from the store', () => {
      assert.deepEqual(at(of('cls').order, 'orders.service'), {
        hop: 'orders.service',
        correlationId: 'nvl-corr-cls',
        caller: 'ada-customer',
        language: 'tr',
      });
    });

    test('[nvl-t726] Leyyo: the log line of every hop carries the id of the call, and no log call names it', () => {
      const { ordersOutput, stockOutput } = of('leyyo');
      const lines = [...trailLines(ordersOutput), ...trailLines(stockOutput)];
      const kinds = Object.fromEntries(
        lines
          .filter((l) => l.context.correlationId === 'nvl-corr-leyyo')
          .map((l) => [l.fields.hop, l.context.kind]),
      );
      assert.deepEqual(kinds, {
        'orders.service': 'http',
        'stock.http': 'http',
        'stock.grpc': 'grpc',
        'orders.kafka': 'event',
        // Since `@leyyo/queue` 2.0.74 a queue job runs in a context of its own kind.
        'orders.queue': 'queue',
        'orders.scheduled-with-id': 'cron',
        'orders.scheduled-command': 'cron',
      });
    });

    test('[nvl-t727] NestJS: a log line carries the id where the log call writes it into its message', () => {
      for (const row of NEST_ROWS) {
        const { ordersOutput, stockOutput } = of(row);
        assert.match(
          ordersOutput,
          new RegExp(`LOG \\[TrailLog\\] trail orders\\.service correlation=nvl-corr-${row}\\n`),
        );
        assert.match(
          stockOutput,
          new RegExp(`LOG \\[TrailLog\\] trail stock\\.http correlation=nvl-corr-${row}\\n`),
        );
        assert.match(
          ordersOutput,
          new RegExp(`LOG \\[TrailLog\\] trail orders\\.kafka correlation=nvl-corr-${row}\\n`),
        );
        // The lines NestJS writes itself have no id: none of them names one.
        const own = ordersOutput.split('\n').filter((line) => !line.includes('[TrailLog]'));
        assert.equal(own.filter((line) => line.includes(`nvl-corr-${row}`)).length, 0);
      }
    });
  });

  describe('the id on its way from A to B and back', () => {
    test('[nvl-t728] Leyyo: the HTTP call to the stock service carries the id; the application sets no header', () => {
      assert.equal(at(of('leyyo').order, 'stock.http').correlationId, 'nvl-corr-leyyo');
    });

    test('[nvl-t729] NestJS: the HTTP call carries the id on the three rows, each writing the header itself', () => {
      for (const row of NEST_ROWS) {
        assert.equal(at(of(row).order, 'stock.http').correlationId, `nvl-corr-${row}`);
      }
    });

    test('[nvl-t730] Leyyo: the gRPC call carries the id; the application writes no metadata', () => {
      assert.equal(at(of('leyyo').order, 'stock.grpc').correlationId, 'nvl-corr-leyyo');
    });

    test('[nvl-t731] NestJS: the gRPC call carries the id where the caller fills a `Metadata` and the handler reads it', () => {
      for (const row of FULL_NEST_ROWS) {
        assert.equal(at(of(row).order, 'stock.grpc').correlationId, `nvl-corr-${row}`);
      }
    });

    test('[nvl-t732] Leyyo: the listener of the Kafka event of the stock service runs with the id of the order', () => {
      assert.equal(at(of('leyyo').order, 'orders.kafka').correlationId, 'nvl-corr-leyyo');
    });

    test('[nvl-t733] NestJS: the Kafka handler has the id where the producer wrote a header and the handler read it', () => {
      for (const row of NEST_ROWS) {
        assert.equal(at(of(row).order, 'orders.kafka').correlationId, `nvl-corr-${row}`);
      }
    });

    test('[nvl-t734] Leyyo: the worker of the queue job runs with the id of the order', () => {
      assert.equal(at(of('leyyo').order, 'orders.queue').correlationId, 'nvl-corr-leyyo');
    });

    test('[nvl-t735] NestJS: the outbox handler has the id where the service wrote it into the headers of the message', () => {
      for (const row of FULL_NEST_ROWS) {
        assert.equal(at(of(row).order, 'orders.queue').correlationId, `nvl-corr-${row}`);
      }
    });

    test('[nvl-t736] Leyyo: a run started with `scheduler.trigger` has an id of its own; with `{ correlationId }` or `scheduler.commands.trigger` it has the id of the call', () => {
      const { order: step, ordersOutput } = of('leyyo');
      const own = at(step, 'orders.scheduled').correlationId ?? '';
      assert.match(own, UUID);
      assert.notEqual(own, 'nvl-corr-leyyo');
      assert.equal(at(step, 'orders.scheduled-with-id').correlationId, 'nvl-corr-leyyo');
      assert.equal(at(step, 'orders.scheduled-command').correlationId, 'nvl-corr-leyyo');
      // The id of the run is its run id, and the `run finished` line of the call names it.
      const finished = ordersOutput
        .split('\n')
        .filter((line) => line.includes('"message":"run finished"') && line.includes(own))
        .map((line) => JSON.parse(line) as { context: { correlationId: string } });
      assert.deepEqual(
        finished.map((line) => line.context.correlationId),
        ['nvl-corr-leyyo'],
      );
    });

    test('[nvl-t737] NestJS: the timeout the call plans has the id, the caller and the language, by its closure as documented and from the store with nestjs-cls', () => {
      for (const row of FULL_NEST_ROWS) {
        assert.deepEqual(at(of(row).order, 'orders.scheduled'), {
          hop: 'orders.scheduled',
          correlationId: `nvl-corr-${row}`,
          caller: 'ada-customer',
          language: 'tr',
        });
      }
    });

    test('[nvl-t738] Leyyo: a WebSocket message runs with the id and the language of the upgrade request', () => {
      const step = of('leyyo').track;
      assert.deepEqual(at(step, 'orders.ws'), {
        hop: 'orders.ws',
        correlationId: 'nvl-ws-leyyo',
        language: 'tr',
      });
      assert.deepEqual(stepOf(step).reply.body, {
        type: 'orders.track',
        replyTo: '1',
        data: { sku: 'city-e', status: 'placed' },
        language: 'tr',
      });
    });

    test('[nvl-t739] NestJS: a WebSocket message has them where the gateway kept the upgrade request per client', () => {
      for (const row of FULL_NEST_ROWS) {
        assert.deepEqual(at(of(row).track, 'orders.ws'), {
          hop: 'orders.ws',
          correlationId: `nvl-ws-${row}`,
          language: 'tr',
        });
      }
    });

    test('[nvl-t740] Leyyo: a GraphQL resolver runs with the id of the request, and the answer names it', () => {
      const step = of('leyyo').graphql;
      assert.equal(at(step, 'orders.graphql').correlationId, 'nvl-gql-leyyo');
      assert.equal(stepOf(step).reply.headers['correlation-id'], 'nvl-gql-leyyo');
    });

    test('[nvl-t741] NestJS: a GraphQL resolver has the id of the request on both rows, and the answer names it', () => {
      for (const row of FULL_NEST_ROWS) {
        const step = of(row).graphql;
        assert.equal(at(step, 'orders.graphql').correlationId, `nvl-gql-${row}`);
        assert.equal(stepOf(step).reply.headers['correlation-id'], `nvl-gql-${row}`);
      }
    });

    test('[nvl-t742] Leyyo: the answer carries `Correlation-Id`, and the language it was written in', () => {
      const { headers, status } = of('leyyo').order.reply;
      assert.equal(status, 201);
      assert.equal(headers['correlation-id'], 'nvl-corr-leyyo');
      assert.equal(headers['content-language'], 'tr');
      assert.equal(headers['vary'], 'Accept-Language');
    });

    test('[nvl-t743] NestJS: the answer carries `Correlation-Id` on the three rows, set by the middleware', () => {
      for (const row of NEST_ROWS) {
        const { headers, status } = of(row).order.reply;
        assert.equal(status, 201);
        assert.equal(headers['correlation-id'], `nvl-corr-${row}`);
        assert.equal(headers['content-language'], undefined);
      }
    });

    test('[nvl-t744] Leyyo: the error of the stock service reaches the caller of the orders service with its name and the id; the services it passed are in the body only when both services trust their HTTP callers', () => {
      const { reply } = stepOf(of('leyyo').ghost);
      assert.equal(reply.status, 404);
      assert.equal(reply.statusText, 'velo.shop.SkuNotFoundError');
      assert.equal(reply.headers['correlation-id'], 'nvl-ghost-leyyo');
      const { time, ...body } = reply.body as Record<string, unknown>;
      assert.equal(typeof time, 'number');
      assert.deepEqual(body, {
        name: 'velo.shop.SkuNotFoundError',
        message: 'Bike ghost is not sold here',
        params: { sku: 'ghost' },
        status: 404,
        correlation: 'nvl-ghost-leyyo',
      });

      // The pair started with `SERVER_IS_BAGGAGE_TRUSTED=true`: both entry points live in one
      // package, so the two services of the chain share a name.
      const trustedReply = stepOf(trustedGhost).reply;
      assert.equal(trustedReply.status, 404);
      const trustedBody = trustedReply.body as Record<string, unknown>;
      assert.equal(trustedBody['name'], 'velo.shop.SkuNotFoundError');
      assert.equal(trustedBody['correlation'], 'nvl-ghost-trusted');
      assert.deepEqual(trustedBody['services'], [
        'nest-vs-leyyo-context-leyyo',
        'nest-vs-leyyo-context-leyyo',
      ]);
    });

    test('[nvl-t745] NestJS: the error body has the id where an exception filter adds it and the service maps the error of the call', () => {
      for (const row of FULL_NEST_ROWS) {
        const { reply } = stepOf(of(row).ghost);
        assert.equal(reply.status, 404);
        assert.equal(reply.statusText, 'Not Found');
        assert.equal(reply.headers['correlation-id'], `nvl-ghost-${row}`);
        assert.deepEqual(reply.body, {
          message: 'Bike ghost is not sold here',
          error: 'Not Found',
          statusCode: 404,
          correlation: `nvl-ghost-${row}`,
        });
      }
    });
  });

  describe('the id the caller sent', () => {
    test('[nvl-t746] Leyyo: without an id it makes one, the same at every hop but the run with its own', () => {
      const step = of('leyyo').none;
      const made = step.reply.headers['correlation-id'] ?? '';
      assert.match(made, UUID);
      assert.deepEqual(idsOf(step, ['orders.scheduled']), [made]);
      assert.equal(step.orders.length + step.stock.length, 8);
    });

    test('[nvl-t747] NestJS: without an id the middleware makes one, the same at every hop the row has', () => {
      const hops: Readonly<Record<string, number>> = { hand: 6, scoped: 3, cls: 6 };
      for (const row of NEST_ROWS) {
        const step = of(row).none;
        const made = step.reply.headers['correlation-id'] ?? '';
        assert.match(made, UUID);
        assert.deepEqual(idsOf(step), [made]);
        assert.equal(step.orders.length + step.stock.length, hops[row]);
      }
    });

    test('[nvl-t748] Leyyo: an id with quotes, spaces and angle brackets is not taken; the call gets a new one, with 201, and one line of the core says so at debug only, with the header, the length, the id as it was sent and the id given instead', () => {
      const step = of('leyyo').malformed;
      const made = step.reply.headers['correlation-id'] ?? '';
      assert.equal(step.reply.status, 201);
      assert.match(made, UUID);
      assert.deepEqual(idsOf(step, ['orders.scheduled']), [made]);
      // As started (the level is `info`) no line names the id that was sent or says it was replaced.
      const { ordersOutput, stockOutput } = of('leyyo');
      assert.equal(ordersOutput.includes('<b>') || stockOutput.includes('<b>'), false);
      assert.deepEqual(replacedLines(ordersOutput + stockOutput), []);
      assert.deepEqual(replacedLines(ordersOutput + stockOutput, NOT_TAKEN), []);
      // With `LOG_LEVEL=debug` the service that got the id writes one line, of the core (since
      // `@leyyo/core` 2.0.195; `@leyyo/server` 2.0.97 no longer writes its own): the header, the
      // length, the id as it was sent, its quotes as they are, and the id given instead. The
      // stock service got the new id and writes none.
      const debug = debugRun();
      const given = debug.malformed.reply.headers['correlation-id'] ?? '';
      assert.equal(debug.malformed.reply.status, 201);
      assert.match(given, UUID);
      assert.deepEqual(idsOf(debug.malformed, ['orders.scheduled']), [given]);
      assert.deepEqual(
        replacedLines(debug.output).filter(
          (l) => (l.fields as { length: number }).length === MALFORMED.length,
        ),
        [
          {
            level: 'debug',
            logger: 'leyyo.core.Correlation',
            fields: {
              header: 'Correlation-Id',
              length: 13,
              start: MALFORMED,
              correlationId: given,
            },
          },
        ],
      );
      assert.deepEqual(replacedLines(debug.output, NOT_TAKEN), []);
      assert.deepEqual(replacedLines(debug.stock), []);
      assert.deepEqual(replacedLines(debug.stock, NOT_TAKEN), []);
    });

    test('[nvl-t749] NestJS: the same id is kept as sent on the three rows: in the answer, at every hop and in the log lines', () => {
      for (const row of NEST_ROWS) {
        const step = of(row).malformed;
        assert.equal(step.reply.status, 201);
        assert.equal(step.reply.headers['correlation-id'], MALFORMED);
        assert.deepEqual(idsOf(step), [MALFORMED]);
        assert.ok(
          of(row).stockOutput.includes(`trail stock.http correlation=${MALFORMED}\n`),
          `${row}: the line of the stock service`,
        );
      }
    });

    test('[nvl-t750] Leyyo: an id of 2000 characters is not taken; the call gets a new one, with 201, and at debug only the one line of the core has its length, its first 64 characters with an ellipsis and the id given instead', () => {
      const step = of('leyyo').long;
      const made = step.reply.headers['correlation-id'] ?? '';
      assert.equal(step.reply.status, 201);
      assert.match(made, UUID);
      assert.deepEqual(idsOf(step, ['orders.scheduled']), [made]);
      assert.equal(of('leyyo').ordersOutput.includes('x'.repeat(32)), false);
      // With `LOG_LEVEL=debug`: the one line of the service that got the id, with the same
      // message as for the malformed one (of the core, since `@leyyo/core` 2.0.195); the id itself
      // is never written whole, in either service: 64 characters and an ellipsis are the most.
      const debug = debugRun();
      const given = debug.long.reply.headers['correlation-id'] ?? '';
      assert.equal(debug.long.reply.status, 201);
      assert.match(given, UUID);
      assert.deepEqual(idsOf(debug.long, ['orders.scheduled']), [given]);
      assert.deepEqual(
        replacedLines(debug.output).filter(
          (l) => (l.fields as { length: number }).length === LONG.length,
        ),
        [
          {
            level: 'debug',
            logger: 'leyyo.core.Correlation',
            fields: {
              header: 'Correlation-Id',
              length: 2000,
              start: `${'x'.repeat(64)}…`,
              correlationId: given,
            },
          },
        ],
      );
      // One line per replaced id in the whole run: the malformed one and this one.
      assert.equal(replacedLines(debug.output).length, 2);
      assert.equal(replacedLines(debug.output, NOT_TAKEN).length, 0);
      assert.equal((debug.output + debug.stock).includes('x'.repeat(65)), false);
      assert.equal(of('leyyo').ordersOutput.includes(NOT_TAKEN), false);
    });

    test('[nvl-t751] NestJS: an id of 2000 characters is kept on the three rows, through HTTP, gRPC, Kafka, the queue and the log', () => {
      for (const row of NEST_ROWS) {
        const step = of(row).long;
        assert.equal(step.reply.status, 201);
        assert.equal(step.reply.headers['correlation-id'], LONG);
        assert.deepEqual(idsOf(step), [LONG]);
        assert.ok(of(row).ordersOutput.includes(`correlation=${LONG}\n`), `${row}: the log line`);
      }
    });
  });

  describe('the caller and the language', () => {
    test('[nvl-t752] Leyyo: the caller is known in service A only; no other hop has one', () => {
      const step = of('leyyo').order;
      const withCaller = [...step.orders, ...step.stock].filter((s) => s.caller !== undefined);
      assert.deepEqual(
        withCaller.map((s) => [s.hop, s.caller]),
        [['orders.service', 'ada-customer']],
      );
    });

    test('[nvl-t753] NestJS: the caller is known in service A only, there also in the timeout the call planned', () => {
      const callers = (row: string): string[] =>
        [...of(row).order.orders, ...of(row).order.stock]
          .filter((s) => s.caller !== undefined)
          .map((s) => s.hop)
          .sort();
      assert.deepEqual(callers('hand'), ['orders.scheduled', 'orders.service']);
      assert.deepEqual(callers('scoped'), ['orders.service']);
      assert.deepEqual(callers('cls'), ['orders.scheduled', 'orders.service']);
    });

    test('[nvl-t754] Leyyo as started: the language of the caller stops at service A; every later hop runs in `en`', () => {
      const step = of('leyyo').order;
      const languages = Object.fromEntries(
        [...step.orders, ...step.stock].map((s) => [s.hop, s.language]),
      );
      assert.deepEqual(languages, {
        'orders.service': 'tr',
        'stock.http': 'en',
        'stock.grpc': 'en',
        'orders.kafka': 'en',
        'orders.queue': 'en',
        'orders.scheduled': 'en',
        'orders.scheduled-with-id': 'en',
        'orders.scheduled-command': 'en',
      });
    });

    test('[nvl-t755] Leyyo with two settings: the language reaches HTTP, gRPC, Kafka and the queue; the scheduled runs stay `en`', () => {
      assert.ok(trusted, 'the trusted pair did not run');
      const languages = Object.fromEntries(
        [...trusted.orders, ...trusted.stock].map((s) => [s.hop, s.language]),
      );
      assert.deepEqual(languages, {
        'orders.service': 'tr',
        'stock.http': 'tr',
        'stock.grpc': 'tr',
        'orders.kafka': 'tr',
        'orders.queue': 'tr',
        'orders.scheduled': 'en',
        'orders.scheduled-with-id': 'en',
        'orders.scheduled-command': 'en',
      });
      assert.deepEqual(
        [...trusted.orders, ...trusted.stock].filter((s) => s.caller !== undefined).length,
        1,
      );
    });

    test('[nvl-t756] NestJS: the language is at every hop of every row, sent on by the code of each call', () => {
      const languages = (row: string): string[] => [
        ...new Set(
          [...of(row).order.orders, ...of(row).order.stock].map((s) => s.language ?? '(none)'),
        ),
      ];
      const hops: Readonly<Record<string, number>> = { hand: 6, scoped: 3, cls: 6 };
      for (const row of NEST_ROWS) {
        assert.deepEqual(languages(row), ['tr']);
        assert.equal(of(row).order.orders.length + of(row).order.stock.length, hops[row]);
      }
    });

    test('[nvl-t757] Leyyo: the GraphQL resolver runs in the language of the request', () => {
      assert.equal(at(of('leyyo').graphql, 'orders.graphql').language, 'tr');
    });
  });

  describe('instances per request (not timed)', () => {
    test('[nvl-t758] NestJS with `Scope.REQUEST`: one order constructs seven objects in service A and four in B, four orders four times as many', () => {
      const [afterFirst, afterAll] = of('scoped').constructions;
      assert.deepEqual(afterFirst, [
        {
          RequestContext: 2,
          ScopedTrail: 2,
          OrderService: 1,
          OrdersController: 1,
          StockReservedHandler: 1,
        },
        { RequestContext: 1, ScopedTrail: 1, StockService: 1, StockController: 1 },
      ]);
      assert.deepEqual(afterAll, [
        {
          RequestContext: 8,
          ScopedTrail: 8,
          OrderService: 4,
          OrdersController: 4,
          StockReservedHandler: 4,
        },
        { RequestContext: 4, ScopedTrail: 4, StockService: 4, StockController: 4 },
      ]);
    });

    test('[nvl-t759] NestJS as documented and with nestjs-cls: no class is constructed for a request', () => {
      for (const row of FULL_NEST_ROWS) {
        assert.deepEqual(of(row).constructions, [
          [{}, {}],
          [{}, {}],
        ]);
      }
    });
  });
});
