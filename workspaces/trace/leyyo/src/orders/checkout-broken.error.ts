import { ErrorDef, InternalServerError } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** The checkout failed, as an HTTP error of status 500 with a message of its own. */
@ErrorDef(FQN, { message: 'Checkout failed: the stock store is unreachable' })
export class CheckoutBrokenError extends InternalServerError {}
