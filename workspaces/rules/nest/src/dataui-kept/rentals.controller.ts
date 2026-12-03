import { Controller } from '@nestjs/common';
import { Crud, type CrudController } from '@dataui/crud';
import { crudOf } from '../dataui/crud-options.ts';
import { RentalsService } from '../dataui/rentals.service.ts';
import { NewRentalDto, RentalDto } from '../rentals/rental.dto.ts';
import type { StoredRecord } from '../shop/shop-store.ts';

/** The rentals of the shop, which are kept: the package's delete route is left out. */
@Crud({
  ...crudOf(RentalDto, NewRentalDto),
  routes: { only: ['getManyBase', 'getOneBase', 'createOneBase', 'updateOneBase'] },
})
@Controller('rentals')
export class RentalsController implements CrudController<StoredRecord> {
  constructor(readonly service: RentalsService) {}
}
