import { catalog, container, Fqn, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../namespace.ts';
import type { ReportsService } from './reports.service.ts';

/** `GET /reports`: the monthly report as a PDF. */
@Controller({ path: '/reports' })
@Fqn(FQN)
@Public()
export class ReportsController {
  /** Loads the reports unit on the first call, then asks its service. */
  @Get()
  @NoInput()
  @Output('string')
  async monthly(): Promise<string> {
    const service = (await catalog.resolve('velo.shop.ReportsService')) as typeof ReportsService;
    return container.get(service).monthly('2026-11');
  }
}
