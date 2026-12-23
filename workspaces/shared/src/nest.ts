import {
  ValidationPipe,
  type DynamicModule,
  type INestApplication,
  type NestApplicationOptions,
  type Type,
} from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

/**
 * Starts a module the way the NestJS documentation sets it up: one global
 * `ValidationPipe({ whitelist: true, transform: true })` for validation and
 * `enableShutdownHooks()` for the shutdown hooks. A variant adds what the documentation tells it
 * to add for its feature (a WebSocket adapter, a microservice) in `setup`, and a documented option
 * of `NestFactory.create` in `options`. Listens on `PORT`
 * (7262 by default, free in the Docker catalog) at 127.0.0.1.
 */
export async function bootstrap(
  module: Type | DynamicModule,
  setup?: (app: INestApplication) => void | Promise<void>,
  options?: NestApplicationOptions,
): Promise<void> {
  const app = await NestFactory.create(module, options);
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.enableShutdownHooks();
  await setup?.(app);
  await app.listen(Number(process.env['PORT'] ?? 7262), '127.0.0.1');
}
