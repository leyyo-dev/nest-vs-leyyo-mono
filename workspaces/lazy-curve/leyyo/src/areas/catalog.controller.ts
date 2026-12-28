import { Fqn, lazyEntry, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../leyyo/namespace.ts';
import type { CatalogService } from './catalog.service.ts';

/** The service of the catalog unit, imported by the first call that asks for it. */
const catalog = lazyEntry<CatalogService>('velo.shop.CatalogService');

/** `GET /units/catalog`: the catalog area (graphql). */
@Controller({ path: '/units/catalog' })
@Fqn(FQN)
@Public()
export class CatalogController {
  /** Loads the catalog unit on the first call, then asks its service. */
  @Get()
  @NoInput()
  @Output('string')
  async models(): Promise<string> {
    return (await catalog.get()).models();
  }
}
