import { Injectable, OnReady } from '@leyyo/core';
import { Repo } from '@leyyo/entity';
import { customersOfShop } from '../shop/customer-store.ts';
import { CustomerPlace } from './customer-place.ts';
import { ListedCustomer } from './listed-customer.ts';

/** The customers in the entity store `main`; the 25 of the shop are written at the start. */
@Injectable()
export class ListedCustomerRepo extends Repo<ListedCustomer> {
  constructor() {
    super(ListedCustomer, { collection: 'customers', ids: 'given' });
  }

  /** Writes the customers of the shop that are not there yet. */
  @OnReady()
  async seed(): Promise<void> {
    for (const record of customersOfShop()) {
      const { id, givenName, email, address, points, isMember, joinedAt } = record;
      if ((await this.find(id)) === undefined) {
        const place = Object.assign(new CustomerPlace(), address);
        await this.insert({ id, givenName, email, address: place, points, isMember, joinedAt });
      }
    }
  }
}
