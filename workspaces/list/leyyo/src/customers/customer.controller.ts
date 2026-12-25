import { Fqn } from '@leyyo/core';
import {
  httpListFilter,
  type HttpFilterFields,
  type HttpFilterRequest,
  type HttpList,
  type PageQuery,
} from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { customersOfShop, type CustomerRecord } from '../shop/customer-store.ts';
import { FQN } from '../shop/namespace.ts';
import { CustomerApi } from './customer.api.ts';

/** The fields `POST /customers/filter` filters and sorts by; `email` and the hidden ones are not among them. */
const CUSTOMER_FIELDS: HttpFilterFields<CustomerRecord> = {
  givenName: { type: 'text', of: (c) => c.givenName },
  'address.city': { type: 'text', of: (c) => c.address.city },
  'address.country': { type: 'text', of: (c) => c.address.country },
  points: { type: 'number', of: (c) => c.points },
  isMember: { type: 'boolean', of: (c) => c.isMember },
  joinedAt: { type: 'text', of: (c) => c.joinedAt },
};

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

  /** `filter` of `CustomerApi`; `ValidationError` (422) for a field, an operator or values it does not take. */
  override filter(input: HttpFilterRequest): Promise<HttpList<CustomerRecord>> {
    return Promise.try(() =>
      httpListFilter.page(httpListFilter.apply(this._customers, input, CUSTOMER_FIELDS), input),
    );
  }
}
