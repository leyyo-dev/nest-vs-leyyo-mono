import { FilterOperator, FilterSuffix, type PaginateConfig } from 'nestjs-paginate';
import type { CustomerEntity } from './customer.entity.ts';

const TEXT = [
  FilterOperator.EQ,
  FilterOperator.IN,
  FilterOperator.SW,
  FilterOperator.ILIKE,
  FilterSuffix.NOT,
];
const NUMBER = [
  FilterOperator.EQ,
  FilterOperator.GT,
  FilterOperator.GTE,
  FilterOperator.LT,
  FilterOperator.LTE,
  FilterOperator.BTW,
  FilterOperator.IN,
  FilterSuffix.NOT,
];

/**
 * What the list of the customers sorts, searches and filters by; `email` is answered but
 * not filtered, `passwordHash` and `internalNote` are in no list. `PAGINATE_THROW=true` makes an
 * unknown filter column or operator a 400 (`throwOnInvalidFilter`, off by default).
 */
export const CUSTOMER_PAGINATION: PaginateConfig<CustomerEntity> = {
  sortableColumns: ['id', 'givenName', 'address.city', 'address.country', 'points', 'joinedAt'],
  defaultSortBy: [['id', 'ASC']],
  searchableColumns: ['givenName', 'address.city', 'address.country'],
  filterableColumns: {
    givenName: TEXT,
    'address.city': TEXT,
    'address.country': TEXT,
    points: NUMBER,
    isMember: [FilterOperator.EQ],
    joinedAt: NUMBER,
  },
  throwOnInvalidFilter: process.env['PAGINATE_THROW'] === 'true',
};
