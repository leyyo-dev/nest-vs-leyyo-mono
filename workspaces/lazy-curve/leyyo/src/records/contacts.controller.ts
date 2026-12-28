import { Fqn, inject, Lazy, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { ContactsService } from '../areas/contacts.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/** `GET /contacts`: the contacts area (libphonenumber-js). Lazy: mounted from its record; this file, the service and the package load on the first call. */
@Controller({ path: '/contacts' })
@Fqn(FQN)
@Lazy()
@Public()
export class ContactsController {
  private readonly _contacts = inject(ContactsService);

  /** Asks the service of the area. */
  @Get()
  @NoInput()
  @Output('string')
  format(): string {
    return this._contacts.format('0532 123 45 67');
  }
}
