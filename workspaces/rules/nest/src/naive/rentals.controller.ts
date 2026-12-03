import { Controller } from '@nestjs/common';
import { NaiveCrudController } from './crud.controller.ts';
import { RentalDto, NewRentalDto } from '../rentals/rental.dto.ts';

/** The rentals of the shop on the naive mixin. */
@Controller('rentals')
export class RentalsController extends NaiveCrudController({
  entity: 'rental',
  dto: RentalDto,
  create: NewRentalDto,
}) {}
