import { Config, Field, Host, Port, Secret, Url } from '@leyyo/core';
import { Matches } from '@leyyo/rule-validator';
import { FQN } from './namespace.ts';

/** The config of the shop (`SHOP_*`): where it listens, how it lists, and what it reaches its supplier with. */
@Config(FQN, { prefix: 'SHOP' })
export class ShopConfig {
  /** `SHOP_HOST`: the address the server listens on. */
  @Field('leyyo.core.PlainText')
  @Host()
  host = '127.0.0.1';
  /** `SHOP_PORT`: the port the server listens on (7261, free in the Docker catalog). */
  @Field('leyyo.core.Integer')
  @Port()
  port = 7261;
  /** `SHOP_IS_PREVIEW`: whether the bikes of next season are listed. */
  @Field('boolean')
  isPreview = false;
  /** `SHOP_PAGE_SIZE`: the bikes of one page. */
  @Field('leyyo.core.Integer')
  pageSize = 20;
  /** `SHOP_CURRENCY`: the currency of the prices. */
  @Field("'EUR' | 'TRY'")
  currency: 'EUR' | 'TRY' = 'EUR';
  /** `SHOP_SUPPLIER_URL`: the API of the supplier. */
  @Field('leyyo.core.PlainText')
  @Url()
  supplierUrl!: string;
  /** `SHOP_CACHE_TTL_MS`: how long a price list is kept. */
  @Field('leyyo.core.Integer')
  cacheTtlMs = 60_000;
  /** `SHOP_DB_PASSWORD`: the password of the database user. */
  @Field('leyyo.core.PlainText')
  @Secret()
  dbPassword!: string;
  /** `SHOP_SUPPLIER_KEY`: the key of the supplier's API, the secret added last. */
  @Field('leyyo.core.PlainText')
  @Matches(/-key$/)
  @Secret()
  supplierKey!: string;
  /** `SHOP_MAIL_KEY`: the key of the mail service, added without `@Secret()`: the step that can be forgotten. */
  @Field('leyyo.core.PlainText | undefined')
  mailKey?: string;
}
