import { Inject, Input, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import type { BikeRow } from '../shop/bike-data.ts';
import { BikeDto, BikeIdDto } from '../shop/bike.dto.ts';
import { StockService } from '../shop/stock.service.ts';

/** The bikes of the web shop over HTTP; the mistake: the handler returns the row as it is kept. */
@Controller({ path: '/bikes' })
@Public()
export class BikesController {
  @Inject(StockService)
  private accessor _stock!: StockService;

  /** One bike. */
  @Get('/:id')
  @Input(BikeIdDto)
  @Output(BikeDto)
  one(input: BikeIdDto): BikeRow {
    return this._stock.bikeOf(input.id);
  }
}
