// Leyyo: the client leaves after 100 ms, or the call runs past its time; what stops.
import { strict as assert } from 'node:assert';
import { afterAll, beforeAll, describe, test } from 'vitest';
import { runName, type ShopApp, type ShopReply } from '@leyyo/nest-vs-leyyo-shared/testing';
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
  readonly error?: {
    readonly name: string;
    readonly message: string;
    readonly stack?: string;
    readonly causes?: { readonly name?: string; readonly message?: string }[];
  };
  readonly attributes?: Readonly<Record<string, unknown>>;
}

/** What the warehouse saw, without the header it may have got. */
const cut = ({ isCanceled, isFinished }: Seen): object => ({ isCanceled, isFinished });

/** The body of a masked 504 since `@leyyo/core` 2.0.165, without its time and correlation. */
const GATEWAY_TIMEOUT = {
  name: 'leyyo.core.GatewayTimeoutError',
  message: 'Gateway timeout',
  params: {},
  status: 504,
};

/** The body of a masked 500, without its time and correlation. */
const INTERNAL = {
  name: 'leyyo.core.InternalError',
  message: 'Internal error',
  params: {},
  status: 500,
};

/** The error body of an answer, the four parts that are the same on every call. */
const named = (reply: ShopReply): object => {
  const { name, message, params, status } = reply.body as Record<string, unknown>;
  return { name, message, params, status };
};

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

  test('[nvl-t543] Leyyo: the client leaves and the outgoing call that got no signal is canceled at the warehouse too: the client takes the signal of the call; a call that got a signal of its own that never aborts runs to its end', async () => {
    // Since `@leyyo/core` 2.0.184 and `@leyyo/http` 2.0.51; before, this call did all 12 steps.
    const run = runName();
    assert.equal(await leave(app, { path: `/quotes/${run}/warehouse-forgotten` }), 'left');
    const seen = await warehouse.settled(run);
    assert.deepEqual(cut(seen), { isCanceled: true, isFinished: false });
    assert.ok(seen.steps < ALL_STEPS);

    // The way out for work that must outlive its caller: `{ signal }` of a new AbortController.
    const detached = runName();
    assert.equal(await leave(app, { path: `/quotes/${detached}/warehouse-detached` }), 'left');
    const whole = await warehouse.settled(detached);
    assert.deepEqual(cut(whole), { isCanceled: false, isFinished: true });
    assert.equal(whole.steps, ALL_STEPS);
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

  test('[nvl-t547] Leyyo: @Timeout(300) answers 504 as leyyo.core.GatewayTimeoutError and aborts ctx.signal: the outgoing call stops with the signal passed on and with none given, the step work that got it stops; only the call with a signal of its own that never aborts goes on', async () => {
    const [withSignal, forgotten, counted, detached] = [runName(), runName(), runName(), runName()];
    const replies = await Promise.all([
      app.send({ method: 'GET', path: `/deadline/${withSignal}/warehouse` }),
      app.send({ method: 'GET', path: `/deadline/${forgotten}/warehouse-forgotten` }),
      app.send({ method: 'GET', path: `/deadline/${counted}/steps` }),
      app.send({ method: 'GET', path: `/deadline/${detached}/warehouse-detached` }),
    ]);
    assert.deepEqual(
      replies.map((r) => r.status),
      [504, 504, 504, 504],
    );
    // Since `@leyyo/core` 2.0.165 the masked 504 has its own name (up to 2.0.164 `InternalError`).
    assert.deepEqual(replies.map(named), [
      GATEWAY_TIMEOUT,
      GATEWAY_TIMEOUT,
      GATEWAY_TIMEOUT,
      GATEWAY_TIMEOUT,
    ]);
    assert.deepEqual(cut(await warehouse.settled(withSignal)), {
      isCanceled: true,
      isFinished: false,
    });
    // Since `@leyyo/http` 2.0.51 a call that got no signal takes the call's; before, it went on.
    const taken = await warehouse.settled(forgotten);
    assert.deepEqual(cut(taken), { isCanceled: true, isFinished: false });
    assert.ok(taken.steps <= 5, `canceled after ${String(taken.steps)} steps`);
    const whole = await warehouse.settled(detached);
    assert.deepEqual(cut(whole), { isCanceled: false, isFinished: true });
    assert.equal(whole.steps, ALL_STEPS);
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

  test('[nvl-t548] Leyyo: Request-Timeout of the caller cancels the outgoing call at the warehouse and goes on to it; a call that got no signal is answered 500 leyyo.core.InternalError when the aborted signal of the call ends it first, 504 leyyo.core.GatewayTimeoutError when its own time left does; a call with a signal of its own is always the 504; step work that ignores the signal still answers 200', async () => {
    const headers = { 'Request-Timeout': '0.3' };
    const [called, detached, counted, ignored] = [runName(), runName(), runName(), runName()];
    const replies = await Promise.all([
      app.send({ method: 'GET', path: `/quotes/${called}/warehouse-forgotten`, headers }),
      app.send({ method: 'GET', path: `/quotes/${detached}/warehouse-detached`, headers }),
      app.send({ method: 'GET', path: `/quotes/${counted}/steps`, headers }),
      app.send({ method: 'GET', path: `/quotes/${ignored}/steps-forgotten`, headers }),
    ]);
    const [taken] = replies;
    assert.deepEqual(
      replies.slice(1).map((r) => r.status),
      [504, 504, 200],
    );
    assert.deepEqual(replies.slice(1, 3).map(named), [GATEWAY_TIMEOUT, GATEWAY_TIMEOUT]);
    for (const run of [called, detached]) {
      const seen = await warehouse.settled(run);
      assert.deepEqual(cut(seen), { isCanceled: true, isFinished: false });
      // The warehouse was told how long its caller still waits: at most the 0.3 seconds.
      assert.ok(Number(seen.requestTimeout) > 0 && Number(seen.requestTimeout) <= 0.3);
    }
    const stopped = await stoppedRun(app, counted);
    assert.equal(stopped.isDone, false);
    assert.deepEqual(await settledRun(app, ignored), { steps: ALL_STEPS, isDone: true });

    const output = await app.outputMatching(new RegExp(`/stock/${called}[ "]`));
    /** The one line of a run: its level, message, status, and the error with its first cause. */
    const lineOf = (run: string): object[] =>
      output
        .split('\n')
        .filter((line) => line.includes(`/quotes/${run}/`) && line.includes('"error":'))
        .map((line) => JSON.parse(line) as LogLine)
        .map(({ level, message, fields, error }) => ({
          level,
          message,
          status: (fields as { status?: number }).status,
          name: error?.name,
          text: error?.message.replace(/^GET \S+ /, '').replace(/\d+ ms$/, 'N ms'),
          cause: error?.causes?.[0]?.name,
        }));
    const cut504 = {
      level: 'error',
      message: 'handler failed',
      status: 504,
      name: 'leyyo.http.HttpClientTimeoutError',
      text: 'did not answer within N ms',
      cause: undefined,
    };
    // The signal of its own keeps the call from the signal of the call: only its time left ends it.
    assert.deepEqual(lineOf(detached), [cut504]);
    // Without one, two things end the call at 300 ms: the time left (the 504, as up to
    // `@leyyo/http` 2.0.50) and, since 2.0.51, the signal of the call the deadline aborted. Which
    // comes first differs from run to run; when the signal does, the canceled call is a 500.
    if (taken.status === 504) {
      assert.deepEqual(named(taken), GATEWAY_TIMEOUT);
      assert.deepEqual(lineOf(called), [cut504]);
    } else {
      assert.equal(taken.status, 500);
      assert.deepEqual(named(taken), INTERNAL);
      assert.deepEqual(lineOf(called), [
        {
          level: 'error',
          message: 'handler failed',
          status: 500,
          name: 'leyyo.http.HttpClientCanceledError',
          text: 'was canceled',
          cause: 'leyyo.core.CallDeadlineError',
        },
      ]);
    }
    // The number is the time the call still had when it was made: the 300 ms less what passed.
    assert.match(output, /did not answer within (?:300|2\d\d) ms/);
    // The stopped step work is a failed handler at error too, a 504 named by the deadline.
    assert.deepEqual(lineOf(counted), [
      {
        level: 'error',
        message: 'handler failed',
        status: 504,
        name: 'leyyo.core.CallDeadlineError',
        text: 'The deadline of the call passed 300 ms after it was set',
        cause: undefined,
      },
    ]);
  });

  test('[nvl-t549] Leyyo: a client that left writes no line, for stopped step work and for a canceled outgoing call alike; with LOG_LEVEL=debug each is one debug line, handler refused the call with status 400 and ClientGoneError as error.type; the line of the canceled call keeps that call (its message, its cause, its stack) and says recordedAs leyyo.http.ClientGoneError, the full name; the process goes on', async () => {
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
          error: { name: error?.name, causes: error?.causes },
          type: attributes?.['error.type'],
        })),
        [
          {
            level: 'debug',
            message: 'handler refused the call',
            fields: { context: 'http', target: 'QuotesController.steps', status: 400 },
            error: { name: 'leyyo.http.ClientGoneError', causes: undefined },
            type: 'leyyo.http.ClientGoneError',
          },
          // Since 2.0.164 the line keeps the canceled call as its error and says what it was
          // recorded as (the full name since 2.0.165, the bare class name in 2.0.164); the status
          // and `error.type` are those of the client that left. In 2.0.163 the error of this line
          // was the ClientGoneError itself and the call was in no line; up to 2.0.162 it was the
          // canceled call with status 500.
          {
            level: 'debug',
            message: 'handler refused the call',
            fields: {
              context: 'http',
              target: 'QuotesController.warehouse',
              status: 400,
              recordedAs: 'leyyo.http.ClientGoneError',
            },
            error: {
              name: 'leyyo.http.HttpClientCanceledError',
              causes: [
                {
                  name: 'leyyo.http.ClientGoneError',
                  message: 'The client closed the connection before the answer',
                },
              ],
            },
            type: 'leyyo.http.ClientGoneError',
          },
        ],
      );
      const [gone, canceled] = lines.map((line) => line.error);
      assert.equal(gone?.message, 'The client closed the connection before the answer');
      // The canceled call is named: its method and address, and where the handler awaited it.
      assert.match(
        canceled?.message ?? '',
        new RegExp(`^GET http://127\\.0\\.0\\.1:\\d+/stock/${call} was canceled$`),
      );
      assert.match(
        canceled?.stack ?? '',
        /^HttpClientCanceledError: GET .+ was canceled\n(?: {4}at .+\n)+Caused by: ClientGoneError: The client closed the connection before the answer$/,
      );
      assert.match(canceled?.stack ?? '', / {4}at async QuotesController\.warehouse \(/);
      // The call is named in that one line only, and never at the default level (above).
      assert.equal(loud.output.match(/was canceled/g)?.length, 2);
      assert.equal(loud.isRunning, true);
    }
  });
});
