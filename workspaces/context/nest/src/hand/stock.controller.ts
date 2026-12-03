import { Body, Controller, Post, Req } from '@nestjs/common';
import { PlaceOrderDto } from '../shop/place-order.dto.ts';
import type { ShopRequest } from '../shop/shop-request.ts';
import { contextOf } from './context-of.ts';
import { StockService } from './stock.service.ts';

/** The stock service over HTTP. */
@Controller('stock')
export class StockController {
  constructor(private readonly stock: StockService) {}

  /** Holds bikes back for an order. */
  @Post('reservations')
  reserve(@Body() input: PlaceOrderDto, @Req() request: ShopRequest): PlaceOrderDto {
    return this.stock.reserve(input, contextOf(request));
  }
}
