import { ConflictError, ErrorDef } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** The store refused the connection; a 409 the caller sees, with what was tried in its params. */
@ErrorDef(FQN, { message: 'The store refused the connection' })
export class StoreRefusedError extends ConflictError {}
