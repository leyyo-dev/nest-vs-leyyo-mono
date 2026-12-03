// The shop with @nestjs/i18n, the official package: its module and its validation pipe, as the
// "Internationalization" page of the documentation sets them up.
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.ts';

const app = await NestFactory.create(AppModule);
app.enableShutdownHooks();
await app.listen(Number(process.env['PORT'] ?? 7263), '127.0.0.1');
