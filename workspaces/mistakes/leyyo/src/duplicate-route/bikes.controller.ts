import { Inject, Input, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import type { Bike } from '../shop/bike-data.ts';
import { BikeDto, BikeIdDto } from '../shop/bike.dto.ts';
import { StockService } from '../shop/stock.service.ts';

/** The bikes of the web shop over HTTP; the mistake: `GET /bikes/:id` is declared twice. */
@Controller({ path: '/bikes' })
@Public()
export class BikesController {
  @Inject(StockService)
  private accessor _stock!: StockService;

  /** One bike. */
  @Get('/:id')
  @Input(BikeIdDto)
  @Output(BikeDto)
  one(input: BikeIdDto): Bike {
    const { id, name, priceCents } = this._stock.bikeOf(input.id);
    return { id, name, priceCents };
  }

  /** One bike again, written later by someone who did not see the first: the name in capitals. */
  @Get('/:id')
  @Input(BikeIdDto)
  @Output(BikeDto)
  detail(input: BikeIdDto): Bike {
    const { id, name, priceCents } = this._stock.bikeOf(input.id);
    return { id, name: name.toUpperCase(), priceCents };
  }
}
