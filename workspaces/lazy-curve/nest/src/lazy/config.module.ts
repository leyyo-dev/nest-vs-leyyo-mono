import { Module } from '@nestjs/common';
import { ConfigService } from '../areas/config.service.ts';

/** The config area, loaded by `LazyModuleLoader`; it has no controllers. */
@Module({ providers: [ConfigService] })
export class ConfigModule {}
