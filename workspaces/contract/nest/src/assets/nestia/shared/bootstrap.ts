import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';

/** Starts a module on `PORT` at 127.0.0.1; nestia validates in its own decorators, so no pipe. */
export async function bootstrap(module: Parameters<typeof NestFactory.create>[0]): Promise<void> {
  const app = await NestFactory.create(module);
  app.enableShutdownHooks();
  await app.listen(Number(process.env['PORT'] ?? 7262), '127.0.0.1');
}
