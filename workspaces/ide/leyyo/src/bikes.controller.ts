import { Inject, Input, Output } from '@leyyo/core';
import { Post } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { BikesService } from './bikes.service.ts';
import { Reservation } from './reservation.ts';
import { ReserveBike } from './reserve-bike.ts';

/** The bikes of the shop. */
@Controller({ path: '/bikes' })
@Public()
export class BikesController {
  @Inject(BikesService)
  private accessor _bikes!: BikesService;

  /** Holds bikes back for a customer. */
  @Post('/:bikeId/reservations')
  @Input(ReserveBike)
  @Output(Reservation)
  reserve(order: ReserveBike): Reservation {
    return this._bikes.reserve(order);
  }
}
