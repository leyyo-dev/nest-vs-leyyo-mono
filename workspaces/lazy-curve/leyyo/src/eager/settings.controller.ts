import { Fqn, inject, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { SettingsService } from '../areas/settings.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/** `GET /eager/settings`: the settings area (smol-toml). Imported at start with its service and the package. */
@Controller({ path: '/eager/settings' })
@Fqn(FQN)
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
