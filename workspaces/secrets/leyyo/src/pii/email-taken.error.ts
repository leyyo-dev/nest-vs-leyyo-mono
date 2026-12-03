import { ConflictError, ErrorDef } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** A customer with this email exists; the email is in its params and in its message. */
@ErrorDef(FQN, { message: 'Email {{email}} is taken' })
export class EmailTakenError extends ConflictError {
  constructor(email: string) {
    super({ email });
  }
}
