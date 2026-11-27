import { Module } from '@nestjs/common';
import { RentalsService } from '../areas/rentals.service.ts';

/** The rentals area, loaded by `LazyModuleLoader`; it has no controllers. */
@Module({ providers: [RentalsService] })
export class RentalsModule {}
