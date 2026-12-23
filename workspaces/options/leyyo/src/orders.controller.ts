import { Field, Fqn, Inject, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Controller } from '@leyyo/server';
import { PriceService } from '@leyyo/nest-vs-leyyo-options-prices-leyyo';
import { FQN } from './namespace.ts';

/** The price of the bike of an order. */
export interface Quote {
  price: number;
}

/** The price of the bike of an order. */
@Fqn(FQN.of('Quote'))
export class QuoteDto implements Quote {
  @Field('leyyo.core.Integer')
  price!: number;
}

/** `GET /orders/quote`: a second feature of the shop on the price list. */
@Controller({ path: '/orders' })
export class OrdersController {
  @Inject(PriceService)
  private accessor _prices!: PriceService;

  /** The price of the bike of an order. */
  @Get('/quote')
  @NoInput()
  @Output(QuoteDto)
  quote(): Quote {
    return { price: this._prices.price('city-e').price };
  }
}
