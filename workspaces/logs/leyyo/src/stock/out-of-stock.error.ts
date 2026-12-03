import { ErrorDef, UnprocessableContentError } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** Fewer bikes are left than were asked for: a 422 with `sku` and `available` in its params. */
@ErrorDef(FQN, { message: 'Only {{available}} of {{sku}} left' })
export class OutOfStockError extends UnprocessableContentError {}
