import { BaseError, ErrorDef } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** The store could not write; it has no status, so it answers a 500. */
@ErrorDef(FQN, { message: 'The store could not write' })
export class StoreWriteError extends BaseError {}
