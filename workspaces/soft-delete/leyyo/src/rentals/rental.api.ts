import { HttpApi } from '@leyyo/common-http';
import { EntityApi } from '@leyyo/entity-http';
import { Rental } from './rental.ts';

/** The routes of the rentals the shop serves. */
@HttpApi('/rentals')
export class RentalApi extends EntityApi(Rental, { routes: ['list', 'create', 'one'] }) {}
