import { Fqn, Input, Output } from '@leyyo/core';
import {
  contract,
  Get,
  HttpApi,
  HttpFilterRequest,
  HttpList,
  PageQuery,
  Post,
  Status,
} from '@leyyo/common-http';
import { FQN } from '../shop/namespace.ts';
import { CustomerDto } from './customer.dto.ts';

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
   * A page of the customers that match a filter. The fields: `givenName`, `address.city`,
   * `address.country`, `points`, `isMember` and `joinedAt` (ISO 8601). A field, an operator or
   * values the list does not take are a 422, as a body of a wrong shape is.
   */
  @Post('/filter')
  @Input(HttpFilterRequest)
  @Output(HttpList.type(CustomerDto))
  @Status(200)
  filter(input: HttpFilterRequest): Promise<HttpList<CustomerDto>> {
    return contract(input);
  }
}
