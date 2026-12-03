import { Controller } from '@nestjs/common';
import { NaiveCrudController } from './crud.controller.ts';
import { CustomerDto, NewCustomerDto } from '../customers/customer.dto.ts';

/** The customers of the shop on the naive mixin. */
@Controller('customers')
export class CustomersController extends NaiveCrudController({
  entity: 'customer',
  dto: CustomerDto,
  create: NewCustomerDto,
}) {}
