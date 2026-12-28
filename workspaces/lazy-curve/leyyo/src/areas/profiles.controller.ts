import { Fqn, lazyEntry, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../leyyo/namespace.ts';
import type { ProfilesService } from './profiles.service.ts';

/** The service of the profiles unit, imported by the first call that asks for it. */
const profiles = lazyEntry<ProfilesService>('velo.shop.ProfilesService');

/** `GET /units/profiles`: the profiles area (class-transformer). */
@Controller({ path: '/units/profiles' })
@Fqn(FQN)
@Public()
export class ProfilesController {
  /** Loads the profiles unit on the first call, then asks its service. */
  @Get()
  @NoInput()
  @Output('string')
  async show(): Promise<string> {
    return (await profiles.get()).show('Ayse');
  }
}
