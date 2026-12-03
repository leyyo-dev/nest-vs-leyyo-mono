import { Get, Inject, mixin, type Type } from '@nestjs/common';
import { ShopStore } from '../shop/shop-store.ts';

/** A second mixin, stacked on any controller class: `GET count`. */
export function CountedController(Base: Type<object>, entity: string): Type<object> {
  class CountedHost extends Base {
    // The constructor is the base's; a mixin on top of it takes what it needs as a property.
    @Inject(ShopStore)
    private readonly records: ShopStore;

    /** How many records there are. */
    @Get('count')
    count(): number {
      return this.records.list(entity).length;
    }
  }
  return mixin(CountedHost);
}
