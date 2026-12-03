import { BaseError, ErrorDef } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** The stock server did not answer; it has no status, so alone it answers a 500. */
@ErrorDef(FQN, { message: 'The stock store is unavailable' })
export class StockUnavailableError extends BaseError {}
