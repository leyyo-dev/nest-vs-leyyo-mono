import { Body, Controller, Get, Logger, Param, Post } from '@nestjs/common';
import {
  OutOfStockException,
  ReserveDto,
  SkuNotFoundException,
  SkuRetiredException,
  type Reservation,
  type Stock,
} from '@leyyo/nest-vs-leyyo-sdk-nest-inventory-sdk/new-error';
import { StockService } from '../../stock/stock.service.ts';

/** The inventory service of the bike shop, after reservations gained `SkuRetiredException`. */
@Controller('inventory')
export class InventoryController {
  private readonly logger = new Logger(InventoryController.name);

  constructor(private readonly stock: StockService) {}

  /** How many of an article are left. */
  @Get(':sku')
  async one(@Param('sku') sku: string): Promise<Stock> {
    const row = await this.stock.find(sku);
    if (row === undefined) {
      throw new SkuNotFoundException(sku);
    }
    return { sku: row.sku, available: row.available };
  }

  /** Holds articles back for an order. */
  @Post('reservations')
  async reserve(@Body() body: ReserveDto): Promise<Reservation> {
    this.logger.log(`reserving ${body.sku}`);
    if (body.sku === 'retired-fixie') {
      throw new SkuRetiredException(body.sku, 'city-e');
    }
    const row = await this.stock.find(body.sku);
    if (row === undefined) {
      throw new SkuNotFoundException(body.sku);
    }
    if (row.available < body.quantity) {
      throw new OutOfStockException(body.sku, row.available);
    }
    return { reservationId: this.stock.hold(), sku: body.sku, quantity: body.quantity };
  }
}
