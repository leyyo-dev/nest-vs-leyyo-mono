import { Fqn } from '@leyyo/core';
import { httpListFilter, type HttpList, type PageQuery } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { customersOfShop, type CustomerRecord } from '../shop/customer-store.ts';
import { FQN } from '../shop/namespace.ts';
import { CustomerApi, type CustomerFilter } from './customer.api.ts';

/** Serves `CustomerApi` from the customers kept in memory. */
@Controller()
@Public()
@Fqn(FQN)
export class CustomerController extends CustomerApi {
  private readonly _customers = customersOfShop();

  /** `list` of `CustomerApi`. */
  override list(input: PageQuery): Promise<HttpList<CustomerRecord>> {
    return Promise.resolve(httpListFilter.page(this._customers, input));
  }

  /**
   * `filter` of `CustomerApi`: the fields of `CustomerFilter`, each read by its dotted name;
   * `ValidationError` (422) for a field, an operator or values it does not take.
   */
  override filter(input: CustomerFilter): Promise<HttpList<CustomerRecord>> {
    return Promise.try(() =>
      httpListFilter.page(httpListFilter.apply(this._customers, input), input),
    );
  }
}
