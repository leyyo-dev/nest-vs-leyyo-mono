import { Controller } from '@nestjs/common';
import { NewRentalDto, RentalDto } from './rental.dto.ts';
import { CrudController } from '../mixin/crud.controller.ts';

/** The rentals of the shop. */
@Controller('rentals')
export class RentalsController extends CrudController({
  entity: 'rental',
  dto: RentalDto,
  create: NewRentalDto,
}) {}
