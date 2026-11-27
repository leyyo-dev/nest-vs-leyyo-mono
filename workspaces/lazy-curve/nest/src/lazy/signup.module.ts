import { Module } from '@nestjs/common';
import { SignupService } from '../areas/signup.service.ts';

/** The signup area, loaded by `LazyModuleLoader`; it has no controllers. */
@Module({ providers: [SignupService] })
export class SignupModule {}
