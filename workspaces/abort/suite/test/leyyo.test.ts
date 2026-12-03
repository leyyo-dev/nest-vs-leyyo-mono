// Leyyo: the client leaves after 100 ms, or the call runs past its time; what stops.
import { strict as assert } from 'node:assert';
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

/** What the warehouse saw, without the header it may have got. */
const cut = ({ isCanceled, isFinished }: Seen): object => ({ isCanceled, isFinished });

describe('Leyyo: the client leaves mid-request', () => {
  let warehouse: Warehouse;
  let app: ShopApp;

  beforeAll(async () => {
    warehouse = await Warehouse.start();
    app = await startShop('leyyo', warehouse);
  });

  afterAll(async () => {
    await app.stop();
    await warehouse.stop();
  });

  test('[nvl-t542] Leyyo: the client leaves and the outgoing call that got ctx.signal is canceled at the warehouse', async () => {
    const run = runName();
    assert.equal(await leave(app, { path: `/quotes/${run}/warehouse` }), 'left');
    const seen = await warehouse.settled(run);
    assert.deepEqual(cut(seen), { isCanceled: true, isFinished: false });
    assert.ok(seen.steps < ALL_STEPS);
  });

  test('[nvl-t543] Leyyo: the client leaves and the outgoing call without the signal runs to its end at the warehouse', async () => {
    const run = runName();
    assert.equal(await leave(app, { path: `/quotes/${run}/warehouse-forgotten` }), 'left');
    const seen = await warehouse.settled(run);
    assert.deepEqual(cut(seen), { isCanceled: false, isFinished: true });
    assert.equal(seen.steps, ALL_STEPS);
  });

  test('[nvl-t544] Leyyo: the client leaves and the step work that checks ctx.signal stops', async () => {
    const run = runName();
    assert.equal(await leave(app, { path: `/quotes/${run}/steps` }), 'left');
    const { steps, isDone } = await stoppedRun(app, run);
    assert.equal(isDone, false);
    assert.ok(steps <= 3, `stopped after ${String(steps)} steps`);
  });

  test('[nvl-t545] Leyyo: the client leaves and the step work without the signal does every step', async () => {
    const run = runName();
    assert.equal(await leave(app, { path: `/quotes/${run}/steps-forgotten` }), 'left');
    assert.deepEqual(await settledRun(app, run), { steps: ALL_STEPS, isDone: true });
  });

  test('[nvl-t546] Leyyo: with a JSON body the signal aborts only when the client leaves, not once the body was read', async () => {
    const stayed = runName();
    const reply = await app.send({
      method: 'POST',
      path: `/quotes/${stayed}/steps`,
      body: { sku: 'bike-7' },
    });
    assert.deepEqual(reply, { status: 201, body: { run: stayed, available: ALL_STEPS } });

    const gone = runName();
    const call = {
      method: 'POST',
      path: `/quotes/${gone}/steps`,
      body: { sku: 'bike-7' },
    } as const;
    assert.equal(await leave(app, call), 'left');
    const { steps, isDone } = await stoppedRun(app, gone);
    assert.equal(isDone, false);
    assert.ok(steps <= 3, `stopped after ${String(steps)} steps`);
  });

  test('[nvl-t547] Leyyo: @Timeout(300) answers 504 and aborts ctx.signal: the outgoing call and the step work that got it stop, the call without it goes on', async () => {
    const [withSignal, forgotten, counted] = [runName(), runName(), runName()];
    const replies = await Promise.all([
      app.send({ method: 'GET', path: `/deadline/${withSignal}/warehouse` }),
      app.send({ method: 'GET', path: `/deadline/${forgotten}/warehouse-forgotten` }),
      app.send({ method: 'GET', path: `/deadline/${counted}/steps` }),
    ]);
    assert.deepEqual(
      replies.map((r) => r.status),
      [504, 504, 504],
    );
    assert.deepEqual(cut(await warehouse.settled(withSignal)), {
      isCanceled: true,
      isFinished: false,
    });
    assert.deepEqual(cut(await warehouse.settled(forgotten)), {
      isCanceled: false,
      isFinished: true,
    });
    const { steps, isDone } = await stoppedRun(app, counted);
    assert.equal(isDone, false);
    assert.ok(steps <= 5, `stopped after ${String(steps)} steps`);
    const output = await app.outputMatching(/HandlerTimeoutError/);
    assert.match(output, /"message":"The call took longer than 300 ms"/);
  });

  test('[nvl-t548] Leyyo: Request-Timeout of the caller cancels the outgoing call that got no signal and goes on to the warehouse; step work that ignores the signal still answers 200', async () => {
    const headers = { 'Request-Timeout': '0.3' };
    const [called, counted, ignored] = [runName(), runName(), runName()];
    const replies = await Promise.all([
      app.send({ method: 'GET', path: `/quotes/${called}/warehouse-forgotten`, headers }),
      app.send({ method: 'GET', path: `/quotes/${counted}/steps`, headers }),
      app.send({ method: 'GET', path: `/quotes/${ignored}/steps-forgotten`, headers }),
    ]);
    assert.deepEqual(
      replies.map((r) => r.status),
      [504, 504, 200],
    );
    const seen = await warehouse.settled(called);
    assert.deepEqual(cut(seen), { isCanceled: true, isFinished: false });
    // The warehouse was told how long its caller still waits: at most the 0.3 seconds.
    assert.ok(Number(seen.requestTimeout) > 0 && Number(seen.requestTimeout) <= 0.3);
    const stopped = await stoppedRun(app, counted);
    assert.equal(stopped.isDone, false);
    assert.deepEqual(await settledRun(app, ignored), { steps: ALL_STEPS, isDone: true });
    const output = await app.outputMatching(/CallDeadlineError/);
    // The number is the time the call still had when it was made: the 300 ms less what passed.
    assert.match(output, /did not answer within (?:300|2\d\d) ms/);
    assert.match(output, /The deadline of the call passed 300 ms after it was set/);
  });

  test('[nvl-t549] Leyyo: a canceled outgoing call is logged as a failed handler at error, stopped step work writes nothing, and the process goes on', async () => {
    const before = app.output.length;
    const counted = runName();
    assert.equal(await leave(app, { path: `/quotes/${counted}/steps` }), 'left');
    await stoppedRun(app, counted);
    assert.equal(app.output.slice(before), '');

    const called = runName();
    assert.equal(await leave(app, { path: `/quotes/${called}/warehouse` }), 'left');
    await warehouse.settled(called);
    const lines = (await app.outputMatching(new RegExp(`/stock/${called} was canceled`)))
      .slice(before)
      .split('\n')
      .filter((line) => line !== '');
    assert.equal(lines.length, 1);
    const line = JSON.parse(lines[0] ?? '{}') as {
      level: string;
      message: string;
      error: { name: string; message: string };
    };
    assert.equal(line.level, 'error');
    assert.equal(line.message, 'handler failed');
    assert.equal(line.error.name, 'leyyo.http.HttpClientCanceledError');
    assert.equal(line.error.message, `GET ${warehouse.url}/stock/${called} was canceled`);

    assert.equal(app.isRunning, true);
    assert.equal((await app.send({ method: 'GET', path: `/runs/${called}` })).status, 200);
  });
});
