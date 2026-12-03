import { Inject, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Controller } from '@leyyo/server';
import { LimitsDto } from './limits.dto.ts';
import { LimitsService, type Limits } from './limits.service.ts';

/** The limits of the shop as this process has them now. */
@Controller({ path: '/limits' })
export class LimitsController {
  @Inject(LimitsService)
  private accessor _limits!: LimitsService;

  /** The values and the changes the listeners heard. */
  @Get()
  @Output(LimitsDto)
  read(): Limits {
    return this._limits.state();
  }
}
