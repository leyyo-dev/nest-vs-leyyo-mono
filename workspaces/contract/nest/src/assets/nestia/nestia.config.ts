// One SDK per state of the stock service, each generated from the running module of that state.
import type { INestiaConfig } from '@nestia/sdk';
import { NestFactory } from '@nestjs/core';
import { AppModule as MovedModule } from './server/moved/app.module';
import { AppModule as NewErrorModule } from './server/new-error/app.module';
import { AppModule as RenamedModule } from './server/renamed/app.module';
import { AppModule as RequiredModule } from './server/required/app.module';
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
  sdkOf(MovedModule, 'moved'),
  sdkOf(RenamedModule, 'renamed'),
  sdkOf(RequiredModule, 'required'),
  sdkOf(NewErrorModule, 'new-error'),
];
export default configs;
