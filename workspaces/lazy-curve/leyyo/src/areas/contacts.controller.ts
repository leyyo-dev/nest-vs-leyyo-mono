import { Fqn, lazyEntry, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../leyyo/namespace.ts';
import type { ContactsService } from './contacts.service.ts';

/** The service of the contacts unit, imported by the first call that asks for it. */
const contacts = lazyEntry<ContactsService>('velo.shop.ContactsService');

/** `GET /units/contacts`: the contacts area (libphonenumber-js). */
@Controller({ path: '/units/contacts' })
@Fqn(FQN)
@Public()
export class ContactsController {
  /** Loads the contacts unit on the first call, then asks its service. */
  @Get()
  @NoInput()
  @Output('string')
  async format(): Promise<string> {
    return (await contacts.get()).format('0532 123 45 67');
  }
}
