import { Fqn, inject, Lazy, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { SettingsService } from '../areas/settings.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/** `GET /settings`: the settings area (smol-toml). Lazy: mounted from its record; this file, the service and the package load on the first call. */
@Controller({ path: '/settings' })
@Fqn(FQN)
@Lazy()
@Public()
export class SettingsController {
  private readonly _settings = inject(SettingsService);

  /** Asks the service of the area. */
  @Get()
  @NoInput()
  @Output('string')
  read(): string {
    return this._settings.read();
  }
}
