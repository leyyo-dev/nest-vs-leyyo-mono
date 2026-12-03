import { Controller } from '@nestjs/common';
import { Crud, type CrudController } from '@nestjsx/crud';
import { RentalsService } from './rentals.service.ts';
import { crudOf } from './crud-options.ts';
import { RentalDto, NewRentalDto } from '../rentals/rental.dto.ts';
import type { StoredRecord } from '../shop/shop-store.ts';

/** The rentals of the shop on `@nestjsx/crud`. */
@Crud(crudOf(RentalDto, NewRentalDto))
@Controller('rentals')
export class RentalsController implements CrudController<StoredRecord> {
  constructor(readonly service: RentalsService) {}
}
