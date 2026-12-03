import { Config, Field, Secret } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** The store of the shop (`STORE_*`): where it is, and the two secrets it is reached with. */
@Config(FQN.of('StoreConfig'), { prefix: 'STORE' })
export class StoreConfig {
  /** `STORE_HOST`: the database server. */
  @Field('leyyo.core.PlainText')
  host = 'db.velo.example';
  /** `STORE_POOL_SIZE`: the connections kept open. */
  @Field('leyyo.core.Integer')
  poolSize = 5;
  /** `STORE_DB_PASSWORD`: the password of the database user. */
  @Field('leyyo.core.PlainText')
  @Secret()
  dbPassword!: string;
  /** `STORE_API_KEY`: the key of the supplier's API. */
  @Field('leyyo.core.PlainText')
  @Secret()
  apiKey!: string;
}
