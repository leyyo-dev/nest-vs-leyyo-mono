import { Field, Fqn, Inject, Input, NoInput, Output } from '@leyyo/core';
import { Get, Path } from '@leyyo/common-http';
import { Controller } from '@leyyo/server';
import { PriceService, pricesConnections } from '@leyyo/nest-vs-leyyo-options-prices-leyyo';
import { FQN } from './namespace.ts';

/** The model in the path of `GET /prices/:model`. */
@Fqn(FQN.of('PricePath'))
export class PricePathDto {
  @Path()
  @Field('leyyo.core.PlainText')
  model!: string;
}

/** The price of a model. */
export interface Price {
  model: string;
  price: number;
  currency: string;
}

/** The price of a model. */
@Fqn(FQN.of('Price'))
export class PriceDto implements Price {
  @Field('leyyo.core.PlainText')
  model!: string;
  @Field('leyyo.core.Integer')
  price!: number;
  @Field('leyyo.core.PlainText')
  currency!: string;
}

/** How often the price list connected. */
export interface Connections {
  count: number;
}

/** How often the price list connected. */
@Fqn(FQN.of('Connections'))
export class ConnectionsDto implements Connections {
  @Field('leyyo.core.Integer')
  count!: number;
}

/** `GET /prices/:model` and `GET /probe/connections`. */
@Controller()
export class PriceController {
  @Inject(PriceService)
  private accessor _prices!: PriceService;

  /** The price of a model. */
  @Get('/prices/:model')
  @Input(PricePathDto)
  @Output(PriceDto)
  price(input: PricePathDto): Price {
    return this._prices.price(input.model);
  }

  /** How often the price list connected. */
  @Get('/probe/connections')
  @NoInput()
  @Output(ConnectionsDto)
  connections(): Connections {
    return { count: pricesConnections.count };
  }
}
