import { Module } from '@nestjs/common';
import { ProfilesService } from '../areas/profiles.service.ts';

/** The profiles area, loaded by `LazyModuleLoader`; it has no controllers. */
@Module({ providers: [ProfilesService] })
export class ProfilesModule {}
