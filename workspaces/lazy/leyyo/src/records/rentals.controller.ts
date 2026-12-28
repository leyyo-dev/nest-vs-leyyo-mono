import { Fqn, inject, Lazy, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { RentalsService } from '../rentals/rentals.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/** `GET /rentals`: the return date of a rental. Lazy: its file, the service and the package load on the first call; `leyyo extract` records its routes. */
@Controller({ path: '/rentals' })
@Fqn(FQN)
@Lazy()
@Public()
export class RentalsController {
  private readonly _rentals = inject(RentalsService);

  /** Asks the service of the area. */
  @Get()
  @NoInput()
  @Output('string')
  dueDate(): string {
    return this._rentals.dueDate('2026-11-27T10:00:00Z', 3);
  }
}
