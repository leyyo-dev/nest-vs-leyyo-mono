// The Standard Schema row: zod schemas on the route, as NestJS 12 documents it. The global
// `StandardSchemaValidationPipe` checks a parameter that carries a `schema`; the
// `StandardSchemaSerializerInterceptor` cuts the answer to `@SerializeOptions({ schema })`. The
// OpenAPI document of `@nestjs/swagger` is at `/docs-json`, with its default converter.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { StandardSchemaValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { ZodModule } from './zod/zod.module.ts';

await bootstrap(ZodModule, (app) => {
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  const config = new DocumentBuilder().setTitle('Velo shop').setVersion('1.0.0').build();
  SwaggerModule.setup('docs', app, () => SwaggerModule.createDocument(app, config));
});
