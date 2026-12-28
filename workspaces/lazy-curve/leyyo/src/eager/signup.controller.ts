import { Fqn, inject, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { SignupService } from '../areas/signup.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/** `GET /eager/signup`: the signup area (validator). Imported at start with its service and the package. */
@Controller({ path: '/eager/signup' })
@Fqn(FQN)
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
