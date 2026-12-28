import { Fqn, inject, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { ReviewsService } from '../areas/reviews.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/** `GET /eager/reviews`: the reviews area (html-entities). Imported at start with its service and the package. */
@Controller({ path: '/eager/reviews' })
@Fqn(FQN)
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
