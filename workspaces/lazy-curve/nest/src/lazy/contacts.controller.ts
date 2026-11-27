import { Controller, Get } from '@nestjs/common';
import { LazyModuleLoader } from '@nestjs/core';

/** `GET /contacts`: the contacts area (libphonenumber-js). */
@Controller('contacts')
export class ContactsController {
  constructor(private readonly lazyModuleLoader: LazyModuleLoader) {}

  /** Loads the contacts module on the first call (cached after it), then asks its service. */
  @Get()
  async format(): Promise<string> {
    const { ContactsModule } = await import('./contacts.module.js');
    const moduleRef = await this.lazyModuleLoader.load(() => ContactsModule);
    const { ContactsService } = await import('../areas/contacts.service.js');
    return moduleRef.get(ContactsService).format('0532 123 45 67');
  }
}
