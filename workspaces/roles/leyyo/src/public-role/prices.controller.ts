import { NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { HasRole, Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';

/** The contradiction: a route that is public and asks for a role. */
@Controller()
export class PricesController {
  /** The purchase prices: public, and the admin only. */
  @Get('/prices')
  @Public()
  @HasRole('admin')
  @NoInput()
  @Output('string')
  prices(): string {
    return 'prices';
  }
}
