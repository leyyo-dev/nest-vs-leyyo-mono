import type { Framework, ShopReply } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';

/** What `GET /orders/:id/receipt` answers for the two orders once a variant works. */
export const RECEIPTS: readonly ShopReply[] = [
  { status: 200, body: { id: 'order-000001', totalCents: 79_900, isPaid: true } },
  { status: 200, body: { id: 'order-000002', totalCents: 159_800, isPaid: false } },
];

/** What one run of a variant showed: whether it listened, its answers and its output. */
export interface VariantRun {
  readonly replies: readonly ShopReply[];
  readonly output: string;
}

/**
 * Starts `dist/{entry}.js` of an application, asks for the receipts of both orders and stops it;
 * it throws when the application does not listen.
 */
export const receiptsOf = async (framework: Framework, entry: string): Promise<VariantRun> => {
  const app = await apps.start(framework, entry);
  try {
    const replies = [
      await app.send({ method: 'GET', path: '/orders/order-000001/receipt' }),
      await app.send({ method: 'GET', path: '/orders/order-000002/receipt' }),
    ];
    return { replies, output: app.output };
  } finally {
    await app.stop();
  }
};

/** The time limit of a scenario: it starts several processes. */
export const TEST_TIMEOUT_MS = 60_000;
