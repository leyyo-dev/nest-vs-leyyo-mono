import { NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';

/** The route that needs no database. */
@Controller({ path: '/about' })
@Public()
export class AboutController {
  /** The name of the shop. */
  @Get()
  @NoInput()
  @Output('string')
  name(): string {
    return 'Velo';
  }
}
