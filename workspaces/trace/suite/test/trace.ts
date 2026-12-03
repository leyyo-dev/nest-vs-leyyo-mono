import type { Framework } from '@leyyo/nest-vs-leyyo-shared/testing';
import { runOf, type Run, type Step, type TraceRequest } from './runs.ts';

/** The id the caller sends with the first checkout. */
export const GIVEN_ID = 'nvl-corr-482';

/** An id of 2,000 characters. */
export const LONG_ID = 'x'.repeat(2_000);

/** An id with a quote, a space and angle brackets. */
export const ODD_ID = 'nvl "482" <b>';

/** The email of the body and the email of the query: the personal data of a checkout. */
export const EMAIL = 'ada@velo.example';
export const NOTIFY = 'grace@velo.example';

const BODY = { sku: 'bike-7', quantity: 1, email: EMAIL };
const QUERY = `?notify=${encodeURIComponent(NOTIFY)}`;

const checkout = (name: string, route: string, correlationId?: string): TraceRequest => ({
  name,
  path: `/orders/o-1001/${route}${QUERY}`,
  body: BODY,
  ...(correlationId === undefined ? {} : { correlationId }),
});

/** The requests of a run with the stock server down; both applications have the routes. */
const REQUESTS = [
  checkout('given', 'checkout', GIVEN_ID),
  checkout('absent', 'checkout'),
  checkout('absent-2', 'checkout'),
  checkout('bare', 'checkout-bare', GIVEN_ID),
  checkout('broken', 'checkout-broken', GIVEN_ID),
  checkout('paused', 'checkout-paused', GIVEN_ID),
  checkout('long', 'checkout', LONG_ID),
  checkout('odd', 'checkout', ODD_ID),
] as const;

/** A request of `REQUESTS`. */
export type StepName = (typeof REQUESTS)[number]['name'];

/** A run with the stock server down, asked by the names of its requests. */
export interface Trace {
  readonly run: Run;
  step(name: StepName): Step;
}

const traces = new Map<string, Promise<Trace>>();

/**
 * The run of an entry point with the stock server down, started once per test file: the
 * scenarios of a file read the same answers and lines.
 */
export const traceOf = (
  framework: Framework,
  entry: string,
  env: Readonly<Record<string, string>> = {},
): Promise<Trace> => {
  const key = `${framework} ${entry} ${JSON.stringify(env)}`;
  let trace = traces.get(key);
  if (trace === undefined) {
    trace = runOf(framework, entry, { env, requests: REQUESTS }).then((run) => ({
      run,
      step: (name: StepName): Step => {
        const step = run.steps[name];
        if (step === undefined) {
          return { reply: { status: 0, statusText: '', body: '', text: '', headers: {} }, log: '' };
        }
        return step;
      },
    }));
    traces.set(key, trace);
  }
  return trace;
};

/** One good checkout with the stock server up. */
export const goodOf = async (framework: Framework, entry: string): Promise<Step | undefined> => {
  const run = await runOf(framework, entry, {
    isStockUp: true,
    requests: [checkout('good', 'checkout', GIVEN_ID)],
  });
  return run.steps['good'];
};

/** What neither answer of a 500 may hold: the names, the address and the frames of the failure. */
const INTERNALS = [
  'ECONNREFUSED',
  '127.0.0.1',
  'StockUnavailable',
  'CheckoutFailed',
  'stock store',
  '    at ',
  'bike-7',
  EMAIL,
  NOTIFY,
] as const;

/** The internals a text holds. */
export const internalsIn = (text: string): string[] => INTERNALS.filter((i) => text.includes(i));

/** A v4 UUID. */
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** The paths of a parsed JSON line whose values hold one of the texts, sorted. */
export const pathsHolding = (value: unknown, texts: readonly string[]): string[] => {
  const found: string[] = [];
  const walk = (node: unknown, path: string): void => {
    if (typeof node === 'string') {
      if (texts.some((t) => node.includes(t))) {
        found.push(path);
      }
    } else if (Array.isArray(node)) {
      node.forEach((item) => {
        walk(item, `${path}[]`);
      });
    } else if (typeof node === 'object' && node !== null) {
      for (const [key, item] of Object.entries(node)) {
        walk(item, path === '' ? key : `${path}.${key}`);
      }
    }
  };
  walk(value, '');
  return [...new Set(found)].sort();
};
