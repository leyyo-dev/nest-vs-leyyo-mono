import { Controller, Get } from '@nestjs/common';
import { LazyModuleLoader } from '@nestjs/core';

/** `GET /signup`: the signup area (validator). */
@Controller('signup')
export class SignupController {
  constructor(private readonly lazyModuleLoader: LazyModuleLoader) {}

  /** Loads the signup module on the first call (cached after it), then asks its service. */
  @Get()
  async check(): Promise<string> {
    const { SignupModule } = await import('./signup.module.js');
    const moduleRef = await this.lazyModuleLoader.load(() => SignupModule);
    const { SignupService } = await import('../areas/signup.service.js');
    return moduleRef.get(SignupService).check('rider@velo.example');
  }
}
