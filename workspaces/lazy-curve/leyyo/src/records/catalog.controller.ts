import { Fqn, inject, Lazy, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { CatalogService } from '../areas/catalog.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/** `GET /catalog`: the catalog area (graphql). Lazy: mounted from its record; this file, the service and the package load on the first call. */
@Controller({ path: '/catalog' })
@Fqn(FQN)
@Lazy()
@Public()
export class CatalogController {
  private readonly _catalog = inject(CatalogService);

  /** Asks the service of the area. */
  @Get()
  @NoInput()
  @Output('string')
  models(): Promise<string> {
    return this._catalog.models();
  }
}
