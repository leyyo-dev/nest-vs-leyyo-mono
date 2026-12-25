import { Module, StandardSchemaSerializerInterceptor } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { ZodListingsController } from './listings.controller.ts';

/** The Standard Schema row: the listing route with zod, its answer cut by the serializer. */
@Module({
  controllers: [ZodListingsController],
  providers: [{ provide: APP_INTERCEPTOR, useClass: StandardSchemaSerializerInterceptor }],
})
export class ZodModule {}
