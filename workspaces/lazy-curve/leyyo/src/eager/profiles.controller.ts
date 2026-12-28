import { Fqn, inject, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { ProfilesService } from '../areas/profiles.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/** `GET /eager/profiles`: the profiles area (class-transformer). Imported at start with its service and the package. */
@Controller({ path: '/eager/profiles' })
@Fqn(FQN)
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
