import { Controller, Get } from '@nestjs/common';

/** The route that needs no database. */
@Controller('about')
export class AboutController {
  /** The name of the shop. */
  @Get()
  name(): string {
    return 'Velo';
  }
}
