// NestJS on Express and on Fastify: the small shop API under 20,000 requests of the mix; what it
// answers, what it keeps and what it writes.
import { strict as assert } from 'node:assert';
import { afterAll, beforeAll, describe, test } from 'vitest';
import type { ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';
import { mib, PRODUCTION, soak, type Soak } from './load.ts';

const START_TIMEOUT_MS = 120_000;
/** The mix as NestJS answers it: a write that breaks the rules is a 400 of the `ValidationPipe`. */
const ANSWERS = {
  list: { 200: 10_000 },
  read: { 200: 5_000 },
  write: { 201: 2_000 },
  'unknown-bike': { 404: 1_000 },
  'no-route': { 404: 1_000 },
  'refused-write': { 400: 1_000 },
};

describe('NestJS on Express: 20,000 requests of the mix', () => {
  let app: ShopApp;
  let seen: Soak;

  beforeAll(async () => {
    app = await apps.start('nest', 'main', PRODUCTION);
    seen = await soak(app);
  }, START_TIMEOUT_MS);

  afterAll(async () => {
    await app.stop();
  });

  test('[nvl-t955] NestJS answers every request of the mix with its status: 200, 201, 404 and 400', () => {
    assert.deepEqual(seen.counts, ANSWERS);
  });

  test('[nvl-t956] NestJS: after a collection the heap after 20,000 requests is under 2 times that after the first 2,000, the RSS under 3 times', () => {
    assert.ok(
      seen.late.heapUsed < seen.early.heapUsed * 2,
      `heapUsed ${mib(seen.early.heapUsed)} after 2,000, ${mib(seen.late.heapUsed)} after 20,000`,
    );
    assert.ok(
      seen.late.rss < seen.early.rss * 3,
      `rss ${mib(seen.early.rss)} after 2,000, ${mib(seen.late.rss)} after 20,000`,
    );
  });

  test('[nvl-t957] NestJS: the shelf holds 500 bikes after 2,000 were added, and no line is written for a request', () => {
    assert.equal(seen.bikes, 500);
    assert.equal(seen.linesAfter, seen.linesBefore, app.output);
    assert.ok(seen.linesBefore > 0);
  });
});

describe('NestJS on Fastify: 20,000 requests of the mix', () => {
  let app: ShopApp;
  let seen: Soak;

  beforeAll(async () => {
    app = await apps.start('nest', 'fastify.main', PRODUCTION);
    seen = await soak(app);
  }, START_TIMEOUT_MS);

  afterAll(async () => {
    await app.stop();
  });

  test('[nvl-t958] NestJS on Fastify answers the mix with the statuses of the Express row', () => {
    assert.deepEqual(seen.counts, ANSWERS);
  });

  test('[nvl-t959] NestJS on Fastify: after a collection the heap after 20,000 requests is under 2 times that after the first 2,000, the RSS under 3 times', () => {
    assert.ok(
      seen.late.heapUsed < seen.early.heapUsed * 2,
      `heapUsed ${mib(seen.early.heapUsed)} after 2,000, ${mib(seen.late.heapUsed)} after 20,000`,
    );
    assert.ok(
      seen.late.rss < seen.early.rss * 3,
      `rss ${mib(seen.early.rss)} after 2,000, ${mib(seen.late.rss)} after 20,000`,
    );
  });

  test('[nvl-t960] NestJS on Fastify: the shelf holds 500 bikes after 2,000 were added, and no line is written for a request', () => {
    assert.equal(seen.bikes, 500);
    assert.equal(seen.linesAfter, seen.linesBefore, app.output);
    assert.ok(seen.linesBefore > 0);
  });
});
