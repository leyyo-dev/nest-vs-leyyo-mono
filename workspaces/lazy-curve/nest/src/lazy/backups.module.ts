import { Module } from '@nestjs/common';
import { BackupsService } from '../areas/backups.service.ts';

/** The backups area, loaded by `LazyModuleLoader`; it has no controllers. */
@Module({ providers: [BackupsService] })
export class BackupsModule {}
