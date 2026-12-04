// The warehouse service, a process of its own that the shops call. While it hangs, it accepts a
// request and holds it for `HANG_MS` (30 seconds by default) before it answers; told to answer,
// it answers at once. It counts what reached it: `GET /control/stats`. `POST /control/hang`,
// `POST /control/answer` and `POST /control/reset` switch and clear it. It listens on a free port
// and prints it.
import { createServer, type ServerResponse } from 'node:http';

const HANG_MS = Number(process.env['HANG_MS'] ?? 30_000);

/** What reached the warehouse since the last reset. */
const stats = {
  /** Requests accepted, by method. */
  gets: 0,
  posts: 0,
  /** Requests held now, and the most held at once. */
  open: 0,
  peakOpen: 0,
  /** Requests whose caller closed the connection before the answer. */
  canceled: 0,
  /** Requests that were answered. */
  answered: 0,
  /** When the requests for each article came, in milliseconds since the reset. */
  arrivals: {} as Record<string, number[]>,
};
let isHanging = true;
let resetAt = Date.now();

const answer = (res: ServerResponse, status: number, body: unknown): void => {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
};

const serve = (sku: string, res: ServerResponse): void => {
  (stats.arrivals[sku] ??= []).push(Date.now() - resetAt);
  stats.open++;
  stats.peakOpen = Math.max(stats.peakOpen, stats.open);
  const reply = (): void => {
    stats.answered++;
    answer(res, 200, { sku, available: 3 });
  };
  const timer = isHanging ? setTimeout(reply, HANG_MS) : undefined;
  res.once('close', () => {
    stats.open--;
    if (!res.writableFinished) {
      stats.canceled++;
      clearTimeout(timer);
    }
  });
  if (timer === undefined) {
    reply();
  }
};

const control = (action: string | undefined, res: ServerResponse): void => {
  if (action === 'hang' || action === 'answer') {
    isHanging = action === 'hang';
  } else if (action === 'reset') {
    resetAt = Date.now();
    Object.assign(stats, { gets: 0, posts: 0, peakOpen: stats.open, canceled: 0, answered: 0 });
    stats.arrivals = {};
  } else if (action !== 'stats') {
    answer(res, 404, { message: 'Not found' });
    return;
  }
  answer(res, 200, { ...stats, isHanging });
};

const server = createServer((req, res) => {
  const [, area, name] = (req.url ?? '').split('/');
  // The body of a reservation is not needed; it is read away so the request ends.
  req.resume();
  if (area === 'control') {
    control(name, res);
  } else if (area === 'stock' && name !== undefined && req.method === 'GET') {
    stats.gets++;
    serve(decodeURIComponent(name), res);
  } else if (area === 'reservations' && req.method === 'POST') {
    stats.posts++;
    serve('reserved', res);
  } else {
    answer(res, 404, { message: 'Not found' });
  }
});

server.listen(0, '127.0.0.1', () => {
  const address = server.address();
  process.stdout.write(`${String(typeof address === 'object' ? address?.port : '')}\n`);
});
process.once('SIGTERM', () => {
  server.closeAllConnections();
  server.close();
});
