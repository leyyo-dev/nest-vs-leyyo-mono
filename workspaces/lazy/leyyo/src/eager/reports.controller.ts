import { Fqn, inject, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { ReportsService } from '../reports/reports.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/** `GET /eager/reports`: the monthly report as a PDF. Eager: imported at start with its service and the package. */
@Controller({ path: '/eager/reports' })
@Fqn(FQN)
@Public()
export class ReportsController {
  private readonly _reports = inject(ReportsService);

  /** Asks the service of the area. */
  @Get()
  @NoInput()
  @Output('string')
  monthly(): Promise<string> {
    return this._reports.monthly('2026-11');
  }
}
