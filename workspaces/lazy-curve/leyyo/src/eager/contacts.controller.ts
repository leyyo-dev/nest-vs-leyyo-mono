import { Fqn, inject, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { ContactsService } from '../areas/contacts.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/** `GET /eager/contacts`: the contacts area (libphonenumber-js). Imported at start with its service and the package. */
@Controller({ path: '/eager/contacts' })
@Fqn(FQN)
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
