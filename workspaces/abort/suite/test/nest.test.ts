// NestJS: the client leaves after 100 ms, or the call runs past its time; what stops.
import { strict as assert } from 'node:assert';
import { setTimeout as sleep } from 'node:timers/promises';
import { afterAll, beforeAll, describe, test } from 'vitest';
import { runName, type ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';
import {
  ALL_STEPS,
  leave,
  settledRun,
  startShop,
  stoppedRun,
  Warehouse,
  type Seen,
} from './clients.ts';

const cut = ({ isCanceled, isFinished }: Seen): object => ({ isCanceled, isFinished });
const CANCELED = { isCanceled: true, isFinished: false };
const FINISHED = { isCanceled: false, isFinished: true };
const BODY = { sku: 'bike-7' };

describe('NestJS: the client leaves mid-request', () => {
  let warehouse: Warehouse;
  let app: ShopApp;

  beforeAll(async () => {
    warehouse = await Warehouse.start();
    app = await startShop('nest', warehouse);
  });

  afterAll(async () => {
    await app.stop();
    await warehouse.stop();
  });

  test('[nvl-t550] Nest: the client leaves and the awaited HttpService call that got a hand-written signal is canceled at the warehouse', async () => {
    const run = runName();
    assert.equal(await leave(app, { path: `/quotes/${run}/warehouse` }), 'left');
    assert.deepEqual(cut(await warehouse.settled(run)), CANCELED);
  });

  test('[nvl-t551] Nest: the client leaves and the awaited HttpService call without a signal runs to its end at the warehouse', async () => {
    const run = runName();
    assert.equal(await leave(app, { path: `/quotes/${run}/warehouse-forgotten` }), 'left');
    const seen = await warehouse.settled(run);
    assert.deepEqual(cut(seen), FINISHED);
    assert.equal(seen.steps, ALL_STEPS);
  });

  test('[nvl-t552] Nest: the client leaves and the HttpService observable the handler returned is canceled with no signal written', async () => {
    const run = runName();
    const before = app.output.length;
    assert.equal(await leave(app, { path: `/quotes/${run}/warehouse-observable` }), 'left');
    assert.deepEqual(cut(await warehouse.settled(run)), CANCELED);
    // Nothing is logged for it.
    await stoppedRun(app, run);
    assert.equal(app.output.slice(before), '');
  });

  test('[nvl-t553] Nest: the client leaves and the step work that checks the hand-written signal stops', async () => {
    const run = runName();
    assert.equal(await leave(app, { path: `/quotes/${run}/steps` }), 'left');
    const { steps, isDone } = await stoppedRun(app, run);
    assert.equal(isDone, false);
    assert.ok(steps <= 3, `stopped after ${String(steps)} steps`);
  });

  test('[nvl-t554] Nest: the client leaves and the step work without a signal does every step', async () => {
    const run = runName();
    assert.equal(await leave(app, { path: `/quotes/${run}/steps-forgotten` }), 'left');
    assert.deepEqual(await settledRun(app, run), { steps: ALL_STEPS, isDone: true });
  });

  test("[nvl-t555] Nest: a signal on the request's close aborts once the JSON body was read: the client that stayed gets 500 and no step is done", async () => {
    const run = runName();
    const reply = await app.send({ method: 'POST', path: `/quotes/${run}/steps`, body: BODY });
    assert.deepEqual(reply, {
      status: 500,
      body: { statusCode: 500, message: 'Internal server error' },
    });
    assert.deepEqual(await stoppedRun(app, run), { steps: 0, isDone: false });
    assert.match(app.output, /ERROR \[ExceptionsHandler\] DOMException \[AbortError\]/);
  });

  test("[nvl-t556] Nest: a signal on the response's close with writableFinished works with a JSON body: 201 for the client that stayed, stopped for the one that left", async () => {
    const stayed = runName();
    const path = `/quotes/${stayed}/steps-gone`;
    assert.deepEqual(await app.send({ method: 'POST', path, body: BODY }), {
      status: 201,
      body: { run: stayed, available: ALL_STEPS },
    });

    const gone = runName();
    const call = { method: 'POST', path: `/quotes/${gone}/steps-gone`, body: BODY } as const;
    assert.equal(await leave(app, call), 'left');
    const { steps, isDone } = await stoppedRun(app, gone);
    assert.equal(isDone, false);
    assert.ok(steps <= 3, `stopped after ${String(steps)} steps`);
  });

  test("[nvl-t557] Nest: the documentation's TimeoutInterceptor answers 408 and stops nothing of an async handler: the awaited call and the step work go on", async () => {
    const [called, counted] = [runName(), runName()];
    const before = app.output.length;
    const replies = await Promise.all([
      app.send({ method: 'GET', path: `/deadline/${called}/warehouse` }),
      app.send({ method: 'GET', path: `/deadline/${counted}/steps` }),
    ]);
    const timeout = { status: 408, body: { message: 'Request Timeout', statusCode: 408 } };
    assert.deepEqual(replies, [timeout, timeout]);
    assert.deepEqual(cut(await warehouse.settled(called)), FINISHED);
    assert.deepEqual(await settledRun(app, counted), { steps: ALL_STEPS, isDone: true });
    // A 408 is logged nowhere.
    assert.equal(app.output.slice(before), '');
  });

  test('[nvl-t558] Nest: the TimeoutInterceptor cancels a returned HttpService observable; AbortSignal.any with AbortSignal.timeout by hand stops the awaited call and the step work', async () => {
    const [returned, called, counted] = [runName(), runName(), runName()];
    const replies = await Promise.all([
      app.send({ method: 'GET', path: `/deadline/${returned}/warehouse-observable` }),
      app.send({ method: 'GET', path: `/deadline/${called}/warehouse-by-hand` }),
      app.send({ method: 'GET', path: `/deadline/${counted}/steps-by-hand` }),
    ]);
    assert.deepEqual(
      replies.map((r) => r.status),
      [408, 408, 408],
    );
    assert.deepEqual(cut(await warehouse.settled(returned)), CANCELED);
    assert.deepEqual(cut(await warehouse.settled(called)), CANCELED);
    const { steps, isDone } = await stoppedRun(app, counted);
    assert.equal(isDone, false);
    assert.ok(steps <= 5, `stopped after ${String(steps)} steps`);
  });

  test('[nvl-t559] Nest: Request-Timeout of the caller is not read: the call answers 200 after the whole work and the warehouse gets no deadline', async () => {
    const headers = { 'Request-Timeout': '0.3' };
    const [called, counted] = [runName(), runName()];
    const replies = await Promise.all([
      app.send({ method: 'GET', path: `/quotes/${called}/warehouse-forgotten`, headers }),
      app.send({ method: 'GET', path: `/quotes/${counted}/steps`, headers }),
    ]);
    assert.deepEqual(replies, [
      { status: 200, body: { run: called, available: 3 } },
      { status: 200, body: { run: counted, available: ALL_STEPS } },
    ]);
    const seen = await warehouse.settled(called);
    assert.deepEqual(cut(seen), FINISHED);
    assert.equal(seen.requestTimeout, undefined);
  });

  test('[nvl-t560] Nest: a canceled call is logged by the ExceptionsHandler at ERROR with the whole axios error, stopped step work as an AbortError, and the process goes on', async () => {
    const before = app.output.length;
    const counted = runName();
    assert.equal(await leave(app, { path: `/quotes/${counted}/steps` }), 'left');
    await stoppedRun(app, counted);
    const afterSteps = app.output.slice(before);
    assert.match(
      afterSteps,
      /ERROR \[ExceptionsHandler\] DOMException \[AbortError\]: This operation was aborted/,
    );

    const mark = app.output.length;
    const called = runName();
    assert.equal(await leave(app, { path: `/quotes/${called}/warehouse` }), 'left');
    await warehouse.settled(called);
    // The dump of this call, not an earlier one: wait until it is whole after the mark.
    const dumpEnd = /__CANCEL__: true\n\s*\}/;
    const deadline = Date.now() + 10_000;
    while (!dumpEnd.test(app.output.slice(mark)) && Date.now() < deadline) {
      await sleep(20);
    }
    const dump = app.output.slice(mark);
    assert.match(dump, /ERROR \[ExceptionsHandler\] <ref \*1> CanceledError: canceled/);
    assert.match(dump, /code: 'ERR_CANCELED'/);
    assert.ok(dump.split('\n').length > 300, `${String(dump.split('\n').length)} lines`);

    assert.equal(app.isRunning, true);
    assert.equal((await app.send({ method: 'GET', path: `/runs/${called}` })).status, 200);
  });
});

describe('NestJS on the Fastify adapter: the client leaves mid-request', () => {
  let warehouse: Warehouse;
  let app: ShopApp;

  beforeAll(async () => {
    warehouse = await Warehouse.start();
    app = await startShop('nest', warehouse, 'fastify.main');
  });

  afterAll(async () => {
    await app.stop();
    await warehouse.stop();
  });

  test('[nvl-t561] Nest on Fastify: the same as on Express: nothing stops without a signal, the returned observable and the hand-written signals cancel, the signal on the request aborts once the body was read', async () => {
    const [forgotten, returned, signaled, counted] = [runName(), runName(), runName(), runName()];
    const left = await Promise.all([
      leave(app, { path: `/quotes/${forgotten}/warehouse-forgotten` }),
      leave(app, { path: `/quotes/${returned}/warehouse-observable` }),
      leave(app, { path: `/quotes/${signaled}/warehouse` }),
      leave(app, { method: 'POST', path: `/quotes/${counted}/steps-gone`, body: BODY }),
    ]);
    assert.deepEqual(left, ['left', 'left', 'left', 'left']);
    assert.deepEqual(cut(await warehouse.settled(forgotten)), FINISHED);
    assert.deepEqual(cut(await warehouse.settled(returned)), CANCELED);
    assert.deepEqual(cut(await warehouse.settled(signaled)), CANCELED);
    assert.equal((await stoppedRun(app, counted)).isDone, false);

    const stayed = runName();
    const path = `/quotes/${stayed}/steps`;
    const reply = await app.send({ method: 'POST', path, body: BODY });
    assert.equal(reply.status, 500);
    assert.deepEqual(await stoppedRun(app, stayed), { steps: 0, isDone: false });
    assert.equal(app.isRunning, true);
  });
});
