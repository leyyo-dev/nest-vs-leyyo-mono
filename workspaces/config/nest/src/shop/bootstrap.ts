import type { Type } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';

/**
 * Starts a module and listens on the port of the config, as the "Using in the main.ts" part of
 * the "Configuration" page reads it; 7262 (free in the Docker catalog) without one, at 127.0.0.1.
 */
export async function bootstrap(module: Type): Promise<void> {
  const app = await NestFactory.create(module);
  const configService = app.get(ConfigService);
  const port = configService.get<number>('SHOP_PORT') ?? 7262;
  await app.listen(port, '127.0.0.1');
}
