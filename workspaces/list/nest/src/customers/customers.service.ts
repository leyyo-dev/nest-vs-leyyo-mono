import { Injectable } from '@nestjs/common';
import { customersOfShop, type CustomerRecord } from '../shop/customer-store.ts';
import type { CustomerDto } from './customer.dto.ts';
import type { PageDto } from './page.dto.ts';
import type { PageQueryDto } from './page-query.dto.ts';

/** The customers of the shop, kept in memory. */
@Injectable()
export class CustomersService {
  private readonly customers = customersOfShop();

  /** Every customer, as stored. */
  findAll(): readonly CustomerRecord[] {
    return this.customers;
  }

  /** A page of a list as the API answers it: only the fields of `CustomerDto`. */
  page(
    all: readonly CustomerRecord[],
    { limit, offset }: Pick<PageQueryDto, 'limit' | 'offset'>,
  ): PageDto<CustomerDto> {
    const items = all
      .slice(offset, offset + limit)
      .map(({ id, givenName, email, address, points, isMember, joinedAt }) => ({
        id,
        givenName,
        email,
        address,
        points,
        isMember,
        joinedAt,
      }));
    // The documented form: a DTO class as the type of a plain object.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- as the NestJS documentation returns a DTO
    return { items, pagination: { limit, offset, total: all.length } };
  }
}
