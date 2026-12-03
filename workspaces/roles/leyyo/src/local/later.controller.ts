import { NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Controller } from '@leyyo/server';

/** A controller added later, with no security decorator at all, in an app without app-wide rules. */
@Controller({ path: '/later' })
export class LocalLaterController {
  /** The stock value of the shop. */
  @Get('/stock')
  @NoInput()
  @Output('string')
  stock(): string {
    return 'stock';
  }
}
