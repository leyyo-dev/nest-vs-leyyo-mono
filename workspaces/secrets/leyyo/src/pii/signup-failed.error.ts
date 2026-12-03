import { BaseError, ErrorDef } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** The signup failed for a reason inside the shop; it has no status, so it answers a 500. */
@ErrorDef(FQN, { message: 'Signup failed' })
export class SignupFailedError extends BaseError {}
