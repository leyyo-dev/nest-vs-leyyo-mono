import { Inject, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { AuditedClassesDto } from './audited-classes.dto.ts';
import { DecoratorIndex } from './decorator-index.service.ts';
import type { DecoratorUse } from './decorator-use.ts';
import './decorator-use.dto.ts';
import { DecoratorUsesDto } from './decorator-uses.dto.ts';

/** What the start found, over HTTP, so the suite can assert it. */
@Controller({ path: '/decorators' })
@Public()
export class DecoratorsController {
  @Inject(DecoratorIndex)
  private accessor _index!: DecoratorIndex;

  /** The classes that carry `@Audited`. */
  @Get('/audited')
  @NoInput()
  @Output(AuditedClassesDto)
  audited(): { classes: readonly string[] } {
    return { classes: this._index.audited };
  }

  /** The methods of the back-office category. */
  @Get('/back-office')
  @NoInput()
  @Output(DecoratorUsesDto)
  backOffice(): { uses: readonly DecoratorUse[] } {
    return { uses: this._index.backOffice };
  }

  /** The uses of `@Roles` and its aliases. */
  @Get('/roles')
  @NoInput()
  @Output(DecoratorUsesDto)
  roles(): { uses: readonly DecoratorUse[] } {
    return { uses: this._index.roles };
  }
}
