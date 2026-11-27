import { catalog, container, Fqn, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../namespace.ts';
import type { SignupService } from './signup.service.ts';

/** `GET /signup`: the signup area (validator). */
@Controller({ path: '/signup' })
@Fqn(FQN)
@Public()
export class SignupController {
  /** Loads the signup unit on the first call, then asks its service. */
  @Get()
  @NoInput()
  @Output('string')
  async check(): Promise<string> {
    const service = (await catalog.resolve('velo.shop.SignupService')) as typeof SignupService;
    return container.get(service).check('rider@velo.example');
  }
}
