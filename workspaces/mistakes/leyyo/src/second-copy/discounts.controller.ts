import { Inject, Input, NotFoundError, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { BIKE_ROWS } from '../shop/bike-data.ts';
import { BikeIdDto } from '../shop/bike.dto.ts';
import { DiscountDto, type Discount } from './discount.dto.ts';
import { DiscountService } from './plugin/discount.service.ts';

/** The discounts of the web shop over HTTP; its service comes from the plugin. */
@Controller({ path: '/discounts' })
@Public()
export class DiscountsController {
  @Inject(DiscountService)
  private accessor _discounts!: DiscountService;

  /** The discount of a bike; `NotFoundError` when there is no such bike. */
  @Get('/:id')
  @Input(BikeIdDto)
  @Output(DiscountDto)
  one(input: BikeIdDto): Discount {
    if (!BIKE_ROWS.some((r) => r.id === input.id)) {
      throw new NotFoundError({ entity: 'bike', id: input.id });
    }
    return { bikeId: input.id, percent: this._discounts.percentOf(input.id) };
  }
}
