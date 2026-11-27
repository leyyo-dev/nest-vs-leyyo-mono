import { Injectable } from '@nestjs/common';
import validator from 'validator';

/** Sign-ups, the address checked with validator. */
@Injectable()
export class SignupService {
  /** Whether `email` may sign up. */
  check(email: string): string {
    return validator.isEmail(email) ? `${email} may sign up` : `${email} is no address`;
  }
}
