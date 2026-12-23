// A22–A24, events on Kafka (`ly-kafka-test`, `BROKER_KAFKA_BROKERS=localhost:39095`; skipped
// without it). Nest runs as a hybrid application, the HTTP shop plus a Kafka microservice
// (`connectMicroservice`) with the documented global `ValidationPipe` and without
// `inheritAppConfig`; Leyyo with a broker and listeners. Each run has topics of its own, deleted
// at the end. The cluster creates no topics on its own: Leyyo creates its topics and their dead
// letters; Nest's are created here, as its operators would.
import { afterAll, beforeAll, describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { Kafka, logLevel, type Admin, type Producer } from 'kafkajs';
import { runName, until, type ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';

type Json = Record<string, unknown>;

const BROKERS = process.env['BROKER_KAFKA_BROKERS'];
const SETUP_TIMEOUT_MS = 90_000;
const TEST_TIMEOUT_MS = 40_000;

const run = runName();
const DOMAINS = { leyyo: `shop-leyyo-${run}`, nest: `shop-nest-${run}` } as const;

let leyyo: ShopApp;
let nest: ShopApp;
let admin: Admin;
let producer: Producer;

/** What the listeners of an application saw so far. */
const seenOf = async (app: ShopApp): Promise<Json> =>
  (await app.send({ method: 'GET', path: '/events/seen' })).body as Json;

/** Publishes raw JSON to a topic of both applications, as another service would. */
const publishToBoth = async (
  event: string,
  key: string,
  values: readonly Json[],
): Promise<void> => {
  for (const domain of Object.values(DOMAINS)) {
    await producer.send({
      topic: `${domain}.${event}`,
      messages: values.map((v) => ({ key, value: JSON.stringify(v) })),
    });
  }
};

/**
 * Waits until every partition of the topics has a leader. A topic just created may not be in the
 * metadata yet (`This server does not host this topic-partition`), so a failed read is read again.
 */
const ledTopics = async (from: Admin, topics: string[], partitions: number): Promise<void> => {
  const led = await until(
    async () => {
      try {
        return (await from.fetchTopicMetadata({ topics })).topics;
      } catch {
        return [];
      }
    },
    (found) =>
      found.length === topics.length &&
      found.every(
        (t) => t.partitions.length === partitions && t.partitions.every((p) => p.leader >= 0),
      ),
    30_000,
  );
  assert.equal(led.length, topics.length, topics.join());
};

/** The topics of a Nest domain, as its operators would create them; the cluster creates none. */
const createNestTopics = async (to: Admin, domain: string, partitions: number): Promise<void> => {
  const topics = ['order-placed', 'repair-booked', 'shelf-counted'].map((e) => `${domain}.${e}`);
  await to.createTopics({
    topics: topics.map((topic) => ({ topic, numPartitions: partitions })),
    // kafkajs's own wait gives up on a topic not yet in the metadata; `ledTopics` reads again.
    waitForLeaders: false,
  });
  await ledTopics(to, topics, partitions);
};

/** The environment of an application of a domain. */
const envOf = (domain: string, more: Record<string, string> = {}): Record<string, string> => ({
  BROKER_KAFKA_BROKERS: BROKERS ?? '',
  SAMPLE_TOPIC_DOMAIN: domain,
  KAFKAJS_NO_PARTITIONER_WARNING: '1',
  ...more,
});

/** Waits for the six topics Leyyo creates when its listeners subscribe (three and their dead letters). */
const leyyoTopicsOf = async (from: Admin, domain: string): Promise<void> => {
  const topics = await until(
    async () => (await from.listTopics()).filter((t) => t.startsWith(`${domain}.`)),
    (found) => found.length === 6,
    30_000,
  );
  assert.equal(topics.length, 6, topics.join());
};

describe.skipIf(BROKERS === undefined)('kafka', () => {
  beforeAll(async () => {
    const kafka = new Kafka({
      clientId: 'samples-suite',
      brokers: (BROKERS ?? '').split(';'),
      logLevel: logLevel.NOTHING,
    });
    admin = kafka.admin();
    await admin.connect();
    await createNestTopics(admin, DOMAINS.nest, 1);
    [leyyo, nest] = await Promise.all([
      apps.start('leyyo', 'main', envOf(DOMAINS.leyyo)),
      apps.start('nest', 'main', envOf(DOMAINS.nest)),
    ]);
    await leyyoTopicsOf(admin, DOMAINS.leyyo);
    producer = kafka.producer();
    await producer.connect();
  }, SETUP_TIMEOUT_MS);

  afterAll(async () => {
    await Promise.all([leyyo.stop(), nest.stop()]);
    await producer.disconnect();
    const topics = (await admin.listTopics()).filter((t) => t.includes(run));
    await admin.deleteTopics({ topics });
    await admin.disconnect();
  });

  // A22. Nest's hybrid chapter: global pipes are not applied to the microservice unless the app
  // is connected with `inheritAppConfig: true`, so the DTO of an event handler checks nothing.
  test(
    '[samples-t15] A22 an event with quantity "many": Nest\'s handler takes it, Leyyo sends it to the dead letters untried',
    async () => {
      await publishToBoth('order-placed', 'bike-000001', [
        { orderId: 'order-bad', bikeId: 'bike-000001', quantity: 'many' },
      ]);
      const ordersOf = (seen: Json): Json[] => seen['orders'] as Json[];
      const fromNest = await until(
        () => seenOf(nest),
        (s) => ordersOf(s).length > 0,
        20_000,
      );
      assert.deepEqual(ordersOf(fromNest), [
        { orderId: 'order-bad', quantity: 'many', headers: [] },
      ]);
      const fromLeyyo = await until(
        () => seenOf(leyyo),
        (s) => (s['deadLetters'] as Json[]).length > 0,
        20_000,
      );
      assert.deepEqual(ordersOf(fromLeyyo), []);
      assert.deepEqual(fromLeyyo['deadLetters'], [
        {
          topic: `${DOMAINS.leyyo}.order-placed.dlq`,
          data: { orderId: 'order-bad', bikeId: 'bike-000001', quantity: 'many' },
          error: 'leyyo.core.ValidationError',
          attempts: '1',
        },
      ]);
    },
    TEST_TIMEOUT_MS,
  );

  // A23. The request that publishes carries a Correlation-Id. Nest (without nestjs-cls) has no
  // call context to carry it; Leyyo writes it into the event and its listener runs in it.
  test(
    "[samples-t16] A23 a Correlation-Id on the request that publishes: Nest's consumer never sees it, Leyyo's logs under it",
    async () => {
      const correlationId = `corr-a23-${run}`;
      const order = { orderId: 'order-000001', bikeId: 'bike-000001', quantity: 2 };
      const headers = { 'Correlation-Id': correlationId };
      const sent = await Promise.all(
        [leyyo, nest].map((app) =>
          app.send({ method: 'POST', path: '/events/orders', body: order, headers }),
        ),
      );
      assert.deepEqual(
        sent.map((r) => r.status),
        [204, 201],
      );
      const handled = (seen: Json): Json | undefined =>
        (seen['orders'] as Json[]).find((o) => o['orderId'] === 'order-000001');
      const fromNest = handled(
        await until(
          () => seenOf(nest),
          (s) => handled(s) !== undefined,
          20_000,
        ),
      );
      const fromLeyyo = handled(
        await until(
          () => seenOf(leyyo),
          (s) => handled(s) !== undefined,
          20_000,
        ),
      );
      // Nest: the message has no headers at all, and the handler's log line no id.
      assert.deepEqual(fromNest, { orderId: 'order-000001', quantity: 2, headers: [] });
      const nestLine = /order placed received: order-000001/;
      assert.match(await nest.outputMatching(nestLine), nestLine);
      assert.ok(!nest.output.includes(correlationId));
      // Leyyo: the listener runs in the call of the request.
      assert.deepEqual(fromLeyyo, { orderId: 'order-000001', quantity: 2, correlationId });
      const leyyoLine = new RegExp(
        `"message":"order placed received".*"correlationId":"${correlationId}"`,
      );
      assert.match(await leyyo.outputMatching(leyyoLine), leyyoLine);
    },
    TEST_TIMEOUT_MS,
  );

  // A24. A handler that always fails, followed by a good message on the same partition (the same
  // key). Measured with each framework's defaults: Leyyo 3 retries (1 s, 2 s, 4 s) and then the
  // dead letters; Nest hands the error to kafkajs, which retries and restarts the consumer.
  test(
    '[samples-t17] A24 a handler that always fails: Nest retries it and the partition stays stuck, Leyyo retries 3 times, dead-letters it and goes on',
    async () => {
      await publishToBoth('repair-booked', 'bike-000002', [
        { repairId: 'fail-000001', bikeId: 'bike-000002' },
        { repairId: 'repair-000002', bikeId: 'bike-000002' },
      ]);
      const plannedOf = (seen: Json): string[] => seen['repairsPlanned'] as string[];
      const attemptsOf = (seen: Json): unknown => (seen['repairAttempts'] as Json)['fail-000001'];
      const repairLetters = (seen: Json): Json[] =>
        (seen['deadLetters'] as Json[]).filter((d) => String(d['topic']).includes('repair'));
      // The next message is handled as soon as the first is dead-lettered; the dead letter is
      // read back by a consumer of its own, which may come a moment later. Wait for both.
      const fromLeyyo = await until(
        () => seenOf(leyyo),
        (s) => plannedOf(s).length > 0 && repairLetters(s).length > 0,
        25_000,
      );
      assert.equal(attemptsOf(fromLeyyo), 4);
      assert.deepEqual(plannedOf(fromLeyyo), ['repair-000002']);
      assert.deepEqual(repairLetters(fromLeyyo), [
        {
          topic: `${DOMAINS.leyyo}.repair-booked.dlq`,
          data: { repairId: 'fail-000001', bikeId: 'bike-000002' },
          error: 'leyyo.core.ServiceUnavailableError',
          attempts: '4',
        },
      ]);
      // Nest: kafkajs retries the message in the consumer (the first call and 5 retries), then
      // the consumer crashes; the next message of the partition is never handled, and no dead
      // letter exists.
      const crashed = /Crash: KafkaJSNumberOfRetriesExceeded/;
      assert.match(await nest.outputMatching(crashed, 25_000), crashed);
      const fromNest = await seenOf(nest);
      assert.ok(Number(attemptsOf(fromNest)) >= 6, String(attemptsOf(fromNest)));
      assert.deepEqual(plannedOf(fromNest), []);
      assert.ok(
        !(await admin.listTopics()).some(
          (t) => t.startsWith(`${DOMAINS.nest}.`) && t.endsWith('.dlq'),
        ),
      );
    },
    TEST_TIMEOUT_MS,
  );
});

// Two partitions. The same failing handler as A24 on one partition, and good messages on another partition
// of the same topic: is the other partition handled while the first one still retries, and does
// each partition keep its order? Three processes, each in a group of its own: Leyyo with its
// defaults (3 retries, 1 s, 2 s, 4 s; as many partitions at once as a topic it creates has, 3),
// Nest with the defaults of the docs (kafkajs: one partition at once) and Nest with the documented
// `run.partitionsConsumedConcurrently: 3`. Topics of 3 partitions on both sides; the suite writes
// to partitions 0 and 1 by number.
describe.skipIf(BROKERS === undefined)('kafka, two partitions', () => {
  const ROWS = {
    leyyo: `shelf-leyyo-${run}`,
    nest: `shelf-nest-${run}`,
    nestAtOnce: `shelf-nest3-${run}`,
  } as const;
  const started: Record<keyof typeof ROWS, ShopApp> = {} as Record<keyof typeof ROWS, ShopApp>;
  let kafkaAdmin: Admin;
  let kafkaProducer: Producer | undefined;
  const sentAtMs: Record<string, number> = {};

  beforeAll(async () => {
    const kafka = new Kafka({
      clientId: 'samples-suite-partitions',
      brokers: (BROKERS ?? '').split(';'),
      logLevel: logLevel.NOTHING,
    });
    kafkaAdmin = kafka.admin();
    await kafkaAdmin.connect();
    await createNestTopics(kafkaAdmin, ROWS.nest, 3);
    await createNestTopics(kafkaAdmin, ROWS.nestAtOnce, 3);
    [started.leyyo, started.nest, started.nestAtOnce] = await Promise.all([
      apps.start('leyyo', 'main', envOf(ROWS.leyyo)),
      apps.start('nest', 'main', envOf(ROWS.nest, { NEST_KAFKA_GROUP_ID: `nest-${run}` })),
      apps.start(
        'nest',
        'main',
        envOf(ROWS.nestAtOnce, {
          NEST_KAFKA_GROUP_ID: `nest3-${run}`,
          NEST_KAFKA_PARTITIONS_AT_ONCE: '3',
        }),
      ),
    ]);
    await leyyoTopicsOf(kafkaAdmin, ROWS.leyyo);
    // A topic Leyyo has just created may not have the leaders of its partitions yet.
    await ledTopics(
      kafkaAdmin,
      Object.values(ROWS).map((d) => `${d}.shelf-counted`),
      3,
    );
    const rowsProducer = kafka.producer();
    kafkaProducer = rowsProducer;
    await rowsProducer.connect();
    const send = (domain: string, partition: number, countId: string): Promise<unknown> =>
      rowsProducer.send({
        topic: `${domain}.shelf-counted`,
        messages: [
          { partition, value: JSON.stringify({ countId, shelf: `shelf-${String(partition)}` }) },
        ],
      });
    for (const domain of Object.values(ROWS)) {
      await send(domain, 0, 'fail-000001');
    }
    // The good messages of a row go out as soon as it has tried the failing one once, so they
    // arrive while it still retries.
    await Promise.all(
      (Object.keys(ROWS) as (keyof typeof ROWS)[]).map(async (row) => {
        await until(
          () => seenOf(started[row]),
          (s) => (s['countAttempts'] as Json)['fail-000001'] !== undefined,
          30_000,
        );
        sentAtMs[row] = Date.now();
        await send(ROWS[row], 0, 'count-p0-1');
        await send(ROWS[row], 1, 'count-p1-1');
        await send(ROWS[row], 1, 'count-p1-2');
      }),
    );
  }, SETUP_TIMEOUT_MS);

  afterAll(async () => {
    await Promise.all(Object.values(started).map((a) => a.stop()));
    await kafkaProducer?.disconnect();
    const topics = (await kafkaAdmin.listTopics()).filter(
      (t) => t.includes(run) && t.startsWith('shelf-'),
    );
    await kafkaAdmin.deleteTopics({ topics });
    await kafkaAdmin.disconnect();
  });

  /** A row's tries of the failing count and the counts it booked, in milliseconds from the send. */
  const rowOf = async (
    row: keyof typeof ROWS,
  ): Promise<{
    tries: number[];
    counts: { countId: string; partition: number; atMs: number }[];
  }> => {
    const seen = await seenOf(started[row]);
    const at = sentAtMs[row] ?? 0;
    return {
      tries: ((seen['countAttempts'] as Record<string, number[]>)['fail-000001'] ?? []).map(
        (t) => t - at,
      ),
      counts: (seen['counts'] as { countId: string; partition: number; atMs: number }[]).map(
        (c) => ({ ...c, atMs: c.atMs - at }),
      ),
    };
  };

  test(
    '[nvl-t993] two partitions, a handler that always fails on partition 0, good messages on partition 1: every row handles partition 1 in its order while partition 0 still retries; Leyyo then dead-letters the failing one and goes on, Nest never reaches the next message of partition 0',
    async () => {
      // Leyyo: 4 tries (1 s, 2 s, 4 s apart), then the dead letters and the next message.
      const leyyo = await until(
        () => rowOf('leyyo'),
        (r) => r.counts.length === 3,
        20_000,
      );
      assert.deepEqual(
        leyyo.counts.map((c) => [c.countId, c.partition]),
        [
          ['count-p1-1', 1],
          ['count-p1-2', 1],
          ['count-p0-1', 0],
        ],
      );
      assert.equal(leyyo.tries.length, 4);
      const lastTry = leyyo.tries[3] ?? 0;
      for (const c of leyyo.counts.slice(0, 2)) {
        assert.ok(c.atMs < (leyyo.tries[1] ?? 0), `${c.countId} at ${String(c.atMs)} ms`);
      }
      assert.ok((leyyo.counts[2]?.atMs ?? 0) >= lastTry);
      const letters = await kafkaAdmin.fetchTopicOffsets(`${ROWS.leyyo}.shelf-counted.dlq`);
      assert.equal(
        letters.reduce((sum, p) => sum + Number(p.high), 0),
        1,
      );
      // Nest, both rows: kafkajs tries the message 6 times, the consumer crashes and restarts
      // (about every 4 s), and partition 0 never moves; partition 1 is handled between tries.
      for (const row of ['nest', 'nestAtOnce'] as const) {
        const nest = await until(
          () => rowOf(row),
          (r) => r.tries.length >= 12,
          20_000,
        );
        assert.ok(nest.tries.length >= 12, `${row}: ${String(nest.tries.length)} tries`);
        assert.deepEqual(
          nest.counts.map((c) => [c.countId, c.partition]),
          [
            ['count-p1-1', 1],
            ['count-p1-2', 1],
          ],
          row,
        );
        for (const c of nest.counts) {
          assert.ok(
            nest.tries.some((t) => t > c.atMs),
            `${row}: ${c.countId} at ${String(c.atMs)} ms, tries ${nest.tries.join()}`,
          );
        }
      }
    },
    TEST_TIMEOUT_MS + 20_000,
  );
});
