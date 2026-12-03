import { Global, Module } from '@nestjs/common';
import { DataSource } from 'typeorm';

/**
 * Not in the README of `@nest-toolbox/typeorm-audit-log`: its published build (1.8.1 to 1.8.3) asks
 * Nest for its `DataSource` under the token `Function`, since the class was imported as a type
 * only, and does not start without a provider of that token.
 */
@Global()
@Module({
  providers: [{ provide: Function, useExisting: DataSource }],
  exports: [Function],
})
export class DataSourceTokenModule {}
