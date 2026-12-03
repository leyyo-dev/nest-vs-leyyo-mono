import { ConflictError, ErrorDef } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** The signup was refused; a 409 that the caller sees. */
@ErrorDef(FQN, { message: 'Signup refused' })
export class SignupRefusedError extends ConflictError {}
