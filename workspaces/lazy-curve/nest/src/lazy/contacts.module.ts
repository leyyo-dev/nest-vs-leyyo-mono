import { Module } from '@nestjs/common';
import { ContactsService } from '../areas/contacts.service.ts';

/** The contacts area, loaded by `LazyModuleLoader`; it has no controllers. */
@Module({ providers: [ContactsService] })
export class ContactsModule {}
