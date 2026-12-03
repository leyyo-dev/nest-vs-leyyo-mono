import type { ShopReply, ShopRequest } from '@leyyo/nest-vs-leyyo-shared/testing';
import { get, type VariantRun } from './runs.ts';

/** One use of a decorator, as both applications answer it. */
export interface Use {
  readonly className: string;
  readonly member?: string;
  readonly decorator: string;
  readonly kind?: string;
  readonly format?: string;
  readonly roles?: readonly string[];
}

/** The three lookups, in the order `listsOf` reads them. */
export const LOOKUPS: readonly ShopRequest[] = [
  get('/decorators/audited'),
  get('/decorators/back-office'),
  get('/decorators/roles'),
];

/** What the three lookups of a run answered. */
export interface Lists {
  readonly audited: readonly string[];
  readonly backOffice: readonly Use[];
  readonly roles: readonly Use[];
}

const usesOf = (reply: ShopReply | undefined, field: 'classes' | 'uses'): unknown => {
  if (reply?.status !== 200) {
    throw new Error(`a lookup answered ${String(reply?.status)}: ${JSON.stringify(reply?.body)}`);
  }
  return (reply.body as Record<string, unknown>)[field];
};

const keyOf = (use: Use): string => `${use.className}.${use.member ?? ''}@${use.decorator}`;

/** A list in an order of its own, so two sides that found the same uses compare equal. */
export const sorted = (uses: readonly Use[]): readonly Use[] =>
  [...uses].sort((a, b) => keyOf(a).localeCompare(keyOf(b)));

/** The lists of a run that sent `LOOKUPS`, each sorted; FQNs lose `prefix` (`velo.shop.`). */
export const listsOf = (run: VariantRun, prefix = ''): Lists => {
  const short = (uses: readonly Use[]): readonly Use[] =>
    sorted(uses.map((u) => ({ ...u, decorator: u.decorator.replace(prefix, '') })));
  return {
    audited: [...(usesOf(run.replies[0], 'classes') as string[])].sort(),
    backOffice: short(usesOf(run.replies[1], 'uses') as Use[]),
    roles: short(usesOf(run.replies[2], 'uses') as Use[]),
  };
};

/** The back-office methods of the shop with no mistake in it, sorted, without the FQN prefix. */
export const BACK_OFFICE: readonly Use[] = [
  { className: 'OrdersService', member: 'dailySales', decorator: 'Report', kind: 'daily' },
  { className: 'OrdersService', member: 'ordersFile', decorator: 'Export', format: 'csv' },
  { className: 'RefundsService', member: 'monthlyRefunds', decorator: 'Report', kind: 'monthly' },
  { className: 'StockService', member: 'stockLevels', decorator: 'Report', kind: 'daily' },
];
