// The shop as NestJS documents it, with no i18n package: the texts in two JSON files, the keys in
// the `message` option of class-validator and in the team's own exception, one exception filter
// that writes them in the language of `Accept-Language`.
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './hand/app.module.ts';

const app = await NestFactory.create(AppModule);
app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
app.enableShutdownHooks();
await app.listen(Number(process.env['PORT'] ?? 7262), '127.0.0.1');
