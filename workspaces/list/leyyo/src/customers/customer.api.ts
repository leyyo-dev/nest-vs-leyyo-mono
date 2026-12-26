import { Fqn, Input, Output } from '@leyyo/core';
import {
  contract,
  Get,
  HttpApi,
  HttpList,
  httpListFilter,
  PageQuery,
  Post,
  Status,
} from '@leyyo/common-http';
import { FQN } from '../shop/namespace.ts';
import { CustomerDto } from './customer.dto.ts';

/**
 * The filter of `POST /customers/filter`: only these fields, the operators of their types and
 * `asc` / `desc`, so the document lists them as enums. `joinedAt` is ISO 8601 text.
 */
export const CustomerFilter = httpListFilter.requestOf(FQN.of('CustomerFilter'), {
  givenName: { type: 'text' },
  'address.city': { type: 'text' },
  'address.country': { type: 'text' },
  points: { type: 'number' },
  isMember: { type: 'boolean' },
  joinedAt: { type: 'text' },
});
/** A filter of the customers. */
export type CustomerFilter = InstanceType<typeof CustomerFilter>;

/** The HTTP API of the customers: `/customers`. */
@HttpApi('/customers')
@Fqn(FQN)
export class CustomerApi {
  /** A page of the customers (`limit`, `offset`). */
  @Get()
  @Input(PageQuery)
  @Output(HttpList.type(CustomerDto))
  list(input: PageQuery): Promise<HttpList<CustomerDto>> {
    return contract(input);
  }

  /**
   * A page of the customers that match a filter (`CustomerFilter`). A field, an operator or
   * values the list does not take are a 422, as a body of a wrong shape is.
   */
  @Post('/filter')
  @Input(CustomerFilter)
  @Output(HttpList.type(CustomerDto))
  @Status(200)
  filter(input: CustomerFilter): Promise<HttpList<CustomerDto>> {
    return contract(input);
  }
}
