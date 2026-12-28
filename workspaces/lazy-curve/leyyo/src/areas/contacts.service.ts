import { Fqn, Injectable } from '@leyyo/core';
import { parsePhoneNumberWithError } from 'libphonenumber-js';
import { FQN } from '../leyyo/namespace.ts';

/** Contact numbers of riders, formatted with libphonenumber-js. */
@Fqn(FQN)
@Injectable()
export class ContactsService {
  /** The number in the international form, read as a number of Turkey. */
  format(number: string): string {
    return parsePhoneNumberWithError(number, 'TR').formatInternational();
  }
}
