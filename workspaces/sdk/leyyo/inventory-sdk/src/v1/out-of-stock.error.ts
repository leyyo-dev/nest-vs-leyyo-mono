import { ConflictError, ErrorDef } from '@leyyo/core';
import { FQN } from '../leyyo/namespace.ts';

/** Fewer articles are left than were asked for; `sku` and `available` in its params. */
@ErrorDef(FQN, { message: 'Only {{available}} of {{sku}} left' })
export class OutOfStockError extends ConflictError {
  /** The article that ran out. */
  get sku(): string {
    return this.params['sku'] as string;
  }

  /** How many of it are left. */
  get available(): number {
    return this.params['available'] as number;
  }
}
