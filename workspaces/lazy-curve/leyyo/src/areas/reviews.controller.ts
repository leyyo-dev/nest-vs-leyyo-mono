import { Fqn, lazyEntry, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../leyyo/namespace.ts';
import type { ReviewsService } from './reviews.service.ts';

/** The service of the reviews unit, imported by the first call that asks for it. */
const reviews = lazyEntry<ReviewsService>('velo.shop.ReviewsService');

/** `GET /units/reviews`: the reviews area (html-entities). */
@Controller({ path: '/units/reviews' })
@Fqn(FQN)
@Public()
export class ReviewsController {
  /** Loads the reviews unit on the first call, then asks its service. */
  @Get()
  @NoInput()
  @Output('string')
  async render(): Promise<string> {
    return (await reviews.get()).render('<b>Great</b> & light');
  }
}
