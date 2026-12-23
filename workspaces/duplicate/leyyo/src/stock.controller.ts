import { Field, Fqn, Inject, Input, Output } from '@leyyo/core';
import { Get, Path } from '@leyyo/common-http';
import { Controller } from '@leyyo/server';
import { StockService } from '@leyyo/nest-vs-leyyo-duplicate-stock-leyyo';
import { FQN } from './namespace.ts';
import { StockDto, type Stock } from './stock.dto.ts';

/** The path of `GET /stock/:model`. */
@Fqn(FQN.of('StockPath'))
export class StockPathDto {
  @Path()
  @Field('leyyo.core.PlainText')
  model!: string;
}

/** `GET /stock/:model`: the stock of a model, read through the package of the other team. */
@Controller({ path: '/stock' })
export class StockController {
  @Inject(StockService)
  private accessor _stock!: StockService;

  /** The bikes of a model in stock. */
  @Get('/:model')
  @Input(StockPathDto)
  @Output(StockDto)
  count(input: StockPathDto): Stock {
    return { model: input.model, count: this._stock.count(input.model) };
  }
}
