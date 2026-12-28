import { Fqn, lazyEntry, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../leyyo/namespace.ts';
import type { RentalsService } from './rentals.service.ts';

/** The service of the rentals unit, imported by the first call that asks for it. */
const rentals = lazyEntry<RentalsService>('velo.shop.RentalsService');

/** `GET /units/rentals`: the return date of a rental. */
@Controller({ path: '/units/rentals' })
@Fqn(FQN)
@Public()
export class RentalsController {
  /** Loads the rentals unit on the first call, then asks its service. */
  @Get()
  @NoInput()
  @Output('string')
  async dueDate(): Promise<string> {
    return (await rentals.get()).dueDate('2026-11-27T10:00:00Z', 3);
  }
}
