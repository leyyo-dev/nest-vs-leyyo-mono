import { ConflictError, ErrorDef } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** The gift card has nothing left (409); it has a text in no language file. */
@ErrorDef(FQN, { message: 'Gift card {{code}} is empty' })
export class GiftCardEmptyError extends ConflictError {}
