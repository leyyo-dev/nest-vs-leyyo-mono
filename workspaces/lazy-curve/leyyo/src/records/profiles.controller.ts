import { Fqn, inject, Lazy, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { ProfilesService } from '../areas/profiles.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/** `GET /profiles`: the profiles area (class-transformer). Lazy: mounted from its record; this file, the service and the package load on the first call. */
@Controller({ path: '/profiles' })
@Fqn(FQN)
@Lazy()
@Public()
export class ProfilesController {
  private readonly _profiles = inject(ProfilesService);

  /** Asks the service of the area. */
  @Get()
  @NoInput()
  @Output('string')
  show(): string {
    return this._profiles.show('Ayse');
  }
}
