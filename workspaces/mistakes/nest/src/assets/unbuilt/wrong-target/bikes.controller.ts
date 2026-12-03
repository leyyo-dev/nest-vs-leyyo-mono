import { Get, Param } from '@nestjs/common';

/** The bikes of the web shop over HTTP; the mistake: `@Get` where `@Controller` was meant. */
@Get('bikes')
export class BikesController {
  /** One bike. */
  @Get(':id')
  one(@Param('id') id: string): { id: string } {
    return { id };
  }
}
