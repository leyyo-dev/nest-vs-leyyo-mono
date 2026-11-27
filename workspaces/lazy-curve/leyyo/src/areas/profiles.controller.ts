import { catalog, container, Fqn, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../namespace.ts';
import type { ProfilesService } from './profiles.service.ts';

/** `GET /profiles`: the profiles area (class-transformer). */
@Controller({ path: '/profiles' })
@Fqn(FQN)
@Public()
export class ProfilesController {
  /** Loads the profiles unit on the first call, then asks its service. */
  @Get()
  @NoInput()
  @Output('string')
  async show(): Promise<string> {
    const service = (await catalog.resolve('velo.shop.ProfilesService')) as typeof ProfilesService;
    return container.get(service).show('Ayse');
  }
}
