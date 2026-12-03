import { Module } from '@nestjs/common';
import { DiscoveryModule } from '@nestjs/core';
import { DecoratorIndex } from './decorator-index.service.ts';
import { DecoratorsController } from './decorators.controller.ts';

/** The two lookups of the start and their routes. */
@Module({
  imports: [DiscoveryModule],
  controllers: [DecoratorsController],
  providers: [DecoratorIndex],
})
export class LookupModule {}
