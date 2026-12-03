import { Body, Controller, Post } from '@nestjs/common';
import { constructed } from '../shop/constructions.ts';
import { PlaceOrderDto } from '../shop/place-order.dto.ts';
import { StockService } from './stock.service.ts';

/** The stock service over HTTP. */
@Controller('stock')
export class StockController {
  constructor(private readonly stock: StockService) {
    constructed('StockController');
  }

  /** Holds bikes back for an order. */
  @Post('reservations')
  reserve(@Body() input: PlaceOrderDto): PlaceOrderDto {
    return this.stock.reserve(input);
  }
}
