import { catalog, container, Fqn, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../namespace.ts';
import type { CatalogService } from './catalog.service.ts';

/** `GET /catalog`: the catalog area (graphql). */
@Controller({ path: '/catalog' })
@Fqn(FQN)
@Public()
export class CatalogController {
  /** Loads the catalog unit on the first call, then asks its service. */
  @Get()
  @NoInput()
  @Output('string')
  async models(): Promise<string> {
    const service = (await catalog.resolve('velo.shop.CatalogService')) as typeof CatalogService;
    return container.get(service).models();
  }
}
