import { ValidationPipe, type Type } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';

/** The global `ValidationPipe` of the run, by `SHOP_PIPE`. */
const pipeOf = (mode: string | undefined): ValidationPipe => {
  if (mode === 'whitelist') {
    return new ValidationPipe({ whitelist: true });
  }
  if (mode === 'forbid') {
    return new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true });
  }
  // The first setup of the documentation: `whitelist` is false.
  return new ValidationPipe();
};

/**
 * Starts a module on Express with its default body parser and one global `ValidationPipe`, as the
 * NestJS documentation sets it up. `SHOP_PIPE` picks the options of the pipe: nothing for
 * `new ValidationPipe()`, `whitelist` for `{ whitelist: true }`, `forbid` for
 * `{ whitelist: true, forbidNonWhitelisted: true }`. Listens on `PORT` (7262 by default) at
 * 127.0.0.1.
 */
export async function bootstrap(
  module: Type,
  setup?: (app: NestExpressApplication) => void,
): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(module);
  app.useGlobalPipes(pipeOf(process.env['SHOP_PIPE']));
  setup?.(app);
  await app.listen(Number(process.env['PORT'] ?? 7262), '127.0.0.1');
}
