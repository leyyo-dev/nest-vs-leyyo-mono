import { Fqn, inject, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { ConfigService } from '../areas/config.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/** `GET /eager/config`: the config area (yaml). Imported at start with its service and the package. */
@Controller({ path: '/eager/config' })
@Fqn(FQN)
@Public()
export class ConfigController {
  private readonly _config = inject(ConfigService);

  /** Asks the service of the area. */
  @Get()
  @NoInput()
  @Output('string')
  document(): string {
    return this._config.document();
  }
}
