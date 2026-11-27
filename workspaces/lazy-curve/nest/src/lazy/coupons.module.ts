import { Module } from '@nestjs/common';
import { CouponsService } from '../areas/coupons.service.ts';

/** The coupons area, loaded by `LazyModuleLoader`; it has no controllers. */
@Module({ providers: [CouponsService] })
export class CouponsModule {}
