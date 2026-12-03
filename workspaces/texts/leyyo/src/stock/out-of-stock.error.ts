import { ConflictError, ErrorDef } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** Fewer bikes are left than were asked for (409); `sku` and `available` in its params. */
@ErrorDef(FQN, { message: 'Only {{available}} left of {{sku}}' })
export class OutOfStockError extends ConflictError {}
