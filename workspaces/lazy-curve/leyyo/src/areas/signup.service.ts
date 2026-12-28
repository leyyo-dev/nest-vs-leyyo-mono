import { Fqn, Injectable } from '@leyyo/core';
import validator from 'validator';
import { FQN } from '../leyyo/namespace.ts';

/** Sign-ups, the address checked with validator. */
@Fqn(FQN)
@Injectable()
export class SignupService {
  /** Whether `email` may sign up. */
  check(email: string): string {
    return validator.isEmail(email) ? `${email} may sign up` : `${email} is no address`;
  }
}
