import type { ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';

/** The loggers of the shop, by the name both applications give them. */
export const LOGGERS = ['velo.billing', 'velo.reports', 'velo.orders'] as const;

/** The four lines `GET /logs/:run` asks every logger to write, by the word in their message. */
const LEVELS = ['debug', 'info', 'warn', 'error'] as const;

/** Every line of a run when nothing is turned off: `velo.billing debug`, ... */
export const ALL_LINES: readonly string[] = LOGGERS.flatMap((l) =>
  LEVELS.map((level) => `${l} ${level}`),
);

/** The lines of some loggers at some levels, in the order of `ALL_LINES`. */
export const linesOf = (
  levels: Readonly<Record<(typeof LOGGERS)[number], readonly string[]>>,
): string[] =>
  LOGGERS.flatMap((l) => LEVELS.filter((v) => levels[l].includes(v)).map((v) => `${l} ${v}`));

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/**
 * Asks a process to write the lines of a run and reads which of them reached its output:
 * `{logger} {level}` for every line that names a logger of the shop and the run's message, in
 * whatever format the application logs (Leyyo's JSON, NestJS's text, pino's JSON).
 */
export const written = async (app: ShopApp, run: string): Promise<string[]> => {
  const reply = await app.send({ method: 'GET', path: `/logs/${run}` });
  if (reply.status !== 200) {
    throw new Error(`GET /logs/${run} answered ${String(reply.status)}`);
  }
  // The error line of velo.orders is never turned off by a scenario and is the last one written.
  await app.outputMatching(new RegExp(`velo\\.orders.*${run} error`), 3_000);
  await sleep(100);
  const found = new Set<string>();
  for (const line of app.output.split('\n')) {
    const logger = /velo\.(?:billing|reports|orders)/.exec(line)?.[0];
    const level = new RegExp(`${run} (debug|info|warn|error)`).exec(line)?.[1];
    if (logger !== undefined && level !== undefined) {
      found.add(`${logger} ${level}`);
    }
  }
  return ALL_LINES.filter((l) => found.has(l));
};

/** The JSON lines of a Leyyo process written by one logger. */
export const recordsOf = (
  app: ShopApp,
  logger: string,
): { message: string; level: string; fields?: Record<string, unknown> }[] =>
  app.output
    .split('\n')
    .filter((line) => line.startsWith('{') && line.includes(`"logger":"${logger}"`))
    .map((line) => JSON.parse(line) as { message: string; level: string });
