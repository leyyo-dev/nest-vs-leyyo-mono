import { ErrorDef, ServiceUnavailableError } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/**
 * The checkout is paused, as an HTTP error of status 503 with a message of its own, meant for the
 * caller as the NestJS sample's `ServiceUnavailableException('Checkout is paused: …')` is:
 * `isShown` sends its message and params (nvl-1037); a 5xx without it answers by its status only.
 */
@ErrorDef(FQN, { message: 'Checkout is paused: the stock store is unreachable', isShown: true })
export class CheckoutPausedError extends ServiceUnavailableError {}
