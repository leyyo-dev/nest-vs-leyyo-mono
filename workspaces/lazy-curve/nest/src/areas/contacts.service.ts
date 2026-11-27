import { Injectable } from '@nestjs/common';
import { parsePhoneNumberWithError } from 'libphonenumber-js';

/** Contact numbers of riders, formatted with libphonenumber-js. */
@Injectable()
export class ContactsService {
  /** The number in the international form, read as a number of Turkey. */
  format(number: string): string {
    return parsePhoneNumberWithError(number, 'TR').formatInternational();
  }
}
