import { catalog, container, Fqn, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../namespace.ts';
import type { ReviewsService } from './reviews.service.ts';

/** `GET /reviews`: the reviews area (html-entities). */
@Controller({ path: '/reviews' })
@Fqn(FQN)
@Public()
export class ReviewsController {
  /** Loads the reviews unit on the first call, then asks its service. */
  @Get()
  @NoInput()
  @Output('string')
  async render(): Promise<string> {
    const service = (await catalog.resolve('velo.shop.ReviewsService')) as typeof ReviewsService;
    return container.get(service).render('<b>Great</b> & light');
  }
}
