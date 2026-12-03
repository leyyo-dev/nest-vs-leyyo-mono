import { Controller } from '@nestjs/common';
import { CustomerDto, NewCustomerDto } from '../customers/customer.dto.ts';
import { CrudController } from '../mixin/crud.controller.ts';
import type { StoredRecord } from '../shop/shop-store.ts';

/** The customers of the shop, their emails kept in lowercase: one handler overridden as it is. */
@Controller('customers')
export class CustomersController extends CrudController({
  entity: 'customer',
  dto: CustomerDto,
  create: NewCustomerDto,
}) {
  /** Only the body is new; no decorator is repeated. */
  override create(body: NewCustomerDto): StoredRecord {
    body.email = body.email.toLowerCase();
    return super.create(body);
  }
}
