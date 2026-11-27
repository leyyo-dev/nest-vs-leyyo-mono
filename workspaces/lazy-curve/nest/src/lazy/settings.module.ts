import { Module } from '@nestjs/common';
import { SettingsService } from '../areas/settings.service.ts';

/** The settings area, loaded by `LazyModuleLoader`; it has no controllers. */
@Module({ providers: [SettingsService] })
export class SettingsModule {}
