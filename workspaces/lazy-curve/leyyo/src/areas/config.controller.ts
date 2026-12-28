import { Fqn, lazyEntry, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../leyyo/namespace.ts';
import type { ConfigService } from './config.service.ts';

/** The service of the config unit, imported by the first call that asks for it. */
const config = lazyEntry<ConfigService>('velo.shop.ConfigService');

/** `GET /units/config`: the config area (yaml). */
@Controller({ path: '/units/config' })
@Fqn(FQN)
@Public()
export class ConfigController {
  /** Loads the config unit on the first call, then asks its service. */
  @Get()
  @NoInput()
  @Output('string')
  async document(): Promise<string> {
    return (await config.get()).document();
  }
}
