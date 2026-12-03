import { Controller, Get } from '@nestjs/common';
import { DecoratorIndex } from './decorator-index.service.ts';
import type { DecoratorUse } from './decorator-use.ts';

/** What the start found, over HTTP, so the suite can assert it. */
@Controller('decorators')
export class DecoratorsController {
  constructor(private readonly index: DecoratorIndex) {}

  /** The classes that carry `@Audited`. */
  @Get('audited')
  audited(): { classes: readonly string[] } {
    return { classes: this.index.audited };
  }

  /** The methods of the back office. */
  @Get('back-office')
  backOffice(): { uses: readonly DecoratorUse[] } {
    return { uses: this.index.backOffice };
  }

  /** The uses of `@Roles` and of the decorators made from it. */
  @Get('roles')
  roles(): { uses: readonly DecoratorUse[] } {
    return { uses: this.index.roles };
  }
}
