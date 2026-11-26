import { catalog, container, Fqn, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../namespace.ts';
import type { RentalsService } from './rentals.service.ts';

/** `GET /rentals`: the return date of a rental. */
@Controller({ path: '/rentals' })
@Fqn(FQN)
@Public()
export class RentalsController {
  /** Loads the rentals unit on the first call, then asks its service. */
  @Get()
  @NoInput()
  @Output('string')
  async dueDate(): Promise<string> {
    const service = (await catalog.resolve('velo.shop.RentalsService')) as typeof RentalsService;
    return container.get(service).dueDate('2026-11-27T10:00:00Z', 3);
  }
}
