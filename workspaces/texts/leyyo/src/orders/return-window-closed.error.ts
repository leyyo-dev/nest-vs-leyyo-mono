import { ConflictError, ErrorDef } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** The order is too old to be sent back (409); `days` in its params. It has no Turkish text. */
@ErrorDef(FQN, { message: 'Returns close {{days}} days after the delivery' })
export class ReturnWindowClosedError extends ConflictError {}
