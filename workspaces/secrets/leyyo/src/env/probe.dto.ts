import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** What a probe of the environment found. */
@Fqn(FQN.of('EnvProbe'))
export class EnvProbeDto {
  /** The `STORE_*` keys found, sorted. */
  @Field('leyyo.core.PlainText[]')
  keys!: string[];
  /** How long the two secrets are as the application holds them: it can still use them. */
  @Field('leyyo.core.Integer[]')
  lengths!: number[];
}

/** What the handlers of a probe return. */
export interface EnvProbe {
  readonly keys: string[];
  readonly lengths: number[];
}

/** The answer of the routes that only do something. */
@Fqn(FQN.of('Done'))
export class DoneDto {
  @Field('leyyo.core.PlainText')
  done!: string;
}

/** What those handlers return. */
export interface Done {
  readonly done: string;
}
