import { Config, Field, Host, Port } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** Where the stock server listens (`STOCK_*`). */
@Config(FQN.of('StockConfig'), { prefix: 'STOCK' })
export class StockConfig {
  /** `STOCK_HOST`: the address of the stock server. */
  @Field('leyyo.core.PlainText')
  @Host()
  host = '127.0.0.1';
  /** `STOCK_PORT`: the port of the stock server. */
  @Field('leyyo.core.Integer')
  @Port()
  port = 7263;
}
