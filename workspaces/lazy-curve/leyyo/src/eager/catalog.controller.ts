import { Fqn, inject, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { CatalogService } from '../areas/catalog.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/** `GET /eager/catalog`: the catalog area (graphql). Imported at start with its service and the package. */
@Controller({ path: '/eager/catalog' })
@Fqn(FQN)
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
