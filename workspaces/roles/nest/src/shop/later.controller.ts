import { Controller, Get } from '@nestjs/common';

/** A controller added later, with no security decorator at all. */
@Controller('later')
export class LaterController {
  /** The stock value of the shop. */
  @Get('stock')
  stock(): string {
    return 'stock';
  }
}
