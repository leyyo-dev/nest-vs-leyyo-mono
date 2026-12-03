import { Field, Fqn } from '@leyyo/core';
import { FQN } from './namespace.ts';

/** What the application holds of its config: every value as `<typeof>:<JSON>`. */
@Fqn(FQN.of('ConfigProbe'))
export class ConfigProbeDto {
  @Field('leyyo.core.PlainText')
  port!: string;
  @Field('leyyo.core.PlainText')
  isPreview!: string;
  @Field('leyyo.core.PlainText')
  pageSize!: string;
  @Field('leyyo.core.PlainText')
  currency!: string;
  @Field('leyyo.core.PlainText')
  supplierUrl!: string;
  @Field('leyyo.core.PlainText')
  cacheTtlMs!: string;
}

/** What the handler of the config probe returns. */
export interface ConfigProbe {
  readonly port: string;
  readonly isPreview: string;
  readonly pageSize: string;
  readonly currency: string;
  readonly supplierUrl: string;
  readonly cacheTtlMs: string;
}

/** The `SHOP_*` keys of `process.env`, and whether the application holds its secrets. */
@Fqn(FQN.of('EnvProbe'))
export class EnvProbeDto {
  /** The keys found, sorted. */
  @Field('leyyo.core.PlainText[]')
  keys!: string[];
  /** How long the three keys are as the application holds them; 0 for one it does not have. */
  @Field('leyyo.core.Integer[]')
  lengths!: number[];
}

/** What the handler of the environment probe returns. */
export interface EnvProbe {
  readonly keys: string[];
  readonly lengths: number[];
}

/** The answer of the route that only does something. */
@Fqn(FQN.of('Done'))
export class DoneDto {
  @Field('leyyo.core.PlainText')
  done!: string;
}

/** What that handler returns. */
export interface Done {
  readonly done: string;
}
