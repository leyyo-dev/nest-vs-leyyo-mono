import { Controller } from '@nestjs/common';
import { CrudController } from '../mixin/crud.controller.ts';
import { NewRentalDto, RentalDto } from '../rentals/rental.dto.ts';

/** The rentals of the shop, which are kept: `remove` overridden without its route decorator. */
@Controller('rentals')
export class RentalsController extends CrudController({
  entity: 'rental',
  dto: RentalDto,
  create: NewRentalDto,
}) {
  /** The mixin's handler without its decorators. */
  override remove(): void {
    // Not a route here.
  }
}
