import { Controller, Get, Module } from '@nestjs/common';
import { ContactsService } from '../areas/contacts.service.ts';

/** `GET /contacts`: the contacts area (libphonenumber-js). */
@Controller('contacts')
class ContactsController {
  constructor(private readonly contacts: ContactsService) {}

  /** Asks the service of the area. */
  @Get()
  format(): string {
    return this.contacts.format('0532 123 45 67');
  }
}

/** The contacts area, imported by the application module. */
@Module({ controllers: [ContactsController], providers: [ContactsService] })
export class ContactsModule {}
