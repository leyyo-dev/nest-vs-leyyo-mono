import { Fqn, inject, Lazy, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { ConfigService } from '../areas/config.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/** `GET /config`: the config area (yaml). Lazy: mounted from its record; this file, the service and the package load on the first call. */
@Controller({ path: '/config' })
@Fqn(FQN)
@Lazy()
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
