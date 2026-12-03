import { ConflictError, ErrorDef } from '@leyyo/core';
import { FQN } from '../../shop/namespace.ts';

/** Fewer bikes are left than were asked for; `bikeId`, `requested` and `available` in its params. */
@ErrorDef(FQN, { message: 'Only {{available}} of bike {{bikeId}} left, {{requested}} asked' })
export class OutOfStockError extends ConflictError {}
