import { Controller } from '@nestjs/common';
import { CustomerDto, NewCustomerDto } from './customer.dto.ts';
import { CrudController } from '../mixin/crud.controller.ts';

/** The customers of the shop. */
@Controller('customers')
export class CustomersController extends CrudController({
  entity: 'customer',
  dto: CustomerDto,
  create: NewCustomerDto,
}) {}
