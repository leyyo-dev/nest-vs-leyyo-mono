import { ConflictError, ErrorDef } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** The order is being packed and takes no change; `orderId` in its params. */
@ErrorDef(FQN, { message: 'Order {{orderId}} is locked' })
export class OrderLockedError extends ConflictError {}
