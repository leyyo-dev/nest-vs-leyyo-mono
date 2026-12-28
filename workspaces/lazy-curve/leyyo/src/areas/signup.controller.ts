import { Fqn, lazyEntry, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../leyyo/namespace.ts';
import type { SignupService } from './signup.service.ts';

/** The service of the signup unit, imported by the first call that asks for it. */
const signup = lazyEntry<SignupService>('velo.shop.SignupService');

/** `GET /units/signup`: the signup area (validator). */
@Controller({ path: '/units/signup' })
@Fqn(FQN)
@Public()
export class SignupController {
  /** Loads the signup unit on the first call, then asks its service. */
  @Get()
  @NoInput()
  @Output('string')
  async check(): Promise<string> {
    return (await signup.get()).check('rider@velo.example');
  }
}
