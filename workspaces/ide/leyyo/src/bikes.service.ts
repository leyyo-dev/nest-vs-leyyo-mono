import { config, Inject, Injectable } from '@leyyo/core';
import { PRICE_LIST, type PriceList } from './price-list.ts';
import { Reservation } from './reservation.ts';
import type { ReserveBike } from './reserve-bike.ts';
import { ShopConfig } from './shop.config.ts';

/** Holds bikes back for the customers of the shop. */
@Injectable()
export class BikesService {
  @Inject(PRICE_LIST)
  private accessor _prices!: PriceList;

  /** Holds bikes back and says what they cost with their extras. */
  reserve(order: ReserveBike): Reservation {
    const extrasCents = order.extras.reduce((sum, e) => sum + e.priceCents, 0);
    const reservation = new Reservation();
    reservation.bikeId = order.bikeId;
    reservation.customerId = order.customerId;
    reservation.quantity = order.quantity;
    reservation.totalCents = (this._prices.priceOf(order.bikeId) + extrasCents) * order.quantity;
    reservation.currency = config.get(ShopConfig).currency;
    return reservation;
  }
}
