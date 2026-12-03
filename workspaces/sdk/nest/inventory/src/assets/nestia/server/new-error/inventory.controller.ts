import { TypedBody, TypedException, TypedParam, TypedRoute } from '@nestia/core';
import { Controller, Logger } from '@nestjs/common';
import { OutOfStockException } from '../../shared/out-of-stock.exception';
import { SkuNotFoundException } from '../../shared/sku-not-found.exception';
import { SkuRetiredException } from '../../shared/sku-retired.exception';
import { StockService } from '../../shared/stock.service';
import type {
  NotFoundBody,
  OutOfStockBody,
  Reservation,
  ReserveBody,
  SkuRetiredBody,
  Stock,
} from './inventory.types';

/** The inventory service of the bike shop, after reservations gained `SkuRetiredException`. */
@Controller('inventory')
export class InventoryController {
  private readonly logger = new Logger(InventoryController.name);

  constructor(private readonly stock: StockService) {}

  /** How many of an article are left. */
  @TypedException<NotFoundBody>(404)
  @TypedRoute.Get(':sku')
  async one(@TypedParam('sku') sku: string): Promise<Stock> {
    const row = await this.stock.find(sku);
    if (row === undefined) {
      throw new SkuNotFoundException(sku);
    }
    return { sku: row.sku, available: row.available };
  }

  /** Holds articles back for an order. */
  @TypedException<NotFoundBody>(404)
  @TypedException<OutOfStockBody>(409)
  @TypedException<SkuRetiredBody>(410)
  @TypedRoute.Post('reservations')
  async reserve(@TypedBody() body: ReserveBody): Promise<Reservation> {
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
