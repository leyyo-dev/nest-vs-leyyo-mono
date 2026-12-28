import { Config, Field, Secret } from '@leyyo/core';
import { FQN } from './leyyo/namespace.ts';

/** The webhooks the shop receives (`HOOKS_*`). */
@Config(FQN.of('HooksConfig'), { prefix: 'HOOKS' })
export class HooksConfig {
  /** `HOOKS_GITHUB_SECRET`: the secret of the shop's webhook at GitHub. */
  @Field('leyyo.core.PlainText')
  @Secret()
  githubSecret!: string;
}
