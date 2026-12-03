import { ClassSerializerInterceptor, type INestApplication } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

/** Adds the `ClassSerializerInterceptor` for every route, as the "Serialization" page sets it up. */
export function serializing(app: INestApplication): void {
  app.useGlobalInterceptors(new ClassSerializerInterceptor(app.get(Reflector)));
}
