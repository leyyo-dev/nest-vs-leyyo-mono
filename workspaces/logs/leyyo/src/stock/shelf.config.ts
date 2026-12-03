import { Config, Field, Host, Port } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** Where the shelf server of the broken bikes listens (`SHELF_*`). */
@Config(FQN.of('ShelfConfig'), { prefix: 'SHELF' })
export class ShelfConfig {
  /** `SHELF_HOST`: the address of the shelf server. */
  @Field('leyyo.core.PlainText')
  @Host()
  host = '127.0.0.1';
  /** `SHELF_PORT`: the port of the shelf server. */
  @Field('leyyo.core.Integer')
  @Port()
  port = 7263;
}
