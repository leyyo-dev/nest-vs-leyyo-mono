// The warehouse service, a process of its own that both shops call: `GET /stock/:run` works for
// 1.2 seconds in steps, stops when its caller cancels the request, and records whether that
// happened and whether the work was finished; `GET /runs/:run` answers the record. It listens on
// a free port and prints it.
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';

/** What the warehouse saw of one request. */
interface Seen {
  isStarted: boolean;
  isCanceled: boolean;
  isFinished: boolean;
  steps: number;
  /** The `Request-Timeout` header of the request, when it came with one. */
  requestTimeout?: string;
}

const STEPS = 12;
const STEP_MS = 100;
const seen = new Map<string, Seen>();

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

const answer = (res: ServerResponse, status: number, body: unknown): void => {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
};

const stock = async (run: string, req: IncomingMessage, res: ServerResponse): Promise<void> => {
  const timeout = req.headers['request-timeout'];
  const record: Seen = {
    isStarted: true,
    isCanceled: false,
    isFinished: false,
    steps: 0,
    ...(typeof timeout === 'string' ? { requestTimeout: timeout } : {}),
  };
  seen.set(run, record);
  res.once('close', () => {
    record.isCanceled = !res.writableFinished;
  });
  for (let step = 0; step < STEPS; step++) {
    await sleep(STEP_MS);
    if (record.isCanceled) {
      return;
    }
    record.steps++;
  }
  record.isFinished = true;
  answer(res, 200, { run, available: 3 });
};

const server = createServer((req, res) => {
  const [, area, run] = (req.url ?? '').split('/');
  if (area === 'stock' && run !== undefined) {
    void stock(decodeURIComponent(run), req, res);
    return;
  }
  if (area === 'runs' && run !== undefined) {
    answer(
      res,
      200,
      seen.get(decodeURIComponent(run)) ?? {
        isStarted: false,
        isCanceled: false,
        isFinished: false,
        steps: 0,
      },
    );
    return;
  }
  answer(res, 404, { message: 'Not found' });
});

server.listen(0, '127.0.0.1', () => {
  const address = server.address();
  process.stdout.write(`${String(typeof address === 'object' ? address?.port : '')}\n`);
});
process.once('SIGTERM', () => {
  server.closeAllConnections();
  server.close();
});
