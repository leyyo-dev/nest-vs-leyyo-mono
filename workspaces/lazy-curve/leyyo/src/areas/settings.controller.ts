import { Fqn, lazyEntry, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../leyyo/namespace.ts';
import type { SettingsService } from './settings.service.ts';

/** The service of the settings unit, imported by the first call that asks for it. */
const settings = lazyEntry<SettingsService>('velo.shop.SettingsService');

/** `GET /units/settings`: the settings area (smol-toml). */
@Controller({ path: '/units/settings' })
@Fqn(FQN)
@Public()
export class SettingsController {
  /** Loads the settings unit on the first call, then asks its service. */
  @Get()
  @NoInput()
  @Output('string')
  async read(): Promise<string> {
    return (await settings.get()).read();
  }
}
