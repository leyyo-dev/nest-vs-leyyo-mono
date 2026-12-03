import type { INestApplication, Type } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { I18nValidationExceptionFilter, I18nValidationPipe } from 'nestjs-i18n';

/**
 * Starts a module as the NestJS and nestjs-i18n documentation set it up: the validation pipe and
 * the exception filter of nestjs-i18n, global, so validation messages are translated. Listens on
 * `PORT` (7262 by default, free in the Docker catalog) at 127.0.0.1.
 */
export async function start(module: Type, setup?: (app: INestApplication) => void): Promise<void> {
  const app = await NestFactory.create(module);
  app.useGlobalPipes(new I18nValidationPipe({ whitelist: true, transform: true }));
  app.useGlobalFilters(new I18nValidationExceptionFilter());
  app.enableShutdownHooks();
  setup?.(app);
  await app.listen(Number(process.env['PORT'] ?? 7262), '127.0.0.1');
}
