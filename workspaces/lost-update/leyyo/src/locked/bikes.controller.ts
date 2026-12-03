import { Inject, Input, Output } from '@leyyo/core';
import { Post } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { BikeIdDto, type BikeRow } from '../bikes/bike.dto.ts';
import { StockService } from './stock.service.ts';

/** The sale of a bike under a pessimistic lock. */
@Controller({ path: '/locked/bikes' })
@Public()
export class LockedBikesController {
  @Inject(StockService)
  private accessor _stock!: StockService;

  /** Sells one bike. */
  @Post('/:id/sell')
  @Input(BikeIdDto)
  @Output('velo.shop.BikeRow | undefined')
  sell(input: BikeIdDto): Promise<BikeRow | undefined> {
    return this._stock.sell(input.id);
  }
}
