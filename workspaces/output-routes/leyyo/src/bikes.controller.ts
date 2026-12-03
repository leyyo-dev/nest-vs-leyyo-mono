import { Inject, Input, NoInput, NotFoundError, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import type { BikeRecord } from '@leyyo/nest-vs-leyyo-shared';
import { BikeDto, BikeIdDto } from './bike.dto.ts';
import { ShopStore } from './shop-store.ts';

/** The bikes of the web shop. */
@Controller({ path: '/bikes' })
@Public()
export class BikesController {
  @Inject(ShopStore)
  private accessor _store!: ShopStore;

  // Declared before `/featured` on purpose (A14): a fixed segment wins whatever the order.
  /** One bike; `NotFoundError` when there is none. */
  @Get('/:id')
  @Input(BikeIdDto)
  @Output(BikeDto)
  one(input: BikeIdDto): BikeRecord {
    const bike = this._store.findBike(input.id);
    if (bike === undefined) {
      throw new NotFoundError({ entity: 'bike', id: input.id });
    }
    return bike;
  }

  /** The bikes of the front page. */
  @Get('/featured')
  @NoInput()
  @Output('velo.shop.Bike[]')
  featured(): BikeRecord[] {
    return this._store.featured();
  }
}
