import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { Crud } from '../crud/crud.rule.ts';
import { CustomerDto, NewCustomerDto } from '../customers/customer.dto.ts';
import type { StoredRecord } from '../shop/shop-store.ts';

/** The customers of the shop, their emails kept in lowercase: one handler of the rule overridden. */
@Controller({ path: '/customers' })
@Public()
export class CustomersController extends Crud({
  entity: 'customer',
  dto: CustomerDto,
  create: NewCustomerDto,
}) {
  /** The rule's route, input and output stay; only the body is new. */
  override create(input: NewCustomerDto): StoredRecord {
    input.email = input.email.toLowerCase();
    return super.create(input);
  }
}
