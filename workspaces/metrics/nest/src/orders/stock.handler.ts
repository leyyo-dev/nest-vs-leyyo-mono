import { Controller } from '@nestjs/common';
import { EventPattern, Payload } from '@nestjs/microservices';
import { ORDER_PLACED } from '../shop/env.ts';
import { Seen } from '../shop/seen.ts';
import { OrderPlacedDto } from './order-placed.dto.ts';

/** Takes the bikes of a placed order off the shelf. */
@Controller()
export class StockHandler {
  constructor(private readonly seen: Seen) {}

  /** Handles a placed order. */
  @EventPattern<Record<string, OrderPlacedDto>>(ORDER_PLACED)
  placed(@Payload() order: OrderPlacedDto): void {
    this.seen.events += 1;
    this.seen.bikesSold += order.quantity;
  }
}
