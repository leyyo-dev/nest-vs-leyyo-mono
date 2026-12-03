import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { NewRentalDto, RentalDto } from './rental.dto.ts';
import { Crud } from '../crud/crud.rule.ts';

/** The rentals of the shop. */
@Controller({ path: '/rentals' })
@Public()
export class RentalsController extends Crud({
  entity: 'rental',
  dto: RentalDto,
  create: NewRentalDto,
}) {}
