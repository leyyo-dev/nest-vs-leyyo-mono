import { Field, Fqn, Inject, Input, Output } from '@leyyo/core';
import { Get, Path } from '@leyyo/common-http';
import { Controller } from '@leyyo/server';
import { RoundedPrices } from '@leyyo/nest-vs-leyyo-options-prices-leyyo';
import { FQN } from './namespace.ts';

/** The model in the path of `GET /rounded/:model`. */
@Fqn(FQN.of('RoundedPath'))
export class RoundedPathDto {
  @Path()
  @Field('leyyo.core.PlainText')
  model!: string;
}

/** The rounded price of a model. */
export interface Rounded {
  model: string;
  price: number;
}

/** The rounded price of a model. */
@Fqn(FQN.of('Rounded'))
export class RoundedDto implements Rounded {
  @Field('leyyo.core.PlainText')
  model!: string;
  @Field('leyyo.core.Integer')
  price!: number;
}

/** `GET /rounded/:model`. */
@Controller()
export class RoundedController {
  @Inject(RoundedPrices)
  private accessor _prices!: RoundedPrices;

  /** The rounded price of a model. */
  @Get('/rounded/:model')
  @Input(RoundedPathDto)
  @Output(RoundedDto)
  price(input: RoundedPathDto): Rounded {
    return this._prices.price(input.model);
  }
}
