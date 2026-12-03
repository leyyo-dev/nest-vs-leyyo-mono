import type { Framework, ShopRequest } from '@leyyo/nest-vs-leyyo-shared/testing';
import { ADA, clearIn, GRACE, LINUS } from './customers.ts';
import { post, runOf, type Run, type Step } from './runs.ts';

/** The routes of the customers, one per place the record may show in; both applications have them. */
const PLACES = {
  log: post('/customers/log', ADA),
  'log-nested': post('/customers/log-nested', ADA),
  'log-list': post('/customers/log-list', { customers: [ADA, LINUS] }),
  'log-copy': post('/customers/log-copy', ADA),
  'log-row': post('/customers/log-row'),
  'log-text': post('/customers/log-text', ADA),
  'fail-field': post('/customers/fail-field', ADA),
  'fail-record': post('/customers/fail-record', ADA),
  'fail-text': post('/customers/fail-text', ADA),
  'fail-500': post('/customers/fail-500', ADA),
  'fail-chain': post('/customers/fail-chain', ADA),
  'fail-chain-409': post('/customers/fail-chain-409', ADA),
} satisfies Record<string, ShopRequest>;

/** A place of the topic. */
export type Place = keyof typeof PLACES;

const ORDER = Object.keys(PLACES) as Place[];

/** Which personal fields are in clear at a place: in the answer the caller gets, and in the log. */
export interface Leak {
  readonly client: string;
  readonly log: string;
}

/** A run of every place against one entry point. */
export class PlacesRun {
  constructor(private readonly _run: Run) {}

  /** The request of a place: its answer and what was logged for it. */
  step(place: Place): Step {
    const step = this._run.steps[ORDER.indexOf(place)];
    if (step === undefined) {
      throw new Error(`no answer for ${place}:\n${this._run.output}`);
    }
    return step;
  }

  /** The status of the answer of a place. */
  status(place: Place): number {
    return this.step(place).reply.status;
  }

  /** What is in clear at a place (`clearIn`). */
  leak(place: Place): Leak {
    const { reply, log } = this.step(place);
    return {
      client: clearIn(JSON.stringify(reply.body), ADA, LINUS, GRACE),
      log: clearIn(log, ADA, LINUS, GRACE),
    };
  }

  /** `leak` of several places, or of all of them. */
  leaks(places: readonly Place[] = ORDER): Partial<Record<Place, Leak>> {
    return Object.fromEntries(places.map((p) => [p, this.leak(p)]));
  }
}

const cache = new Map<string, Promise<PlacesRun>>();

/**
 * Sends the request of every place to an entry point, in one process; a second call with the same
 * arguments gets the same run.
 */
export const placesOf = (
  framework: Framework,
  entry: string,
  env: Readonly<Record<string, string>> = {},
): Promise<PlacesRun> => {
  const key = `${framework} ${entry} ${JSON.stringify(env)}`;
  let run = cache.get(key);
  if (run === undefined) {
    run = runOf(framework, entry, { env, requests: ORDER.map((p) => PLACES[p]) }).then(
      (r) => new PlacesRun(r),
    );
    cache.set(key, run);
  }
  return run;
};

/** The leak of a place where nothing is in clear. */
export const NONE: Leak = { client: '', log: '' };

/** All three fields. */
export const ALL = 'email phone taxNo';
