import { Module } from '@nestjs/common';
import { AdminService } from '../areas/admin.service.ts';

/** The admin area, loaded by `LazyModuleLoader`; it has no controllers. */
@Module({ providers: [AdminService] })
export class AdminModule {}
