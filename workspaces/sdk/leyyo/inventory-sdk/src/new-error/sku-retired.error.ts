import { ErrorDef, GoneError } from '@leyyo/core';
import { FQN } from '../leyyo/namespace.ts';

/** The article is no longer made; `sku` and `replacedBy` in its params. */
@ErrorDef(FQN, { message: 'Article {{sku}} is retired, {{replacedBy}} replaces it' })
export class SkuRetiredError extends GoneError {
  /** The article that replaces the retired one. */
  get replacedBy(): string {
    return this.params['replacedBy'] as string;
  }
}
