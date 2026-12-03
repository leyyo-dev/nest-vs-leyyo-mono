import { Body, Controller, Post } from '@nestjs/common';
import { CustomerDto, NewCustomerDto } from '../customers/customer.dto.ts';
import { bodyOf, CrudController } from '../mixin/crud.controller.ts';
import type { StoredRecord } from '../shop/shop-store.ts';

/** The customers of the shop, their emails kept in lowercase: one handler of the mixin overridden. */
@Controller('customers')
export class CustomersController extends CrudController({
  entity: 'customer',
  dto: CustomerDto,
  create: NewCustomerDto,
}) {
  /** An override is a new function without the mixin's metadata: the route and its pipe again. */
  @Post()
  override create(@Body(bodyOf(NewCustomerDto)) body: NewCustomerDto): StoredRecord {
    body.email = body.email.toLowerCase();
    return super.create(body);
  }
}
