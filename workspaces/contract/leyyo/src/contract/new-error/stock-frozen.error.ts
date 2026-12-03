import { ErrorDef, LockedError } from '@leyyo/core';
import { FQN } from '../../shop/namespace.ts';

/** The branch counts its stock, which nobody reads meanwhile; `branch` in its params. A 423. */
@ErrorDef(FQN, { message: 'The stock of branch {{branch}} is being counted' })
export class StockFrozenError extends LockedError {}
