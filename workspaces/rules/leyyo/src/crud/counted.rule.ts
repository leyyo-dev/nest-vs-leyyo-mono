import { defineRule, Inject, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { FQN } from '../shop/namespace.ts';
import { ShopStore } from '../shop/shop-store.ts';

/** What an entity gives the count rule. */
export interface CountedOptions {
  /** The name of the entity in the store. */
  readonly entity: string;
}

/** A second rule, stacked on any other: `GET /count`. */
export const Counted = defineRule(FQN.of('Counted'), (o: CountedOptions, Base) => {
  class CountedApi extends Base {
    @Inject(ShopStore)
    accessor records!: ShopStore;

    /** How many records there are. */
    @Get('/count')
    @NoInput()
    @Output('leyyo.core.Integer')
    count(): number {
      return this.records.list(o.entity).length;
    }
  }
  return CountedApi;
});
