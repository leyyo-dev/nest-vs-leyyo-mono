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

/** A JSON line of the Leyyo log, the parts the scenarios read. */
interface LogLine {
  readonly level: string;
  readonly message: string;
  readonly fields?: object;
  readonly error?: { readonly name: string; readonly message: string; readonly causes?: object[] };
  readonly attributes?: Readonly<Record<string, unknown>>;
}

/** What the warehouse saw, without the header it may have got. */
const cut = ({ isCanceled, isFinished }: Seen): object => ({ isCanceled, isFinished });

describe('Leyyo: the client leaves mid-request', () => {
  let warehouse: Warehouse;
  let app: ShopApp;
  /** The same application with `LOG_LEVEL=debug`, for what a silent case writes below `info`. */
  let loud: ShopApp;

  beforeAll(async () => {
    warehouse = await Warehouse.start();
    app = await startShop('leyyo', warehouse);
    loud = await startShop('leyyo', warehouse, 'main', { LOG_LEVEL: 'debug' });
  });

  afterAll(async () => {
    await loud.stop();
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
    // A time limit that passed is still a failed handler at error, unlike a client that left.
    const failed = output
      .split('\n')
      .filter((line) => line.includes('"name":"leyyo.core.HandlerTimeoutError"'))
      .map((line) => JSON.parse(line) as LogLine);
    assert.ok(failed.length > 0);
    for (const line of failed) {
      assert.deepEqual([line.level, line.message], ['error', 'handler failed']);
    }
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
    // A deadline that passed is a failed handler at error too.
    const failed = output
      .split('\n')
      .filter((line) => /did not answer within|The deadline of the call passed/.test(line))
      .map((line) => JSON.parse(line) as LogLine);
    assert.equal(failed.length, 2);
    for (const line of failed) {
      assert.deepEqual([line.level, line.message], ['error', 'handler failed']);
    }
  });

  test('[nvl-t549] Leyyo: a client that left writes no line, for stopped step work and for a canceled outgoing call alike; with LOG_LEVEL=debug each is the same debug line, handler refused the call with ClientGoneError and status 400, and the canceled call is named in none; the process goes on', async () => {
    const before = app.output.length;
    // The same two requests to the application as it is and to one with the debug lines on.
    const [counted, called, steps, call] = [runName(), runName(), runName(), runName()];
    assert.deepEqual(
      await Promise.all([
        leave(app, { path: `/quotes/${counted}/steps` }),
        leave(app, { path: `/quotes/${called}/warehouse` }),
        leave(loud, { path: `/quotes/${steps}/steps` }),
        leave(loud, { path: `/quotes/${call}/warehouse` }),
      ]),
      ['left', 'left', 'left', 'left'],
    );
    assert.deepEqual(cut(await warehouse.settled(called)), { isCanceled: true, isFinished: false });
    assert.deepEqual(cut(await warehouse.settled(call)), { isCanceled: true, isFinished: false });
    await loud.outputMatching(new RegExp(`handler refused the call.*/quotes/${call}/warehouse`));
    // The time of a whole count: the line of 2.0.160 came with the cancel, long before its end.
    const [quiet] = await Promise.all([stoppedRun(app, counted), stoppedRun(loud, steps)]);
    assert.equal(quiet.isDone, false);
    assert.equal(app.output.slice(before), '');

    assert.equal(app.isRunning, true);
    assert.equal((await app.send({ method: 'GET', path: `/runs/${called}` })).status, 200);

    {
      const lines = loud.output
        .split('\n')
        .filter((line) => line.includes(`/quotes/${steps}/`) || line.includes(`/quotes/${call}/`))
        .map((line) => JSON.parse(line) as LogLine)
        .filter((line) => line.message !== 'handler finished')
        // The two requests ran side by side: the steps' line first, whichever was written first.
        .sort((a, b) => JSON.stringify(a.fields).localeCompare(JSON.stringify(b.fields)));
      assert.deepEqual(
        lines.map(({ level, message, fields, error, attributes }) => ({
          level,
          message,
          fields,
          error: { name: error?.name, message: error?.message, causes: error?.causes },
          type: attributes?.['error.type'],
        })),
        [
          {
            level: 'debug',
            message: 'handler refused the call',
            fields: { context: 'http', target: 'QuotesController.steps', status: 400 },
            error: {
              name: 'leyyo.http.ClientGoneError',
              message: 'The client closed the connection before the answer',
              causes: undefined,
            },
            type: 'leyyo.http.ClientGoneError',
          },
          // Up to 2.0.162 this line was the canceled call, HttpClientCanceledError with status 500.
          {
            level: 'debug',
            message: 'handler refused the call',
            fields: { context: 'http', target: 'QuotesController.warehouse', status: 400 },
            error: {
              name: 'leyyo.http.ClientGoneError',
              message: 'The client closed the connection before the answer',
              causes: undefined,
            },
            type: 'leyyo.http.ClientGoneError',
          },
        ],
      );
      // The canceled outgoing call itself is in no line, at any level.
      assert.doesNotMatch(loud.output, /HttpClientCanceledError|was canceled/);
      assert.equal(loud.isRunning, true);
    }
  });
});
