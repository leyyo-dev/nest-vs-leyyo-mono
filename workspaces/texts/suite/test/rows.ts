import type { ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';

/**
 * The rows of the topic: Leyyo as its READMEs set it up, Leyyo with `@leyyo/i18n-locale`
 * attached, NestJS with the texts kept by hand, NestJS with nestjs-i18n.
 */
const ROWS = ['leyyo', 'locale', 'hand', 'i18n'] as const;

/** A row's name. */
export type Row = (typeof ROWS)[number];

const ENTRIES: Readonly<Record<Row, readonly ['leyyo' | 'nest', string]>> = {
  leyyo: ['leyyo', 'main'],
  locale: ['leyyo', 'locale.main'],
  hand: ['nest', 'main'],
  i18n: ['nest', 'i18n.main'],
};

/** What a row answered: the status, the body and the two headers about the language. */
export interface Answer {
  readonly status: number;
  readonly body: unknown;
  readonly contentLanguage: string | null;
  readonly vary: string | null;
}

/** A request of a scenario; `language` is its `Accept-Language`, left out when `undefined`. */
export interface Ask {
  readonly path: string;
  readonly language?: string | undefined;
  readonly body?: unknown;
}

/** One value per row. */
export type PerRow<T> = Readonly<Record<Row, T>>;

/** The four running applications. */
export class Rows {
  private constructor(private readonly _apps: PerRow<ShopApp>) {}

  /** Starts every row; DEPLOY_ENV names the environment of the Leyyo rows. */
  static async start(): Promise<Rows> {
    const started = await Promise.all(
      ROWS.map(async (r) => {
        const app = await apps.start(ENTRIES[r][0], ENTRIES[r][1], { DEPLOY_ENV: 'staging' });
        return [r, app] as const;
      }),
    );
    return new Rows(Object.fromEntries(started) as Record<Row, ShopApp>);
  }

  /** One application. */
  of(row: Row): ShopApp {
    return this._apps[row];
  }

  /** Sends a request to one row: a `POST` when it has a body, else a `GET`. */
  async ask(row: Row, ask: Ask): Promise<Answer> {
    const response = await fetch(`${this._apps[row].url}${ask.path}`, {
      method: ask.body === undefined ? 'GET' : 'POST',
      headers: {
        ...(ask.language === undefined ? {} : { 'Accept-Language': ask.language }),
        ...(ask.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      ...(ask.body === undefined ? {} : { body: JSON.stringify(ask.body) }),
    });
    return {
      status: response.status,
      body: await response.json(),
      contentLanguage: response.headers.get('content-language'),
      vary: response.headers.get('vary'),
    };
  }

  /** Sends the same request to every row. */
  async all(ask: Ask): Promise<PerRow<Answer>> {
    const answers = await Promise.all(ROWS.map(async (r) => [r, await this.ask(r, ask)] as const));
    return Object.fromEntries(answers) as Record<Row, Answer>;
  }

  /** Stops every row. */
  async stop(): Promise<void> {
    await Promise.all(ROWS.map((r) => this._apps[r].stop()));
  }
}

/** The same value of every row's answer. */
export const each = <T>(answers: PerRow<Answer>, read: (answer: Answer) => T): PerRow<T> =>
  Object.fromEntries(ROWS.map((r) => [r, read(answers[r])])) as Record<Row, T>;

/** The `message` of an error answer. */
export const messageOf = (answer: Answer): unknown =>
  (answer.body as { message?: unknown }).message;

/** The same value for every row. */
export const same = <T>(value: T): PerRow<T> =>
  Object.fromEntries(ROWS.map((r) => [r, value])) as Record<Row, T>;
