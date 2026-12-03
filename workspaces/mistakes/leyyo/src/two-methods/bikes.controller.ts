import { Inject, Input, Output } from '@leyyo/core';
import { Get, Post } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import type { Bike } from '../shop/bike-data.ts';
import { BikeDto, BikeIdDto } from '../shop/bike.dto.ts';
import { StockService } from '../shop/stock.service.ts';

/** The bikes of the web shop over HTTP: one handler under two HTTP methods. */
@Controller({ path: '/bikes' })
@Public()
export class BikesController {
  @Inject(StockService)
  private accessor _stock!: StockService;

  /** One bike, meant to answer `GET` and `POST`. */
  @Get('/:id')
  @Post('/:id')
  @Input(BikeIdDto)
  @Output(BikeDto)
  one(input: BikeIdDto): Bike {
    const { id, name, priceCents } = this._stock.bikeOf(input.id);
    return { id, name, priceCents };
  }
}
