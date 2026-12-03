import { NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Controller } from '@leyyo/server';

/** A controller added later, with no security decorator at all. */
@Controller({ path: '/later' })
export class LaterController {
  /** The stock value of the shop. */
  @Get('/stock')
  @NoInput()
  @Output('string')
  stock(): string {
    return 'stock';
  }
}
