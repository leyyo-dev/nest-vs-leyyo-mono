import { catalog, container, Fqn, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../namespace.ts';
import type { SettingsService } from './settings.service.ts';

/** `GET /settings`: the settings area (smol-toml). */
@Controller({ path: '/settings' })
@Fqn(FQN)
@Public()
export class SettingsController {
  /** Loads the settings unit on the first call, then asks its service. */
  @Get()
  @NoInput()
  @Output('string')
  async read(): Promise<string> {
    const service = (await catalog.resolve('velo.shop.SettingsService')) as typeof SettingsService;
    return container.get(service).read();
  }
}
