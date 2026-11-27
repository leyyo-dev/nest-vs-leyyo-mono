import { catalog, container, Fqn, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../namespace.ts';
import type { LiveService } from './live.service.ts';

/** `GET /live`: the live area (ws). */
@Controller({ path: '/live' })
@Fqn(FQN)
@Public()
export class LiveController {
  /** Loads the live unit on the first call, then asks its service. */
  @Get()
  @NoInput()
  @Output('string')
  async viewers(): Promise<string> {
    const service = (await catalog.resolve('velo.shop.LiveService')) as typeof LiveService;
    return container.get(service).viewers();
  }
}
