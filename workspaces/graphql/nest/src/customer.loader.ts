import DataLoader from 'dataloader';
import type { CustomerRecord } from '@leyyo/nest-vs-leyyo-shared';
import type { OrderStore } from './order-store.ts';

/** The loaders of one request, created by the GraphQL context factory for every request. */
export interface Loaders {
  readonly customer: DataLoader<string, CustomerRecord | undefined>;
}

/** New loaders over the store; a loader caches per request, so it is never shared. */
export function createLoaders(store: OrderStore): Loaders {
  return {
    customer: new DataLoader<string, CustomerRecord | undefined>((ids) =>
      Promise.resolve(store.readCustomers(ids)),
    ),
  };
}
