import { Fqn, inject, Lazy, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { SignupService } from '../areas/signup.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/** `GET /signup`: the signup area (validator). Lazy: mounted from its record; this file, the service and the package load on the first call. */
@Controller({ path: '/signup' })
@Fqn(FQN)
@Lazy()
@Public()
export class SignupController {
  private readonly _signup = inject(SignupService);

  /** Asks the service of the area. */
  @Get()
  @NoInput()
  @Output('string')
  check(): string {
    return this._signup.check('rider@velo.example');
  }
}
