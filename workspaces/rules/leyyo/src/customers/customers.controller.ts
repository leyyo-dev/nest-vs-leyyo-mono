import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { CustomerDto, NewCustomerDto } from './customer.dto.ts';
import { Crud } from '../crud/crud.rule.ts';

/** The customers of the shop. */
@Controller({ path: '/customers' })
@Public()
export class CustomersController extends Crud({
  entity: 'customer',
  dto: CustomerDto,
  create: NewCustomerDto,
}) {}
