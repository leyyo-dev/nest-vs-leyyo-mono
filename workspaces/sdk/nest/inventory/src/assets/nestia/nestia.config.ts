// One SDK per version of the inventory service, each generated from the running module of that
// version; `npm run x:nestia` of the SDK package packs their build into that package.
import type { INestiaConfig } from '@nestia/sdk';
import { NestFactory } from '@nestjs/core';
import { AppModule as AddedModule } from './server/added/app.module';
import { AppModule as NewErrorModule } from './server/new-error/app.module';
import { AppModule as RenamedModule } from './server/renamed/app.module';
import { AppModule as V1Module } from './server/v1/app.module';

const sdkOf = (
  module: Parameters<typeof NestFactory.create>[0],
  name: string,
): INestiaConfig => ({
  input: () => NestFactory.create(module, { logger: false }),
  output: `src/assets/nestia/sdk/${name}`,
});

const configs: INestiaConfig[] = [
  sdkOf(V1Module, 'v1'),
  sdkOf(AddedModule, 'added'),
  sdkOf(RenamedModule, 'renamed'),
  sdkOf(NewErrorModule, 'new-error'),
];
export default configs;
