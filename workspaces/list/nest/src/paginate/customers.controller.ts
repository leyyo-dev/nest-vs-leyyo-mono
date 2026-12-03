import { Controller, Get } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  paginate,
  Paginate,
  PaginatedSwaggerDocs,
  type Paginated,
  type PaginateQuery,
} from 'nestjs-paginate';
import { Repository } from 'typeorm';
import { CUSTOMER_PAGINATION } from './customer-pagination.ts';
import { CustomerEntity } from './customer.entity.ts';

/** The customers of the shop on `nestjs-paginate`: one `GET` with the page, sort and filters in the query. */
@Controller('customers')
export class CustomersController {
  constructor(
    @InjectRepository(CustomerEntity)
    private readonly customers: Repository<CustomerEntity>,
  ) {}

  /** A page of the customers. */
  @Get()
  @PaginatedSwaggerDocs(CustomerEntity, CUSTOMER_PAGINATION)
  findAll(@Paginate() query: PaginateQuery): Promise<Paginated<CustomerEntity>> {
    return paginate(query, this.customers, CUSTOMER_PAGINATION);
  }
}
