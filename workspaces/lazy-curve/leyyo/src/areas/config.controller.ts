import { catalog, container, Fqn, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../namespace.ts';
import type { ConfigService } from './config.service.ts';

/** `GET /config`: the config area (yaml). */
@Controller({ path: '/config' })
@Fqn(FQN)
@Public()
export class ConfigController {
  /** Loads the config unit on the first call, then asks its service. */
  @Get()
  @NoInput()
  @Output('string')
  async document(): Promise<string> {
    const service = (await catalog.resolve('velo.shop.ConfigService')) as typeof ConfigService;
    return container.get(service).document();
  }
}
