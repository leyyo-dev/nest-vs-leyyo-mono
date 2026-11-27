import { catalog, container, Fqn, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../namespace.ts';
import type { ContactsService } from './contacts.service.ts';

/** `GET /contacts`: the contacts area (libphonenumber-js). */
@Controller({ path: '/contacts' })
@Fqn(FQN)
@Public()
export class ContactsController {
  /** Loads the contacts unit on the first call, then asks its service. */
  @Get()
  @NoInput()
  @Output('string')
  async format(): Promise<string> {
    const service = (await catalog.resolve('velo.shop.ContactsService')) as typeof ContactsService;
    return container.get(service).format('0532 123 45 67');
  }
}
