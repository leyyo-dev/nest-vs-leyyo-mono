import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { PriceList } from './price-list.ts';
import { ReservationDto } from './reservation.dto.ts';
import type { ReserveBikeDto } from './reserve-bike.dto.ts';

/** Holds bikes back for the customers of the shop. */
@Injectable()
export class BikesService {
  constructor(
    @Inject('PRICE_LIST') private readonly prices: PriceList,
    private readonly configService: ConfigService,
  ) {}

  /** Holds bikes back and says what they cost with their extras. */
  reserve(bikeId: string, order: ReserveBikeDto): ReservationDto {
    const extrasCents = order.extras.reduce((sum, e) => sum + e.priceCents, 0);
    const reservation = new ReservationDto();
    reservation.bikeId = bikeId;
    reservation.customerId = order.customerId;
    reservation.quantity = order.quantity;
    reservation.totalCents = (this.prices.priceOf(bikeId) + extrasCents) * order.quantity;
    reservation.currency = this.configService.get<string>('shop.currency') ?? '';
    return reservation;
  }
}
