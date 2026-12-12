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

describe.skipIf(BROKERS === undefined)('kafka', () => {
  beforeAll(async () => {
    const kafka = new Kafka({
      clientId: 'samples-suite',
      brokers: (BROKERS ?? '').split(';'),
      logLevel: logLevel.NOTHING,
    });
    admin = kafka.admin();
    await admin.connect();
    await admin.createTopics({
      topics: ['order-placed', 'repair-booked'].map((e) => ({
        topic: `${DOMAINS.nest}.${e}`,
        numPartitions: 1,
      })),
      waitForLeaders: true,
    });
    const env = (domain: string): Record<string, string> => ({
      BROKER_KAFKA_BROKERS: BROKERS ?? '',
      SAMPLE_TOPIC_DOMAIN: domain,
      KAFKAJS_NO_PARTITIONER_WARNING: '1',
    });
    [leyyo, nest] = await Promise.all([
      apps.start('leyyo', 'main', env(DOMAINS.leyyo)),
      apps.start('nest', 'main', env(DOMAINS.nest)),
    ]);
    // Leyyo creates its topics when its listeners subscribe.
    const leyyoTopics = await until(
      async () => (await admin.listTopics()).filter((t) => t.startsWith(`${DOMAINS.leyyo}.`)),
      (topics) => topics.length === 4,
      30_000,
    );
    assert.equal(leyyoTopics.length, 4, leyyoTopics.join());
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
