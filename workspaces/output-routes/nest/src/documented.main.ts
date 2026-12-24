// The documented options for both scenarios: `routeResolutionStrategy: 'specificity'` ("Controllers"
// page) registers `/bikes/featured` before `/bikes/:id` whatever their order, and the global
// `StandardSchemaSerializerInterceptor` ("Serialization" page) answers what the schema of a route
// allows.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { StandardSchemaSerializerInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AppModule } from './documented/app.module.ts';

await bootstrap(
  AppModule,
  (app) => {
    app.useGlobalInterceptors(new StandardSchemaSerializerInterceptor(app.get(Reflector)));
  },
  // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- NestJS declares its options as a class and documents them as an object literal
  { routeResolutionStrategy: 'specificity' },
);
