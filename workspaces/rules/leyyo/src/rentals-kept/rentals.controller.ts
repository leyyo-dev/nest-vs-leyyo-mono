import { IgnoreRules } from '@leyyo/core';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { Crud } from '../crud/crud.rule.ts';
import { NewRentalDto, RentalDto } from '../rentals/rental.dto.ts';

/** The rentals of the shop, which are kept: the rule's `DELETE` route is dropped. */
@Controller({ path: '/rentals' })
@Public()
export class RentalsController extends Crud({
  entity: 'rental',
  dto: RentalDto,
  create: NewRentalDto,
}) {
  /** The rule's handler without the rule's decorators. */
  @IgnoreRules()
  override remove(): void {
    // Not a route here.
  }
}
