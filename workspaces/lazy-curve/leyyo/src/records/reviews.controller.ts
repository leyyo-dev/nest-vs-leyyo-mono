import { Fqn, inject, Lazy, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { ReviewsService } from '../areas/reviews.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/** `GET /reviews`: the reviews area (html-entities). Lazy: mounted from its record; this file, the service and the package load on the first call. */
@Controller({ path: '/reviews' })
@Fqn(FQN)
@Lazy()
@Public()
export class ReviewsController {
  private readonly _reviews = inject(ReviewsService);

  /** Asks the service of the area. */
  @Get()
  @NoInput()
  @Output('string')
  render(): string {
    return this._reviews.render('<b>Great</b> & light');
  }
}
