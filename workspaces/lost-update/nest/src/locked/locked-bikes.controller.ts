import { Controller, HttpCode, Param, ParseIntPipe, Post } from '@nestjs/common';
import { Bike } from '../saved/bike.entity.ts';
import { StockService } from './stock.service.ts';

/** The sale of a bike under a pessimistic lock. */
@Controller('locked/bikes')
export class LockedBikesController {
  constructor(private readonly stock: StockService) {}

  /** Sells one bike. */
  @Post(':id/sell')
  @HttpCode(200)
  sell(@Param('id', ParseIntPipe) id: number): Promise<Bike | null> {
    return this.stock.sell(id);
  }
}
