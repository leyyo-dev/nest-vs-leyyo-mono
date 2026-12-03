import { ErrorDef, ServiceUnavailableError } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** The checkout is paused, as an HTTP error of status 503 with a message of its own. */
@ErrorDef(FQN, { message: 'Checkout is paused: the stock store is unreachable' })
export class CheckoutPausedError extends ServiceUnavailableError {}
