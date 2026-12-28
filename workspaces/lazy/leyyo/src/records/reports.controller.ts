import { Fqn, inject, Lazy, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { ReportsService } from '../reports/reports.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/** `GET /reports`: the monthly report as a PDF. Lazy: its file, the service and the package load on the first call; `leyyo extract` records its routes. */
@Controller({ path: '/reports' })
@Fqn(FQN)
@Lazy()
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
