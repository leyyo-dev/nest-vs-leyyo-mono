import { Config, Field, Secret } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** The text server of the shop (`TEXTS_*`). */
@Config(FQN.of('TextsConfig'), { prefix: 'TEXTS' })
export class TextsConfig {
  /** `TEXTS_SERVER_URL`: where the texts are read from. */
  @Field('leyyo.core.PlainText')
  serverUrl = 'http://127.0.0.1:7264';
  /** `TEXTS_WATCH_FILES`: read the text files again when one changes, instead of the text server. */
  @Field('boolean')
  watchFiles = false;
  /** `TEXTS_WEBHOOK_SECRET`: the secret of this service's endpoint at the text server. */
  @Field('leyyo.core.PlainText')
  @Secret()
  webhookSecret!: string;
}
