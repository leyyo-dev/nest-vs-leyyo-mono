import { Input, Output } from '@leyyo/core';
import { contract, Get, HttpApi, Post, Throws } from '@leyyo/common-http';
import { OutOfStockError } from '../v1/out-of-stock.error.ts';
import { ReservationDto, type Reservation } from '../v1/reservation.dto.ts';
import { ReserveDto, type Reserve } from '../v1/reserve.dto.ts';
import { SkuNotFoundError } from '../v1/sku-not-found.error.ts';
import { SkuDto, type Sku } from '../v1/sku.dto.ts';
import { StockDto, type Stock } from '../v1/stock.dto.ts';
import { SkuRetiredError } from './sku-retired.error.ts';

/** The inventory service of the bike shop; this version answers a retired article with a 410. */
@HttpApi('/inventory')
export class InventoryApi {
  /** How many of an article are left. */
  @Get('/:sku')
  @Input(SkuDto)
  @Output(StockDto)
  @Throws(SkuNotFoundError)
  one(input: Sku): Promise<Stock> {
    return contract(input);
  }

  /** Holds articles back for an order. */
  @Post('/reservations')
  @Input(ReserveDto)
  @Output(ReservationDto)
  @Throws(SkuNotFoundError, OutOfStockError, SkuRetiredError)
  reserve(input: Reserve): Promise<Reservation> {
    return contract(input);
  }
}
