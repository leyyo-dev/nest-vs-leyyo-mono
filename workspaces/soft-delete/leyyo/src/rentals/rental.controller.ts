import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { EntityController } from '@leyyo/entity-http';
import { RentalApi } from './rental.api.ts';
import { Rental } from './rental.ts';

/** The rentals over HTTP; each answer names the bike with its lookup. */
@Controller()
@Public()
export class RentalController extends EntityController(RentalApi, Rental) {}
