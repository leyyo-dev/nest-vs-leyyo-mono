import { Controller, Get, Module } from '@nestjs/common';
import { SignupService } from '../areas/signup.service.ts';

/** `GET /signup`: the signup area (validator). */
@Controller('signup')
class SignupController {
  constructor(private readonly signup: SignupService) {}

  /** Asks the service of the area. */
  @Get()
  check(): string {
    return this.signup.check('rider@velo.example');
  }
}

/** The signup area, imported by the application module. */
@Module({ controllers: [SignupController], providers: [SignupService] })
export class SignupModule {}
