// A28, graceful shutdown: a pod gets SIGTERM while a request runs. Nest runs with
// `enableShutdownHooks()`, as its documentation says; Leyyo with nothing added, its lifecycle
// takes the signal itself. The client is `fetch` with its defaults, so its connection is kept
// alive after the answer, as the connections of a gateway or a load balancer are.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import type { Framework } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';

const TEST_TIMEOUT_MS = 40_000;

/** What happened around the SIGTERM. */
interface Shutdown {
  /** The slow request that ran when the signal came. */
  readonly running: { readonly status?: number; readonly body?: string; readonly error?: string };
  /** A request sent 300 ms after the signal, on a new connection. */
  readonly late: { readonly status?: number; readonly error?: string };
  /** How the process ended, and how long after the signal. */
  readonly exit: {
    readonly code: number | null;
    readonly signal: string | null;
    readonly afterMs: number;
  };
  readonly output: string;
}

/** The code of a failed `fetch` (`ECONNREFUSED`, ...). */
const codeOf = (e: unknown): string => {
  const cause = (e as { cause?: { code?: unknown } }).cause;
  return typeof cause?.code === 'string' ? cause.code : String(e);
};

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/** Starts the slow report, sends SIGTERM 300 ms later, then a new request, and waits for the end. */
const shutdownOf = async (framework: Framework): Promise<Shutdown> => {
  const app = await apps.start(framework);
  const exited = app.exited();
  const running = fetch(`${app.url}/slow`).then(
    async (r) => ({ status: r.status, body: await r.text() }),
    (e: unknown) => ({ error: codeOf(e) }),
  );
  await sleep(300);
  const signalledAt = Date.now();
  app.signal('SIGTERM');
  await sleep(300);
  const late = await fetch(`${app.url}/slow`).then(
    (r) => ({ status: r.status }),
    (e: unknown) => ({ error: codeOf(e) }),
  );
  const ended = await exited;
  return {
    running: await running,
    late,
    exit: { ...ended, afterMs: Date.now() - signalledAt },
    output: app.output,
  };
};

describe('shutdown', () => {
  test(
    '[samples-t19] A28 SIGTERM during a 2 s request: both finish it and refuse new connections; Leyyo then waits for the kept-alive connection and exits 1',
    async () => {
      const [fromLeyyo, fromNest] = await Promise.all([shutdownOf('leyyo'), shutdownOf('nest')]);
      // Both: the running request completes, a new connection is refused at once.
      for (const shutdown of [fromLeyyo, fromNest]) {
        assert.equal(shutdown.running.status, 200);
        assert.equal(shutdown.late.error, 'ECONNREFUSED');
      }
      assert.equal(fromLeyyo.running.body, '"done"');
      assert.equal(fromNest.running.body, 'done');
      // Nest: the idle connection ends at Node's keep-alive timeout (5 s), and Nest ends the
      // process with the signal it got, after its shutdown hooks.
      assert.equal(fromNest.exit.signal, 'SIGTERM');
      assert.ok(fromNest.exit.afterMs < 8_000, String(fromNest.exit.afterMs));
      // Leyyo, a defect: the connection that answered stays open after its answer, so closing
      // the server waits its whole drain time (10 s), which is also the time limit of the drain
      // hook; the hook fails and the process exits 1. With `Connection: close` it exits 0 as soon
      // as the request is answered.
      assert.equal(fromLeyyo.exit.code, 1);
      assert.ok(fromLeyyo.exit.afterMs >= 9_000, String(fromLeyyo.exit.afterMs));
      assert.match(
        fromLeyyo.output,
        /drain hook HttpServerHost\.stop did not finish within 10000 ms/,
      );
    },
    TEST_TIMEOUT_MS,
  );
});
