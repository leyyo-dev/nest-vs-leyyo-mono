import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import {
  InventoryClient,
  ReserveDto,
  type Reservation,
  type Stock,
} from '@leyyo/nest-vs-leyyo-sdk-nest-inventory-sdk';

/** A regional inventory: it serves the same routes and asks the central inventory, catching nothing. */
@Controller('inventory')
export class RegionalController {
  constructor(private readonly central: InventoryClient) {}

  /** How many of an article are left, as the central inventory says. */
  @Get(':sku')
  one(@Param('sku') sku: string): Promise<Stock> {
    return this.central.one(sku);
  }

  /** Holds articles back at the central inventory. */
  @Post('reservations')
  reserve(@Body() body: ReserveDto): Promise<Reservation> {
    return this.central.reserve({ sku: body.sku, quantity: body.quantity });
  }
}
