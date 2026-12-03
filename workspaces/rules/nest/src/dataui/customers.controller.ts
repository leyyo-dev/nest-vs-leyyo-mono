import { Controller } from '@nestjs/common';
import { Crud, type CrudController } from '@dataui/crud';
import { CustomersService } from './customers.service.ts';
import { crudOf } from './crud-options.ts';
import { CustomerDto, NewCustomerDto } from '../customers/customer.dto.ts';
import type { StoredRecord } from '../shop/shop-store.ts';

/** The customers of the shop on `@dataui/crud`. */
@Crud(crudOf(CustomerDto, NewCustomerDto))
@Controller('customers')
export class CustomersController implements CrudController<StoredRecord> {
  constructor(readonly service: CustomersService) {}
}
