import { BaseError, ErrorDef } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** The shelf server did not answer; it has no status, so it answers a 500. */
@ErrorDef(FQN, { message: 'The shelf is unavailable' })
export class ShelfUnavailableError extends BaseError {}
