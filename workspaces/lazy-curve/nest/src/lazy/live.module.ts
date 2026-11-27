import { Module } from '@nestjs/common';
import { LiveService } from '../areas/live.service.ts';

/** The live area, loaded by `LazyModuleLoader`; it has no controllers. */
@Module({ providers: [LiveService] })
export class LiveModule {}
